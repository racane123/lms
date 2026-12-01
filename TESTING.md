# Testing

## Automated

```bash
npm test             # unit tests (Vitest): permissions, grading, validation, rate limiting, analytics buckets
npm run db:seed      # required before e2e
npm run test:e2e     # Playwright: runs against the dev server and database
```

The e2e suite starts the dev server with `DISABLE_AUTH_RATE_LIMIT=true`. If you already have a dev server running without it, stop it first.

| Area | Covered by |
|---|---|
| Authentication (login errors, redirects, registration) | `auth-and-permissions`, `learning-and-quiz` |
| Role permissions (student/instructor/admin boundaries) | `auth-and-permissions`, `user-management` |
| Ownership isolation (instructor vs another's course; attempt privacy) | `user-management`, `learning-and-quiz` |
| User management, role change, deactivation | `user-management` |
| Course creation, modules, lessons, publish rules, delete rules | `course-lifecycle` |
| Enrollment and duplicate prevention | `course-lifecycle` |
| Lesson progress, completion, quiz taking/results, notifications | `learning-and-quiz` |
| Responsive layouts at 375px | `responsive` |

## Manual smoke checklist (before each release)

1. Register, log out, log in, reset a password (read the link from the server log).
2. Instructor: create course → add module/lesson (text + video) → upload resource → publish → create quiz → publish.
3. Student: enroll → complete lessons → download resource → take quiz → see result and notification.
4. Admin: change a role, deactivate and reactivate a user, edit settings, view analytics.
5. Try forbidden URLs for each role and confirm you get a redirect or 404, never data.
6. Upload a renamed file (e.g. `.pdf` → `.png`) and confirm it's rejected.

## Accessibility checks

- Keyboard only: Tab through login, catalog, a lesson, and a quiz; every control is reachable, focus is visible, and the **Skip to main content** link works.
- Screen reader spot-check: form fields have labels, errors are announced (`role="alert"`), progress bars have names.
- Zoom to 200% and test at 375px width: no horizontal scrolling and no clipped content.
- Run an automated audit (Lighthouse or axe DevTools) on `/`, `/courses`, a lesson, and `/admin/users`.
