import AdminDashboard from "@/components/Admin/AdminDashboard";
import { getDashboardStatsForStaff } from "@/lib/admin/dashboard-stats";
import { ADMIN_PERMISSIONS, hasAdminPermission } from "@/lib/admin/permissions";
import { getStaffUser } from "@/lib/admin/session";

export default async function AdminHomePage() {
  const user = await getStaffUser();
  if (!user) return null;

  const initialStats = hasAdminPermission(user, ADMIN_PERMISSIONS.STUDENTS_VIEW)
    ? getDashboardStatsForStaff(user, "30d").catch((error) => {
        console.error("Could not load admin dashboard stats.", error);
        return null;
      })
    : null;

  return <AdminDashboard user={user} initialStats={initialStats} />;
}
