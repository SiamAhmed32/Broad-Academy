import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { adminCourseQuery, listAdminCourses } from "@/lib/admin/course-list";
import { getCourseScope } from "@/lib/admin/course-scope";
import { requireStaffApi } from "@/lib/admin/guard";
import { paginationMeta, slugify } from "@/lib/admin/utils";
import { adminCourseSchema, adminListQuerySchema } from "@/lib/admin/validation";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";
import { db } from "@/lib/db";
import { isManagedCloudinaryImage } from "@/lib/media/images";

export async function GET(request: NextRequest) {
  const { user, error } = await requireStaffApi(ADMIN_PERMISSIONS.COURSES_VIEW);
  if (error || !user) return error!;
  const scope = await getCourseScope(user);

  const parsed = adminListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  if (!parsed.success) return errorResponse("Invalid query.", 422);

  const { page, limit, compact } = parsed.data;

  if (compact) {
    const { where, orderBy, skip, take } = adminCourseQuery(scope, parsed.data);
    const [courses, total] = await Promise.all([
      db.course.findMany({
        where,
        orderBy,
        skip,
        take,
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
        },
      }),
      db.course.count({ where }),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: {
          courses,
          pagination: paginationMeta(total, page, limit),
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=20, stale-while-revalidate=60",
        },
      },
    );
  }

  return NextResponse.json(
    { success: true, data: await listAdminCourses(scope, parsed.data) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!isTrustedOrigin(request)) {
    return errorResponse("Request origin could not be verified.", 403);
  }

  const { error } = await requireStaffApi(ADMIN_PERMISSIONS.COURSES);
  if (error) return error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.");
  }

  const parsed = adminCourseSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Invalid course data.", 422, parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  if (!isManagedCloudinaryImage(data.thumbnailUrl)) {
    return errorResponse("Upload the course thumbnail before saving.", 422, {
      thumbnailUrl: ["Course thumbnails must use the secure image uploader."],
    });
  }

  const titleSlug = slugify(data.title);
  const slug =
    data.slug ??
    (titleSlug.length >= 2 ? titleSlug : `course-${crypto.randomUUID()}`);

  const existing = await db.course.findUnique({ where: { slug } });
  if (existing) return errorResponse("A course with this slug already exists.", 409);

  const course = await db.course.create({
    data: {
      slug,
      title: data.title,
      shortDescription: data.shortDescription,
      category: data.category,
      level: data.level,
      subject: data.subject,
      instructorName: data.instructorName,
      thumbnailUrl: data.thumbnailUrl,
      price: data.price,
      originalPrice: data.originalPrice ?? null,
      durationMinutes: data.durationMinutes,
      lessonCount: data.lessonCount,
      examCount: data.examCount,
      featured: data.featured,
      homepageOrder: data.homepageOrder,
      badge: data.badge ?? null,
      description: data.description || null,
      detailsHeading: data.detailsHeading || null,
      aboutHeading: data.aboutHeading || null,
      includesHeading: data.includesHeading || null,
      includes: data.includes ?? [],
      enrollmentGuideYoutubeUrl: data.enrollmentGuideYoutubeUrl || null,
      facebookGroupUrl: data.facebookGroupUrl || null,
      status: data.status,
      publishedAt: data.status === "PUBLISHED" ? new Date() : null,
    },
  });

  // Expire immediately (not "max" stale-while-revalidate) so the public
  // catalogue and course pages show the change on the very next visit.
  revalidateTag("courses", { expire: 0 });

  return NextResponse.json(
    { success: true, data: course },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
