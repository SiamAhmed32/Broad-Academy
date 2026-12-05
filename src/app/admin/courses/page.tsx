import { Suspense } from "react";

import { AdminLoading } from "@/components/Admin";
import AdminCoursesPage from "@/components/Admin/pages/AdminCoursesPage";
import { defaultAdminCourseQuery, listAdminCourses } from "@/lib/admin/course-list";
import { getCourseScope } from "@/lib/admin/course-scope";
import { requireStaff } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS, type AdminUser } from "@/lib/admin/permissions";

async function CourseList({ user }: { user: AdminUser }) {
  const initialData = await getCourseScope(user)
    .then((scope) => listAdminCourses(scope, defaultAdminCourseQuery))
    .catch((error: unknown) => {
      console.error("Could not load admin courses.", error);
      return null;
    });

  return <AdminCoursesPage initialData={initialData} />;
}

export default async function Page() {
  const user = await requireStaff(ADMIN_PERMISSIONS.COURSES_VIEW);

  return (
    <Suspense fallback={<AdminLoading label="Loading courses..." />}>
      <CourseList user={user} />
    </Suspense>
  );
}
