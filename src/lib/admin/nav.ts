import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  Inbox,
  Info,
  Layers,
  LayoutDashboard,
  Mail,
  Megaphone,
  MonitorCheck,
  ReceiptText,
  Shield,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";

import { ADMIN_PERMISSIONS, type AdminPermission } from "@/lib/admin/permissions";

export type AdminNavItem = {
  label: string;
  description: string;
  href: string;
  permission: AdminPermission;
  /** Show this item when the user has any of these permissions (defaults to [permission]). */
  anyOfPermissions?: AdminPermission[];
  icon: LucideIcon;
  group: "academics" | "operations" | "website" | "system";
};

export const adminDashboardNavItem: Pick<AdminNavItem, "label" | "href" | "icon"> = {
  label: "Dashboard",
  href: "/admin",
  icon: LayoutDashboard,
};

export const adminNavItems: AdminNavItem[] = [
  {
    label: "Courses",
    description: "Create and manage courses",
    href: "/admin/courses",
    permission: ADMIN_PERMISSIONS.COURSES_VIEW,
    icon: BookOpen,
    group: "academics",
  },
  {
    label: "Course Content",
    description: "Modules, lessons & syllabus",
    href: "/admin/content",
    permission: ADMIN_PERMISSIONS.CONTENT_VIEW,
    icon: Layers,
    group: "academics",
  },
  {
    label: "Quizzes & Exams",
    description: "Build assessments",
    href: "/admin/quizzes",
    permission: ADMIN_PERMISSIONS.CONTENT_VIEW,
    icon: ClipboardList,
    group: "academics",
  },
  {
    label: "Standalone Exams",
    description: "Create & manage public exams",
    href: "/admin/exams/manage",
    permission: ADMIN_PERMISSIONS.EXAMS,
    icon: ClipboardCheck,
    group: "academics",
  },
  {
    label: "Exam Monitoring",
    description: "Track student results & completion times",
    href: "/admin/exams",
    permission: ADMIN_PERMISSIONS.EXAMS_VIEW,
    icon: MonitorCheck,
    group: "academics",
  },
  {
    label: "Students",
    description: "Learning progress, requests & enrollments",
    href: "/admin/students",
    permission: ADMIN_PERMISSIONS.STUDENTS_VIEW,
    anyOfPermissions: [
      ADMIN_PERMISSIONS.STUDENTS_VIEW,
      ADMIN_PERMISSIONS.ENROLLMENTS,
    ],
    icon: Users,
    group: "operations",
  },
  {
    label: "Exam Access Requests",
    description: "Approve bKash payment proofs",
    href: "/admin/exams/requests",
    permission: ADMIN_PERMISSIONS.EXAMS,
    icon: ReceiptText,
    group: "operations",
  },
  {
    label: "Documents",
    description: "Submitted files review",
    href: "/admin/documents",
    permission: ADMIN_PERMISSIONS.DOCUMENTS,
    icon: FileText,
    group: "operations",
  },
  {
    label: "Counselling",
    description: "Session bookings",
    href: "/admin/counselling",
    permission: ADMIN_PERMISSIONS.COUNSELLING,
    icon: CalendarDays,
    group: "operations",
  },
  {
    label: "Contact Messages",
    description: "Inbox from contact form",
    href: "/admin/contact",
    permission: ADMIN_PERMISSIONS.CONTACT,
    icon: Inbox,
    group: "operations",
  },
  {
    label: "Academy Notices",
    description: "Official updates for students",
    href: "/admin/notices",
    permission: ADMIN_PERMISSIONS.STUDENTS,
    icon: Megaphone,
    group: "operations",
  },
  {
    label: "Insights",
    description: "Visitors, traffic & growth",
    href: "/admin/insights",
    permission: ADMIN_PERMISSIONS.INSIGHTS_VIEW,
    icon: BarChart3,
    group: "website",
  },
  {
    label: "Instructors",
    description: "Manage mentor profiles",
    href: "/admin/instructors",
    permission: ADMIN_PERMISSIONS.INSTRUCTORS,
    icon: GraduationCap,
    group: "website",
  },
  {
    label: "Testimonials",
    description: "Student and guardian reviews",
    href: "/admin/testimonials",
    permission: ADMIN_PERMISSIONS.TESTIMONIALS,
    icon: Star,
    group: "website",
  },
  {
    label: "About Us",
    description: "Edit sections and profile cards",
    href: "/admin/about",
    permission: ADMIN_PERMISSIONS.INSTRUCTORS,
    icon: Info,
    group: "website",
  },
  {
    label: "Newsletter",
    description: "Subscriber list & status",
    href: "/admin/newsletter",
    permission: ADMIN_PERMISSIONS.CONTACT,
    icon: Mail,
    group: "website",
  },
  {
    label: "Team & Roles",
    description: "Staff access control",
    href: "/admin/team",
    permission: ADMIN_PERMISSIONS.USERS,
    icon: Shield,
    group: "system",
  },
];

export const adminNavGroups = [
  { id: "academics", label: "Academics" },
  { id: "operations", label: "Students & Ops" },
  { id: "website", label: "Website" },
  { id: "system", label: "System" },
] as const;

/**
 * Longest matching href wins, so a nested section (/admin/exams/manage)
 * highlights itself rather than its parent (/admin/exams).
 */
export function getActiveAdminNavHref(
  pathname: string,
  visibleNav: readonly Pick<AdminNavItem, "href">[],
): string | null {
  let best: string | null = null;
  for (const item of visibleNav) {
    const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (matches && (!best || item.href.length > best.length)) {
      best = item.href;
    }
  }
  return best;
}

export type AdminBreadcrumbItem = {
  label: string;
  href?: string;
};

const groupLabelMap = Object.fromEntries(
  adminNavGroups.map((group) => [group.id, group.label]),
) as Record<AdminNavItem["group"], string>;

const nestedSubpageLabels: Record<string, string> = {
  "/admin/courses": "Course Details",
  "/admin/exams": "Attempt Details",
  "/admin/exams/manage": "Questions",
  "/admin/instructors": "Instructor Profile",
  "/admin/students": "Student Profile",
};

/**
 * Resolves header breadcrumbs for any /admin route using the navigation hierarchy.
 */
export function getAdminBreadcrumbs(pathname: string): AdminBreadcrumbItem[] {
  const cleanPath =
    pathname !== "/" && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  if (cleanPath === "/admin") {
    return [{ label: "Dashboard" }];
  }

  if (cleanPath === "/admin/enrollments") {
    return [
      { label: "Dashboard", href: "/admin" },
      { label: groupLabelMap.operations },
      { label: "Enrollments" },
    ];
  }

  const matchedHref = getActiveAdminNavHref(cleanPath, adminNavItems);
  const matchedItem = matchedHref
    ? adminNavItems.find((item) => item.href === matchedHref)
    : undefined;

  if (!matchedItem) {
    return [{ label: "Dashboard", href: "/admin" }, { label: "Admin" }];
  }

  const base: AdminBreadcrumbItem[] = [
    { label: "Dashboard", href: "/admin" },
    { label: groupLabelMap[matchedItem.group] },
  ];

  if (cleanPath === matchedItem.href) {
    return [...base, { label: matchedItem.label }];
  }

  const subLabel = cleanPath.endsWith("/new")
    ? "Create"
    : nestedSubpageLabels[matchedItem.href] ?? "Details";

  return [
    ...base,
    { label: matchedItem.label, href: matchedItem.href },
    { label: subLabel },
  ];
}
