# Database Schema

PostgreSQL via Prisma (`prisma/schema.prisma` is the source of truth).

## Entity relationship diagram

```mermaid
erDiagram
  Organization ||--o{ User : has
  Organization ||--o{ Course : owns
  Organization ||--o{ Category : owns
  Organization ||--o{ Notification : scopes
  Organization ||--o{ ActivityLog : scopes

  User ||--o{ Session : has
  User ||--o{ Account : has
  User ||--o| Profile : has
  User ||--o{ Course : teaches
  User ||--o{ Enrollment : enrolls
  User ||--o{ LessonProgress : completes
  User ||--o{ QuizAttempt : takes
  User ||--o{ Notification : receives
  User ||--o{ ActivityLog : performs

  Category ||--o{ Course : classifies
  Course ||--o{ Module : contains
  Course ||--o{ Enrollment : has
  Course ||--o{ Quiz : has
  Module ||--o{ Lesson : contains
  Lesson ||--o{ LearningMaterial : attaches
  Lesson ||--o{ LessonProgress : tracked_by
  Enrollment ||--o{ LessonProgress : includes

  Quiz ||--o{ Question : contains
  Question ||--o{ QuestionOption : offers
  Quiz ||--o{ QuizAttempt : attempted_in
  QuizAttempt ||--o{ QuizAnswer : records
  Question ||--o{ QuizAnswer : answered_by
  QuestionOption ||--o{ QuizAnswer : selected
```

## Tables

| Table | Purpose | Key constraints and indexes |
|---|---|---|
| Organization | Tenant root; platform settings (`name`, `allowRegistration`) | `slug` unique |
| User | Account + role (`ADMIN/INSTRUCTOR/STUDENT`), `isActive`, `organizationId` | `email` unique; index `(organizationId, role)` |
| Session, Account, Verification | Better Auth tables (passwords live in `Account.password`) | `Session.token` unique; indexes on `userId`, `identifier` |
| Profile | Optional extra user details | `userId` unique |
| Category | Course categories per organization | unique `(organizationId, slug)` |
| Course | Title, description, level, status, thumbnail | unique `(organizationId, slug)`; indexes `(organizationId, status)`, `instructorId`, `categoryId` |
| Module / Lesson | Ordered curriculum (`position`) | indexes `(courseId, position)`, `(moduleId, position)` |
| LearningMaterial | Downloadable file metadata (`fileKey` = storage key) | index `lessonId` |
| Enrollment | Student ↔ course, status, `lastLessonId` (resume) | unique `(userId, courseId)`; index `(courseId, status)` |
| LessonProgress | One row per completed lesson | unique `(userId, lessonId)`; index `enrollmentId` |
| Quiz | Settings: `passingScore` (%), `maxAttempts` (null = unlimited), `isPublished` | index `courseId` |
| Question / QuestionOption | MCQ content; `Question.type` is an enum (extension point) | indexes `(quizId, position)`, `questionId` |
| QuizAttempt / QuizAnswer | Submitted attempts and per-question answers (`textAnswer` reserved for essays) | index `(quizId, userId)`; unique `(attemptId, questionId)` |
| Notification | In-app notifications | index `(userId, readAt)` |
| ActivityLog | Audit trail feeding the admin feed | index `(organizationId, createdAt)` |

## Deletion behavior

- **Cascade:** User → Session/Account/Profile/Notification; Course → Module → Lesson → LearningMaterial/LessonProgress; Course → Quiz → Question → QuestionOption; Enrollment → LessonProgress; QuizAttempt → QuizAnswer.
- **Restrict (blocks deletion, protects history):** Course/User → Enrollment; Quiz/User → QuizAttempt; Question → QuizAnswer. The services turn these into clear messages (archive a course; unpublish a quiz).
- **Set null:** Course.category, Quiz.module, ActivityLog.actor, QuizAnswer.selectedOption.
- Users are **deactivated**, not deleted.

## Conventions

- PascalCase models, camelCase fields, UPPER_SNAKE enum values.
- `cuid()` primary keys (Better Auth tables use library-generated string ids).
- `createdAt` on every table; `updatedAt` where rows change.
- Ordering via 0-based integer `position`.
- Every tenant-owned table carries `organizationId` directly or through its parent (`Course`), and repositories always filter on it.
