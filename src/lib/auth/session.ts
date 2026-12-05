import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { hashValue } from "@/lib/auth/security";

export type AuthenticatedUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "STUDENT" | "ADMIN";
  adminRole: string | null;
  permissions: string[];
  status: "ACTIVE" | "SUSPENDED";
  studentId: string | null;
  avatarUrl: string | null;
  classLevel: number | null;
};

export type AuthenticatedSession = {
  sessionId: string;
  user: AuthenticatedUser;
  unreadNotificationCount: number;
};

export const getAuthenticatedSession = cache(async (): Promise<AuthenticatedSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  // Resolve the session, user, and unread notification count in one round trip.
  const [session] = await db.$queryRaw<
    Array<
      AuthenticatedUser & {
        sessionId: string;
        expiresAt: Date;
        lastUsedAt: Date;
        unreadNotificationCount: number;
      }
    >
  >`
    SELECT s.id AS "sessionId", s."expiresAt", s."lastUsedAt",
      (SELECT count(*)::int FROM "Notification" n WHERE n."userId" = u.id AND n.archived = false AND n.read = false) AS "unreadNotificationCount",
      u.id, u."fullName", u.email, u.phone, u.role::text AS role,
      u."adminRole"::text AS "adminRole", u.permissions, u.status::text AS status,
      u."studentId", u."avatarUrl", u."classLevel"
    FROM "Session" s
    JOIN "User" u ON u.id = s."userId"
    WHERE s."tokenHash" = ${hashValue(token)}
  `;

  if (!session) return null;

  const { sessionId, expiresAt, lastUsedAt, unreadNotificationCount, ...user } = session;
  if (expiresAt <= new Date() || user.status !== "ACTIVE") return null;
  if (Date.now() - lastUsedAt.getTime() > 5 * 60 * 1000) {
    void db.session
      .update({
        where: { id: sessionId },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => undefined);
  }

  return { sessionId, user, unreadNotificationCount: Number(unreadNotificationCount) || 0 };
});

export const getCurrentUser = cache(async () => {
  const auth = await getAuthenticatedSession();
  return auth?.user ?? null;
});

export async function getCurrentSessionId() {
  const auth = await getAuthenticatedSession();
  return auth?.sessionId ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAuthenticatedSession() {
  const auth = await getAuthenticatedSession();
  if (!auth) redirect("/login");
  return auth;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN" || !user.adminRole) redirect("/dashboard");
  return user;
}

export async function getAdminFromRequest() {
  const user = await getCurrentUser();
  if (
    !user ||
    user.role !== "ADMIN" ||
    !user.adminRole ||
    user.status !== "ACTIVE"
  ) {
    return null;
  }
  return user;
}

export async function requireStudentSession() {
  const auth = await getAuthenticatedSession();
  if (!auth || auth.user.role !== "STUDENT") {
    return null;
  }
  return auth;
}
