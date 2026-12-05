import AdminCourseCreatePage from "@/components/Admin/pages/AdminCourseCreatePage";
import { requireStaff } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";

export default async function Page() {
  await requireStaff(ADMIN_PERMISSIONS.COURSES);
  return <AdminCourseCreatePage />;
}
