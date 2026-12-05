import { Prisma } from "@/generated/prisma/client";
import { unstable_cache } from "next/cache";

import { getCourseScope } from "@/lib/admin/course-scope";
import type { AdminUser } from "@/lib/admin/permissions";
import { db } from "@/lib/db";

export type DashboardTimeRange = "7d" | "30d" | "90d" | "1y";

type BucketWindow = {
  label: string;
  start: Date;
  end: Date;
};

const RANGE_DAYS: Record<DashboardTimeRange, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "1y": 365,
};

function buildBuckets(range: DashboardTimeRange, now: Date): {
  current: BucketWindow[];
  previous: BucketWindow[];
  startDate: Date;
  prevStartDate: Date;
} {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (range === "1y") {
    const current: BucketWindow[] = [];
    const previous: BucketWindow[] = [];
    for (let i = 11; i >= 0; i--) {
      const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      const pStart = new Date(now.getFullYear() - 1, now.getMonth() - i, 1, 0, 0, 0, 0);
      const pEnd = new Date(now.getFullYear() - 1, now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      current.push({
        label: mStart.toLocaleDateString("en-US", { month: "short" }),
        start: mStart,
        end: mEnd,
      });
      previous.push({ label: "", start: pStart, end: pEnd });
    }
    return {
      current,
      previous,
      startDate: current[0].start,
      prevStartDate: previous[0].start,
    };
  }

  const totalDays = RANGE_DAYS[range];
  const bucketCount = range === "7d" ? 7 : range === "30d" ? 6 : 6;
  const stepDays = totalDays / bucketCount;
  const startDate = new Date(end.getTime() - totalDays * 86_400_000 + 1);
  const prevStartDate = new Date(startDate.getTime() - totalDays * 86_400_000);

  const current: BucketWindow[] = [];
  const previous: BucketWindow[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const bStart = new Date(startDate.getTime() + i * stepDays * 86_400_000);
    const bEnd =
      i === bucketCount - 1
        ? end
        : new Date(startDate.getTime() + (i + 1) * stepDays * 86_400_000 - 1);

    const pStart = new Date(prevStartDate.getTime() + i * stepDays * 86_400_000);
    const pEnd = new Date(prevStartDate.getTime() + (i + 1) * stepDays * 86_400_000 - 1);

    const label =
      range === "7d"
        ? bStart.toLocaleDateString("en-US", { weekday: "short" })
        : bStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });

    current.push({ label, start: bStart, end: bEnd });
    previous.push({ label, start: pStart, end: pEnd });
  }

  return { current, previous, startDate, prevStartDate };
}

function findBucketIndex(date: Date, buckets: BucketWindow[]): number {
  const ts = date.getTime();
  for (let i = 0; i < buckets.length; i++) {
    if (ts >= buckets[i].start.getTime() && ts <= buckets[i].end.getTime()) {
      return i;
    }
  }
  return -1;
}

