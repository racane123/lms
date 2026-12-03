import type { Role } from "@/lib/permissions";

export const homeByRole: Record<Role, string> = {
  ADMIN: "/admin",
  INSTRUCTOR: "/instructor",
  STUDENT: "/dashboard",
};

export const navByRole: Record<Role, { label: string; href: string }[]> = {
  ADMIN: [
    { label: "Dashboard", href: "/admin" },
    { label: "Users", href: "/admin/users" },
    { label: "Courses", href: "/admin/courses" },
    { label: "Enrollments", href: "/admin/enrollments" },
    { label: "Analytics", href: "/admin/analytics" },
    { label: "Settings", href: "/admin/settings" },
    { label: "Course catalog", href: "/courses" },
    { label: "Notifications", href: "/notifications" },
    { label: "Profile", href: "/profile" },
    { label: "Sections", href: "/admin/sections" },
  ],
  INSTRUCTOR: [
    { label: "Dashboard", href: "/instructor" },
    { label: "My courses", href: "/instructor/courses" },
    { label: "Students", href: "/instructor/students" },
    { label: "Course catalog", href: "/courses" },
    { label: "Notifications", href: "/notifications" },
    { label: "Profile", href: "/profile" },
  ],
  STUDENT: [
    { label: "Dashboard", href: "/dashboard" },
    { label: "My learning", href: "/my-learning" },
    { label: "Progress", href: "/progress" },
    { label: "Course catalog", href: "/courses" },
    { label: "Notifications", href: "/notifications" },
    { label: "Profile", href: "/profile" },
  ],
};
