import { db } from "@/lib/db";
import { assertCan, type Ctx } from "@/lib/permissions";
import { bucketByDay } from "./buckets";

export async function getPlatformAnalytics(ctx: Ctx) {
  assertCan(ctx, "analytics:viewPlatform");
  const org = ctx.organizationId;
  const since = new Date(Date.now() - 30 * 86_400_000);
  const quizWhere = { submittedAt: { not: null }, quiz: { course: { organizationId: org } } };

  const [enrolls, signups, courses, completedBy, attemptAgg, passed, lessonsDone] = await Promise.all([
    db.enrollment.findMany({ where: { course: { organizationId: org }, enrolledAt: { gte: since } }, select: { enrolledAt: true }, take: 10000 }),
    db.user.findMany({ where: { organizationId: org, createdAt: { gte: since } }, select: { createdAt: true }, take: 10000 }),
    db.course.findMany({ where: { organizationId: org }, select: { id: true, title: true, status: true, _count: { select: { enrollments: true } } } }),
    db.enrollment.groupBy({ by: ["courseId"], where: { course: { organizationId: org }, status: "COMPLETED" }, _count: { _all: true } }),
    db.quizAttempt.aggregate({ where: quizWhere, _avg: { score: true }, _count: { _all: true } }),
    db.quizAttempt.count({ where: { ...quizWhere, passed: true } }),
    db.lessonProgress.count({ where: { completedAt: { gte: since }, lesson: { module: { course: { organizationId: org } } } } }),
  ]);

  const completed = new Map(completedBy.map((c) => [c.courseId, c._count._all]));
  const courseStats = courses
    .map((c) => {
      const done = completed.get(c.id) ?? 0;
      const n = c._count.enrollments;
      return { id: c.id, title: c.title, status: c.status, enrollments: n, completed: done, rate: n ? Math.round((done / n) * 100) : null };
    })
    .sort((a, b) => b.enrollments - a.enrollments)
    .slice(0, 10);

  const attempts = attemptAgg._count._all;
  return {
    enrollmentSeries: bucketByDay(enrolls.map((e) => e.enrolledAt), 30),
    signupSeries: bucketByDay(signups.map((s) => s.createdAt), 30),
    totals: { enrollments: enrolls.length, signups: signups.length, lessonsDone },
    courseStats,
    quiz: { attempts, avgScore: Math.round(attemptAgg._avg.score ?? 0), passRate: attempts ? Math.round((passed / attempts) * 100) : 0 },
  };
}
