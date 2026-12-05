import { cache } from "react";

import { db } from "@/lib/db";
import { activeEnrollmentFilter } from "@/lib/students/access";
import type { NavSession } from "./types";

export const getUnreadNotificationCount = cache((userId: string) =>
  db.notification.count({ where: { userId, archived: false, read: false } }),
);

type SessionUser = {
  id: string;
  fullName: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  studentId?: string | null;
  avatarUrl?: string | null;
};

/**
 * cache()'d per request: both the root layout and Layout.tsx call this for
 * the same user on every request that goes through Layout, so without
 * memoizing it here the enrollment + notification counts would be queried
 * twice.
 */
export const getNavSession = cache(async function getNavSession(
  user: SessionUser,
): Promise<NavSession> {
  if (user.role === "ADMIN") {
    const unreadCount = await getUnreadNotificationCount(user.id);

    return {
      fullName: user.fullName,
      email: user.email,
      avatarUrl: null,
      role: "ADMIN",
      hasEnrollment: false,
      canViewNotifications: true,
      studentId: null,
      unreadCount,
    };
  }

  const enrollmentWhere = activeEnrollmentFilter(user.id);

  const [enrollment, unreadCount] = await Promise.all([
    db.enrollment.findFirst({ where: enrollmentWhere, select: { id: true } }),
    getUnreadNotificationCount(user.id),
  ]);

  const hasEnrollment = Boolean(enrollment);

  return {
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    role: "STUDENT",
    hasEnrollment,
    canViewNotifications: hasEnrollment,
    studentId: user.studentId ?? null,
    unreadCount: hasEnrollment ? unreadCount : 0,
  };
});
