import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { requireStaffApi } from "@/lib/admin/guard";
import {
  getDashboardStatsForStaff,
  type DashboardTimeRange,
} from "@/lib/admin/dashboard-stats";

const rangeSchema = z.enum(["7d", "30d", "90d", "1y"]).default("30d");

export async function GET(request: NextRequest) {
  const { user, error } = await requireStaffApi(ADMIN_PERMISSIONS.STUDENTS_VIEW);
  if (error || !user) return error!;

  const parsedRange = rangeSchema.safeParse(
    request.nextUrl.searchParams.get("range") ?? undefined,
  );
  const range: DashboardTimeRange = parsedRange.success ? parsedRange.data : "30d";
  const startedAt = performance.now();
  const stats = await getDashboardStatsForStaff(user, range);
  return NextResponse.json(
    { success: true, data: stats },
    { headers: { "Cache-Control": "private, no-store", "Server-Timing": `dashboard;dur=${Math.round(performance.now() - startedAt)}` } },
  );
}
