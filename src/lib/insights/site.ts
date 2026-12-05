import { dhakaDateKey } from "@/lib/counselling/calendar";
import { db } from "@/lib/db";

export type SiteInsights = {
  totals: { signups: number; enrollments: number; enrollmentRequests: number; counselling: number };
  previous: { signups: number; enrollments: number; enrollmentRequests: number; counselling: number };
  daily: { date: string; signups: number; enrollments: number; requests: number }[];
  topCourses: { title: string; enrollments: number }[];
  funnel: { pendingRequests: number; approvedRequests: number; activeStudents: number; pendingCounselling: number };
};

const DAY_MS = 86_400_000;

function dayKeys(days: number) {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) keys.push(dhakaDateKey(new Date(Date.now() - i * DAY_MS)));
  return keys;
}

/** Growth numbers from our own database, bucketed by Bangladesh date. */
export async function getSiteInsights(days: number): Promise<SiteInsights> {
  const now = Date.now();
  const since = new Date(now - days * DAY_MS);
  const before = new Date(now - days * 2 * DAY_MS);

  const [users, enrollments, requests, counselling, topGroups, pending, approved, active, pendingCounselling] =
    await Promise.all([
      db.user.findMany({ where: { role: "STUDENT", createdAt: { gte: before } }, select: { createdAt: true } }),
      db.enrollment.findMany({ where: { enrolledAt: { gte: before } }, select: { enrolledAt: true, courseId: true } }),
      db.enrollmentRequest.findMany({ where: { createdAt: { gte: before } }, select: { createdAt: true } }),
      db.counsellingBooking.count({ where: { createdAt: { gte: since } } }),
      db.enrollment.groupBy({
        by: ["courseId"],
        where: { enrolledAt: { gte: since } },
        _count: { _all: true },
        orderBy: { _count: { courseId: "desc" } },
        take: 6,
      }),
      db.enrollmentRequest.count({ where: { status: { in: ["PENDING", "REVIEWING"] } } }),
      db.enrollmentRequest.count({ where: { status: "APPROVED", createdAt: { gte: since } } }),
      db.enrollment.count({ where: { status: "ACTIVE" } }),
      db.counsellingBooking.count({ where: { status: "PENDING", archivedAt: null } }),
    ]);
  const counsellingPrev = await db.counsellingBooking.count({
    where: { createdAt: { gte: before, lt: since } },
  });

  const keys = dayKeys(days);
  const index = new Map(keys.map((key, i) => [key, i]));
  const daily = keys.map((date) => ({ date, signups: 0, enrollments: 0, requests: 0 }));
  const inCurrent = (d: Date) => d >= since;
  const totals = { signups: 0, enrollments: 0, enrollmentRequests: 0, counselling };
  const previous = { signups: 0, enrollments: 0, enrollmentRequests: 0, counselling: counsellingPrev };

  const tally = (date: Date, field: "signups" | "enrollments" | "requests", total: "signups" | "enrollments" | "enrollmentRequests") => {
    if (inCurrent(date)) {
      totals[total] += 1;
      const i = index.get(dhakaDateKey(date));
      if (i !== undefined) daily[i][field] += 1;
    } else {
      previous[total] += 1;
    }
  };
  users.forEach((u) => tally(u.createdAt, "signups", "signups"));
  enrollments.forEach((e) => tally(e.enrolledAt, "enrollments", "enrollments"));
  requests.forEach((r) => tally(r.createdAt, "requests", "enrollmentRequests"));

  const courses = await db.course.findMany({
    where: { id: { in: topGroups.map((g) => g.courseId) } },
    select: { id: true, title: true },
  });
  const titles = new Map(courses.map((c) => [c.id, c.title]));
  const topCourses = topGroups.map((g) => ({
    title: titles.get(g.courseId) ?? "Removed course",
    enrollments: g._count._all,
  }));

  return {
    totals,
    previous,
    daily,
    topCourses,
    funnel: { pendingRequests: pending, approvedRequests: approved, activeStudents: active, pendingCounselling },
  };
}
