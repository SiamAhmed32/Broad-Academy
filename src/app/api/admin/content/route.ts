import { NextRequest, NextResponse } from "next/server";

import { getAdminCourseContent } from "@/lib/admin/course-content";
import { getCourseScope } from "@/lib/admin/course-scope";
import { requireStaffApi } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";

export async function GET(request: NextRequest) {
  const { user, error } = await requireStaffApi(ADMIN_PERMISSIONS.CONTENT_VIEW);
  if (error || !user) return error!;

  const startedAt = performance.now();
  const scope = await getCourseScope(user);
  const data = await getAdminCourseContent(scope, request.nextUrl.searchParams.get("courseId"));
  return NextResponse.json(
    { success: true, data },
    { headers: {
      "Cache-Control": "private, no-store",
      "Server-Timing": `course-content;dur=${Math.round(performance.now() - startedAt)}`,
    } },
  );
}
