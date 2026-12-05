import AdminContentPage from "@/components/Admin/pages/AdminContentPage";
import ContentCourseList from "@/components/Admin/content/ContentCourseList";
import { getAdminCourseContent } from "@/lib/admin/course-content";
import {
  CONTENT_COURSE_STATUSES,
  getContentCourseList,
  type ContentCourseStatus,
} from "@/lib/admin/course-content-list";
import { getCourseScope } from "@/lib/admin/course-scope";
import { requireStaff } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";

type Param = string | string[] | undefined;

function first(value: Param) {
  return typeof value === "string" ? value : undefined;
}

export default async function Page({ searchParams }: {
  searchParams: Promise<{ courseId?: Param; q?: Param; status?: Param; page?: Param }>;
}) {
  const user = await requireStaff(ADMIN_PERMISSIONS.CONTENT_VIEW);
  const params = await searchParams;
  const courseId = first(params.courseId);
  const scope = await getCourseScope(user);

  // No course picked yet: show the paginated list of courses first.
  if (!courseId) {
    const q = first(params.q)?.trim().slice(0, 100) ?? "";
    const rawStatus = first(params.status);
    const status = CONTENT_COURSE_STATUSES.includes(rawStatus as ContentCourseStatus)
      ? (rawStatus as ContentCourseStatus)
      : undefined;
    const page = Number.parseInt(first(params.page) ?? "1", 10);
    const { courses, pagination } = await getContentCourseList(scope, {
      q,
      status,
      page: Number.isFinite(page) ? page : 1,
    });
    return (
      <ContentCourseList
        courses={courses}
        pagination={pagination}
        query={q}
        status={status ?? "ALL"}
      />
    );
  }

  const initialContent = getAdminCourseContent(scope, courseId).catch((error: unknown) => {
    console.error("Could not load admin course content.", error);
    return null;
  });
  return <AdminContentPage initialContent={initialContent} />;
}
