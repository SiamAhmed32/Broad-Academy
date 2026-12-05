import { courseScopeWhere } from "@/lib/admin/course-scope";
import { paginationMeta } from "@/lib/admin/utils";
import { db } from "@/lib/db";

export const CONTENT_COURSE_STATUSES = ["PUBLISHED", "DRAFT", "ARCHIVED"] as const;
export type ContentCourseStatus = (typeof CONTENT_COURSE_STATUSES)[number];

export const CONTENT_COURSES_PER_PAGE = 8;

export type ContentCourseSummary = {
  id: string;
  title: string;
  slug: string;
  status: ContentCourseStatus;
  thumbnailUrl: string;
  chapterCount: number;
  lessonCount: number;
};

export type ContentCourseListQuery = {
  q?: string;
  status?: ContentCourseStatus;
  page?: number;
};

/** One page of the courses the staff member may edit, with real chapter and lesson counts. */
export async function getContentCourseList(scope: string[] | null, query: ContentCourseListQuery) {
  const limit = CONTENT_COURSES_PER_PAGE;
  if (scope?.length === 0) {
    return { courses: [] as ContentCourseSummary[], pagination: paginationMeta(0, 1, limit) };
  }

  const q = query.q?.trim();
  const where = {
    ...courseScopeWhere(scope),
    ...(query.status ? { status: query.status } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" as const } } : {}),
  };

  const total = await db.course.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(1, query.page ?? 1), totalPages);

  const rows = await db.course.findMany({
    where,
    orderBy: [{ title: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      thumbnailUrl: true,
      modules: { select: { _count: { select: { lessons: true } } } },
    },
  });

  const courses: ContentCourseSummary[] = rows.map((course) => ({
    id: course.id,
    title: course.title,
    slug: course.slug,
    status: course.status,
    thumbnailUrl: course.thumbnailUrl,
    chapterCount: course.modules.length,
    lessonCount: course.modules.reduce((sum, mod) => sum + mod._count.lessons, 0),
  }));

  return { courses, pagination: paginationMeta(total, page, limit) };
}
