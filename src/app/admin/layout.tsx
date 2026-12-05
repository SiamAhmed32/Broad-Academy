import type { Metadata } from "next";

import { AdminShell } from "@/components/Admin";
import { getStaffUser } from "@/lib/admin/session";
import { getAuthenticatedSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Admin | Broad Academy",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, auth] = await Promise.all([getStaffUser(), getAuthenticatedSession()]);
  if (!user) redirect("/login?next=/admin");

  const unreadCount = auth?.unreadNotificationCount ?? 0;

  return (
    <AdminShell user={user} initialUnreadCount={unreadCount}>
      {children}
    </AdminShell>
  );
}