export async function getAdminDashboardStats(
  range: DashboardTimeRange = "30d",
  scope: string[] | null = null,
) {
  const now = new Date();
  const { current, previous, startDate, prevStartDate } = buildBuckets(range, now);
  const enrollmentCourseWhere = scope ? { courseId: { in: scope } } : {};
  const examCourseWhere = scope ? { exam: { courseId: { in: scope } } } : {};

  const [
    students,
    activeEnrollments,
    pendingEnrollmentRequests,
    pendingExamEnrollmentRequests,
    revenueAggregate,
    pendingCounselling,
    newContactMessages,
    pendingDocuments,
    publishedCourses,
    newsletterSubscribers,
    windowEnrollments,
    windowApprovedPayments,
    windowExamAttempts,
    coursesForDonut,
    recentEnrollmentRows,
    upcomingCounsellingRows,
    recentDocumentRows,
    recentExamRows,
    latestNotice,
  ] = await Promise.all([
    db.user.count({
      where: {
        role: "STUDENT",
        status: "ACTIVE",
        ...(scope ? { enrollments: { some: { courseId: { in: scope } } } } : {}),
      },
    }),
    db.enrollment.count({
      where: { status: "ACTIVE", ...enrollmentCourseWhere },
    }),
    db.enrollmentRequest.count({
      where: {
        status: { in: ["PENDING", "REVIEWING"] },
        ...enrollmentCourseWhere,
      },
    }),
    db.examEnrollmentRequest.count({
      where: { status: "PENDING", ...examCourseWhere },
    }),
    db.enrollmentRequest.aggregate({
      where: { status: "APPROVED", ...enrollmentCourseWhere },
      _sum: { paidAmount: true },
    }),
    scope
      ? Promise.resolve(0)
      : db.counsellingBooking.count({ where: { status: "PENDING" } }),
    scope
      ? Promise.resolve(0)
      : db.contactMessage.count({ where: { status: "NEW" } }),
    scope
      ? Promise.resolve(0)
      : db.documentSubmission.count({ where: { status: "PENDING" } }),
    db.course.count({
      where: {
        status: "PUBLISHED",
        ...(scope ? { id: { in: scope } } : {}),
      },
    }),
    scope
      ? Promise.resolve(0)
      : db.newsletterSubscriber.count({ where: { status: "ACTIVE" } }),
    db.enrollment.findMany({
      where: {
        enrolledAt: { gte: prevStartDate, lte: now },
        ...enrollmentCourseWhere,
      },
      select: { enrolledAt: true },
    }),
    db.enrollmentRequest.findMany({
      where: {
        status: "APPROVED",
        submittedAt: { gte: prevStartDate, lte: now },
        ...enrollmentCourseWhere,
      },
      select: { paidAmount: true, submittedAt: true },
    }),
    db.examAttempt.findMany({
      where: {
        submittedAt: { gte: prevStartDate, lte: now },
        ...examCourseWhere,
      },
      select: { score: true, total: true, submittedAt: true },
    }),
    db.course.findMany({
      where: {
        status: "PUBLISHED",
        ...(scope ? { id: { in: scope } } : {}),
      },
      select: {
        id: true,
        title: true,
        subject: true,
        _count: { select: { enrollments: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { enrollments: { _count: "desc" } },
      take: 8,
    }),
    db.enrollment.findMany({
      where: { ...enrollmentCourseWhere },
      orderBy: { enrolledAt: "desc" },
      take: 8,
      select: {
        id: true,
        enrolledAt: true,
        status: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            studentId: true,
            classLevel: true,
          },
        },
        course: {
          select: {
            id: true,
            title: true,
            lessonCount: true,
          },
        },
      },
    }),
    scope
      ? Promise.resolve([])
      : db.counsellingBooking.findMany({
          where: { status: { in: ["PENDING", "CONFIRMED"] }, archivedAt: null },
          orderBy: [{ scheduledAt: "asc" }, { preferredDate: "asc" }],
          take: 4,
          select: {
            id: true,
            fullName: true,
            subjectInterest: true,
            preferredDate: true,
            preferredTime: true,
            scheduledAt: true,
            status: true,
          },
        }),
    scope
      ? Promise.resolve([])
      : db.documentSubmission.findMany({
          where: { status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 4,
          select: {
            id: true,
            fullName: true,
            documentType: true,
            createdAt: true,
          },
        }),
    db.exam.findMany({
      where: {
        status: "PUBLISHED",
        ...(scope ? { courseId: { in: scope } } : {}),
      },
      orderBy: { startsAt: "desc" },
      take: 4,
      select: {
        id: true,
        title: true,
        code: true,
        startsAt: true,
        _count: { select: { attempts: true } },
      },
    }),
    db.notice.findFirst({
      where: { published: true },
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      select: {
        id: true,
        title: true,
        body: true,
        publishedAt: true,
        pinned: true,
      },
    }),
  ]);

  // Bucket time-series data
  const currEnroll = new Array<number>(current.length).fill(0);
  const prevEnroll = new Array<number>(previous.length).fill(0);
  for (const row of windowEnrollments) {
    const ci = findBucketIndex(row.enrolledAt, current);
    if (ci !== -1) currEnroll[ci] += 1;
    else {
      const pi = findBucketIndex(row.enrolledAt, previous);
      if (pi !== -1) prevEnroll[pi] += 1;
    }
  }

  const currRev = new Array<number>(current.length).fill(0);
  const prevRev = new Array<number>(previous.length).fill(0);
  for (const row of windowApprovedPayments) {
    const ci = findBucketIndex(row.submittedAt, current);
    if (ci !== -1) currRev[ci] += row.paidAmount;
    else {
      const pi = findBucketIndex(row.submittedAt, previous);
      if (pi !== -1) prevRev[pi] += row.paidAmount;
    }
  }

  const currScoreSum = new Array<number>(current.length).fill(0);
  const currScoreCnt = new Array<number>(current.length).fill(0);
  const prevScoreSum = new Array<number>(previous.length).fill(0);
  const prevScoreCnt = new Array<number>(previous.length).fill(0);
  const brackets = [
    { label: "0-50%", count: 0 },
    { label: "51-65%", count: 0 },
    { label: "66-75%", count: 0 },
    { label: "76-85%", count: 0 },
    { label: "86-100%", count: 0 },
  ];

  let rangeAttemptCount = 0;
  let rangeScoreTotal = 0;
  let prevAttemptCount = 0;
  let prevScoreTotal = 0;

  for (const att of windowExamAttempts) {
    const pct = att.total > 0 ? Math.min(100, Math.max(0, (att.score / att.total) * 100)) : 0;
    const ci = findBucketIndex(att.submittedAt, current);
    if (ci !== -1) {
      currScoreSum[ci] += pct;
      currScoreCnt[ci] += 1;
      rangeAttemptCount += 1;
      rangeScoreTotal += pct;
      if (pct <= 50) brackets[0].count += 1;
      else if (pct <= 65) brackets[1].count += 1;
      else if (pct <= 75) brackets[2].count += 1;
      else if (pct <= 85) brackets[3].count += 1;
      else brackets[4].count += 1;
    } else {
      const pi = findBucketIndex(att.submittedAt, previous);
      if (pi !== -1) {
        prevScoreSum[pi] += pct;
        prevScoreCnt[pi] += 1;
        prevAttemptCount += 1;
        prevScoreTotal += pct;
      }
    }
  }

  const series = current.map((b, i) => ({
    label: b.label,
    enrollments: currEnroll[i],
    prevEnrollments: prevEnroll[i],
    revenue: currRev[i],
    prevRevenue: prevRev[i],
    examScorePct: currScoreCnt[i] > 0 ? Math.round(currScoreSum[i] / currScoreCnt[i]) : 0,
    prevExamScorePct: prevScoreCnt[i] > 0 ? Math.round(prevScoreSum[i] / prevScoreCnt[i]) : 0,
  }));

  // Donut distribution
  const totalDonut = coursesForDonut.reduce((acc, c) => acc + c._count.enrollments, 0);
  const topFour = coursesForDonut.slice(0, 4);
  const restCount = coursesForDonut.slice(4).reduce((acc, c) => acc + c._count.enrollments, 0);
  const courseDistribution = topFour.map((c) => ({
    id: c.id,
    title: c.title,
    count: c._count.enrollments,
    pct: totalDonut > 0 ? Math.round((c._count.enrollments / totalDonut) * 100) : 0,
  }));
  if (restCount > 0) {
    courseDistribution.push({
      id: "other",
      title: "Other Courses",
      count: restCount,
      pct: totalDonut > 0 ? Math.round((restCount / totalDonut) * 100) : 0,
    });
  }

  // Enrich recent enrollments with progress, latest exam score, and pending doc flag
  const learnerIds = Array.from(new Set(recentEnrollmentRows.map((r) => r.user.id)));
  const [learnerAttempts, learnerCompletedLessons, learnerPendingDocs] =
    learnerIds.length > 0
      ? await Promise.all([
          db.$queryRaw<Array<{ userId: string; score: number; total: number }>>`
            SELECT attempt."userId", attempt."score", attempt."total"
            FROM unnest(ARRAY[${Prisma.join(learnerIds)}]::text[]) AS learner(id)
            CROSS JOIN LATERAL (
              SELECT a."userId", a."score", a."total"
              FROM "ExamAttempt" a
              WHERE a."userId" = learner.id AND a."total" > 0
                ${scope ? Prisma.sql`AND EXISTS (
                  SELECT 1 FROM "Exam" e WHERE e.id = a."examId"
                    AND e."courseId" = ANY(ARRAY[${Prisma.join(scope.length ? scope : [null])}]::text[])
                )` : Prisma.empty}
              ORDER BY a."submittedAt" DESC, a.id DESC
              LIMIT 1
            ) attempt
          `,
          db.lessonProgress.findMany({
            where: { userId: { in: learnerIds }, completed: true },
            select: {
              userId: true,
              lesson: { select: { module: { select: { courseId: true } } } },
            },
          }),
          scope
            ? Promise.resolve([])
            : db.documentSubmission.findMany({
                where: { userId: { in: learnerIds }, status: "PENDING" },
                select: { userId: true },
              }),
        ])
      : [[], [], []];

  const latestScoreByUser = new Map<string, number>();
  for (const att of learnerAttempts) {
    if (!latestScoreByUser.has(att.userId) && att.total > 0) {
      latestScoreByUser.set(att.userId, Math.round((att.score / att.total) * 100));
    }
  }

  const completedByUserCourse = new Map<string, number>();
  for (const lp of learnerCompletedLessons) {
    const key = `${lp.userId}:${lp.lesson.module.courseId}`;
    completedByUserCourse.set(key, (completedByUserCourse.get(key) ?? 0) + 1);
  }

  const pendingDocsUsers = new Set(
    learnerPendingDocs.map((d) => d.userId).filter((id): id is string => Boolean(id)),
  );

  const recentEnrollments = recentEnrollmentRows.map((row) => {
    const completed = completedByUserCourse.get(`${row.user.id}:${row.course.id}`) ?? 0;
    const totalLessons = row.course.lessonCount;
    const progressPct =
      totalLessons > 0 ? Math.min(100, Math.round((completed / totalLessons) * 100)) : 0;
    const examScore = latestScoreByUser.get(row.user.id) ?? null;
    const hasPendingDocs = pendingDocsUsers.has(row.user.id);

    return {
      id: row.id,
      enrolledAt: row.enrolledAt.toISOString(),
      status: row.status,
      progressPct,
      examScore,
      hasPendingDocs,
      user: row.user,
      course: {
        id: row.course.id,
        title: row.course.title,
      },
    };
  });

  const rangeEnrollments = currEnroll.reduce((a, b) => a + b, 0);
  const prevRangeEnrollments = prevEnroll.reduce((a, b) => a + b, 0);
  const rangeRevenue = currRev.reduce((a, b) => a + b, 0);
  const prevRangeRevenue = prevRev.reduce((a, b) => a + b, 0);

  return {
    students,
    activeEnrollments,
    pendingEnrollmentRequests,
    pendingExamEnrollmentRequests,
    totalRevenue: revenueAggregate._sum.paidAmount ?? 0,
    pendingCounselling,
    newContactMessages,
    pendingDocuments,
    publishedCourses,
    newsletterSubscribers,
    range,
    windowStart: startDate.toISOString(),
    kpis: {
      rangeEnrollments,
      prevRangeEnrollments,
      rangeRevenue,
      prevRangeRevenue,
      avgExamScorePct:
        rangeAttemptCount > 0 ? Math.round((rangeScoreTotal / rangeAttemptCount) * 10) / 10 : null,
      prevAvgExamScorePct:
        prevAttemptCount > 0 ? Math.round((prevScoreTotal / prevAttemptCount) * 10) / 10 : null,
      examAttemptCount: rangeAttemptCount,
    },
    series,
    courseDistribution,
    recentEnrollments,
    upcomingCounselling: upcomingCounsellingRows.map((c) => ({
      ...c,
      preferredDate: c.preferredDate.toISOString(),
      scheduledAt: c.scheduledAt ? c.scheduledAt.toISOString() : null,
    })),
    recentDocuments: recentDocumentRows.map((d) => ({
      ...d,
      createdAt: d.createdAt.toISOString(),
    })),
    examDistribution: brackets,
    recentExams: recentExamRows.map((e) => ({
      id: e.id,
      title: e.title,
      code: e.code ?? "EXAM",
      startsAt: e.startsAt.toISOString(),
      attempts: e._count.attempts,
    })),
    latestNotice: latestNotice
      ? {
          ...latestNotice,
          publishedAt: latestNotice.publishedAt.toISOString(),
        }
      : null,
  };
}

// Authentication and course assignments are resolved on each request. The
// cache key includes the selected range and the exact authorized course set.
const getCachedDashboardStats = unstable_cache(
  getAdminDashboardStats,
  ["admin-dashboard-stats-v1"],
  { revalidate: 30 },
);

export async function getDashboardStatsForStaff(user: AdminUser, range: DashboardTimeRange) {
  const scope = await getCourseScope(user);
  return getCachedDashboardStats(range, scope?.sort() ?? null);
}
