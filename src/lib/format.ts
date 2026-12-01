import type { CourseLevel, CourseStatus } from "@prisma/client";

export const levelLabel: Record<CourseLevel, string> = {
  BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced",
};
export const statusLabel: Record<CourseStatus, string> = {
  DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived",
};
export const formatDate = (d: Date) => new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(d);

export const formatDateTime = (d: Date) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(d);

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
