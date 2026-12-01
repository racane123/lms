# LMS

A modern, MVP-first learning management system built with **Next.js, TypeScript, Prisma/PostgreSQL, Better Auth, Tailwind and shadcn/ui**, architected to grow into a multi-tenant SaaS without a rewrite.

## Features (MVP)

- **Roles:** administrator, instructor, student, with server-side permission checks everywhere
- **Courses:** categories, difficulty, draft/published/archived, thumbnails, modules → lessons → resources
- **Lessons:** Markdown content, YouTube/Vimeo embeds, downloadable resources
- **Learning:** enrollment (free), completion tracking, progress %, resume where you left off
- **Quizzes:** multiple choice, server-side grading, passing scores, attempt limits, instructor results
- **Notifications:** in-app (enrollment, announcements, course updates, quiz results)
- **Admin:** user management, course/enrollment oversight, analytics, platform settings
- **Account:** profile, avatar, password change and reset

## Quick start

Requirements: Node.js 20+, PostgreSQL 14+.

```bash
cp .env.example .env          # set DATABASE_URL and BETTER_AUTH_SECRET
npm install
npm run db:migrate            # create the schema
npm run db:seed               # demo organization, users and courses (development only)
npm run dev                   # http://localhost:3000
```

Demo accounts (password from `SEED_PASSWORD`): `admin@example.com`, `instructor@example.com`, `student@example.com`.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run db:migrate` | Apply/create migrations (dev) |
| `npm run db:seed` | **Dev only** demo data |
| `npm run db:bootstrap` | **Production** first-run setup (org + first admin) |
| `npm run db:studio` | Browse the database |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |

## Project structure

```
prisma/            schema, migrations, seed, bootstrap
src/app/           routes (pages are thin; no business logic)
src/features/      one folder per domain: actions → service → repository (+ schemas, components)
src/lib/           auth, permissions, session, storage, tenant, rate limiting, helpers
src/components/    shared UI (shadcn in ui/)
e2e/  tests/       Playwright and Vitest tests
```

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): layers, authorization, decisions
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md): ERD and conventions
- [DEPLOYMENT.md](DEPLOYMENT.md): production setup
- [TESTING.md](TESTING.md): automated and manual test plan
- [FUTURE_ROADMAP.md](FUTURE_ROADMAP.md): path to a multi-tenant SaaS
