# Architecture

## Overview

A single Next.js application (App Router) with server components and server actions, backed by PostgreSQL through Prisma. There is no separate API server; the service layer is framework-independent, so a REST API or background workers can reuse it later.

```mermaid
flowchart LR
  B[Browser] --> P[Pages / server components]
  B --> A[Server actions]
  P --> S[Services]
  A --> R[runAction: role check + error mapping]
  R --> S
  S -->|can ctx, action, resource| X[permissions.ts]
  S --> Repo[Repositories]
  Repo --> DB[(PostgreSQL)]
  S --> St[StorageService]
  S --> N[Notification channels]
```

## Layers (per feature in `src/features/<name>/`)

| Layer | File | Responsibility |
|---|---|---|
| Action | `actions.ts` | Parse form input (Zod), call a service, map errors to form messages. No business rules. |
| Service | `service.ts` | Business rules **and authorization**. Takes `ctx` (user, role, organization). |
| Repository | `repository.ts` | Prisma queries only; always scoped by `organizationId`. |
| Schemas | `schemas.ts` | Zod validation shared by forms and services. |
| Components | `components/` | UI for that feature. |

Read-only dashboard/analytics aggregates query Prisma directly (a deliberate exception: they're report-style read models).

## Authorization model

1. `getContext()` builds `ctx = { userId, role, organizationId }` **from the session on the server**, never from request input. Deactivated users yield no context.
2. Every service function calls `assertCan(ctx, action, resource?)` from `lib/permissions.ts`, a pure function with the rules in one place.
3. `can()` enforces **tenant isolation first**: if `resource.organizationId !== ctx.organizationId` the answer is no, for every role.
4. Ownership rules: instructors may change only courses where `course.instructorId === ctx.userId`. Admins may act on any resource in their organization.
5. Missing and forbidden resources both render a 404, so existence isn't leaked.
6. Middleware only does an *optimistic* redirect for signed-out visitors. It is never the security boundary.

| Capability | Admin | Instructor | Student |
|---|---|---|---|
| Manage users, roles, settings; view analytics | ✓ | – | – |
| View all courses / enrollments | ✓ | own courses' students | – |
| Create a course | ✓ (owns it) | ✓ | – |
| Edit, publish, delete courses, modules, lessons, quizzes, files | any in org | own only | – |
| Reassign a course's instructor | ✓ | – | – |
| Send announcements | any | own courses | – |
| Enroll, complete lessons, take quizzes | – (preview) | – (preview own) | ✓ |
| View quiz results | any | own courses | own attempts only |
| Profile, notifications | ✓ | ✓ | ✓ |

## Key decisions

1. **Monolith with server actions.** Fastest path to an MVP, with end-to-end types. Services stay framework-free, so exposing REST later is additive.
2. **Three layers, authorization in services.** UI can't bypass rules; rules are testable without a browser.
3. **Multi-tenancy prepared, not built.** `organizationId` is on tenant-owned tables and in `ctx`; there is one seeded default organization. Per-organization email uniqueness and memberships are deferred (see FUTURE_ROADMAP.md).
4. **Better Auth with a role on the user row.** Roles are read from the database on each request, so role changes and deactivation apply immediately. `role`, `isActive` and `organizationId` are `input: false`, so clients can't set them at sign-up.
5. **Storage behind an interface.** Rows store keys/URLs; only `lib/storage` knows about disks. Avatars and thumbnails are public; lesson resources are served by an authenticated route using the same access gate as the learning UI.
6. **Uploads are validated three ways:** extension allowlist, size cap, and magic-byte signature. SVG/HTML are never accepted or served.
7. **Progress is derived.** One `LessonProgress` row per completed lesson; percentages are computed, so editing a course can't leave stale counters. Enrollment status becomes `COMPLETED` when all lessons are done.
8. **Quizzes are graded on the server** from option IDs. Correct answers are never sent to the browser while taking a quiz. After any attempt exists, questions are locked so history stays truthful. The attempt limit is enforced in a serializable transaction.
9. **Notifications use a channel interface.** In-app today; email/push are additional channel objects. Incidental notifications are best-effort; announcements are strict.
10. **Lesson content is Markdown rendered without raw HTML.** Videos are limited to YouTube/Vimeo via an allowlist converted to embed URLs.
11. **Stable slugs, integer positions.** URLs don't change on rename; ordering uses a `position` column with swap-based reordering.
12. **Free enrollment, no payments.** `Enrollment` is the extension point for orders/entitlements later.
13. **In-memory rate limiting** for sensitive actions. It is simple and adequate for one instance; Redis-backed limiting is a scale-out item.

## Security summary

- Passwords hashed by Better Auth; session cookies httpOnly; auth endpoints rate-limited.
- All inputs validated with Zod on the server; all authorization server-side.
- Security headers + CSP (`next.config.ts`). CSP currently allows inline scripts (Next's bootstrap); adopting per-request nonces is a hardening follow-up.
- Open-redirect protection on login `next`; redirect targets after actions are built server-side.
- Secrets live in environment variables only (`.env.example` documents them).

## Extension points

`Question.type` / `QuizAnswer.textAnswer` (essays), `NotificationChannel[]` (email, push), `StorageService` (S3/Cloudinary), `lib/email.ts` (provider), `Organization` (tenants/branding), `ActivityLog` (audit + analytics events), Better Auth `socialProviders` (OAuth).
