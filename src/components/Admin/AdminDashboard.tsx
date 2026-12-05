"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ClipboardCheck, FileText, GraduationCap, Mail, ReceiptText, TrendingUp, Users } from "lucide-react";
import { useEffect, useState } from "react";

import type { DashboardTimeRange, getAdminDashboardStats } from "@/lib/admin/dashboard-stats";
import { adminNavItems } from "@/lib/admin/nav";
import { ADMIN_PERMISSIONS, getPermissionsForUser, type AdminUser } from "@/lib/admin/permissions";
import { cn } from "@/lib/utils";

type Stats = Awaited<ReturnType<typeof getAdminDashboardStats>>;
type Metric = "enrollments" | "revenue";
type ChartStyle = "area" | "bars";

const ranges = { "7d": "7 days", "30d": "30 days", "90d": "90 days", "1y": "1 year" } as const;
const distributionColors = ["#2563eb", "#08918c", "#7856d6", "#db8c26", "#94a3b8"];
const number = (value: number) => value.toLocaleString("en-BD");
const money = (value: number) => `৳${number(value)}`;
const panel = "rounded-2xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,33,61,0.04)]";

export default function AdminDashboard({
  user,
  initialStats,
}: {
  user: AdminUser;
  initialStats: Promise<Stats | null> | null;
}) {
  const [useInitialStats, setUseInitialStats] = useState(true);
  const [range, setRange] = useState<DashboardTimeRange>("30d");
  const [metric, setMetric] = useState<Metric>("enrollments");
  const [chartStyle, setChartStyle] = useState<ChartStyle>("area");
  const [stats, setStats] = useState<Stats | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  const permissions = getPermissionsForUser(user);
  const canViewStats = permissions.includes(ADMIN_PERMISSIONS.STUDENTS_VIEW);
  const links = adminNavItems.filter((item) =>
    (item.anyOfPermissions ?? [item.permission]).some((permission) => permissions.includes(permission)),
  );
  const canOpen = (href: string) => links.some((item) => item.href === href.split("?")[0]);

  useEffect(() => {
    if (!canViewStats) return;
    const controller = new AbortController();
    async function load() {
      try {
        if (useInitialStats && initialStats) {
          const data = await initialStats;
          if (controller.signal.aborted) return;
          setStats(data);
          setStatus(data ? "ready" : "error");
          return;
        }
        const response = await fetch(`/api/admin/stats?range=${range}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error("Dashboard request failed");
        if (controller.signal.aborted) return;
        setStats(payload.data);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [canViewStats, initialStats, range, retry, useInitialStats]);

  const queues = stats ? [
    { label: "Course payments", value: stats.pendingEnrollmentRequests, href: "/admin/students?tab=requests", icon: ReceiptText },
    { label: "Exam payments", value: stats.pendingExamEnrollmentRequests, href: "/admin/exams/requests", icon: ClipboardCheck },
    { label: "Counselling requests", value: stats.pendingCounselling, href: "/admin/counselling", icon: CalendarDays },
    { label: "Document reviews", value: stats.pendingDocuments, href: "/admin/documents", icon: FileText },
    { label: "Contact messages", value: stats.newContactMessages, href: "/admin/contact", icon: Mail },
  ].filter((item) => canOpen(item.href)) : [];

  const canViewBookings = canOpen("/admin/counselling");
  const period = stats?.range === range ? stats : null;

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">Executive overview</h1>
          <p className="mt-1.5 text-sm text-slate-600">Enrollments, verified payments, and learner performance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canViewStats && (
            <div role="group" aria-label="Reporting period" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {(Object.keys(ranges) as DashboardTimeRange[]).map((value) => (
                <button key={value} type="button" aria-label={ranges[value]} aria-pressed={range === value} onClick={() => {
                  if (range !== value) { setUseInitialStats(false); setStatus("loading"); setRange(value); }
                }} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold uppercase", range === value ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-100")}>{value}</button>
              ))}
            </div>
          )}
          {canOpen("/admin/students") && (
            <Link href="/admin/students" className="inline-flex items-center gap-2 rounded-xl bg-[#123052] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900">
              View students <ArrowUpRight className="size-4" />
            </Link>
          )}
        </div>
      </section>

      {canViewStats && (
        <div aria-busy={status === "loading"} className="space-y-6">
          {status === "error" && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              Couldn’t load dashboard data.
              <button type="button" className="font-semibold underline" onClick={() => { setUseInitialStats(false); setStatus("loading"); setRetry((attempt) => attempt + 1); }}>Try again</button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Active students", value: stats && number(stats.students), detail: stats ? `${number(stats.activeEnrollments)} active course enrollments` : "", icon: Users, tone: "bg-blue-50 text-blue-700" },
              { label: "Verified revenue", value: period && money(period.kpis.rangeRevenue), detail: period ? `${money(period.kpis.prevRangeRevenue)} in the previous period` : "", icon: TrendingUp, tone: "bg-indigo-50 text-indigo-700" },
              { label: "Average exam score", value: period?.kpis.avgExamScorePct == null ? null : `${period.kpis.avgExamScorePct}%`, detail: period ? `${number(period.kpis.examAttemptCount)} submitted attempts` : "", icon: GraduationCap, tone: "bg-teal-50 text-teal-700" },
              { label: "Counselling requests", value: canOpen("/admin/counselling") ? stats && number(stats.pendingCounselling) : stats && number(stats.publishedCourses), detail: canOpen("/admin/counselling") ? "Awaiting review" : "Published in the catalogue", icon: canOpen("/admin/counselling") ? CalendarDays : BookOpen, tone: "bg-amber-50 text-amber-800", hidden: !canOpen("/admin/counselling") },
            ].map(({ label, value, detail, icon: Icon, tone, hidden }) => (
              <div key={label} className={cn(panel, "min-w-0 p-4 sm:p-5")}>
                <div className="flex min-h-9 items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-600">{hidden ? "Published courses" : label}</p>
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone)}><Icon className="size-4" /></span>
                </div>
                <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-navy tabular-nums sm:text-3xl">{value ?? "—"}</p>
                <p className="mt-1 min-h-4 text-xs text-slate-500">{detail}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,2.05fr)_minmax(0,1fr)]">
            <section className={cn(panel, "min-w-0 p-4 sm:p-6")}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-navy">Performance trends</h2>
                  <p className="mt-1 text-sm text-slate-500">Current period compared with the previous period</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div role="group" aria-label="Chart style" className="inline-flex rounded-lg border border-slate-200 p-1">
                    {(["area", "bars"] as const).map((value) => (
                      <button key={value} type="button" aria-pressed={chartStyle === value} onClick={() => setChartStyle(value)} className={toggleClass(chartStyle === value)}>{value}</button>
                    ))}
                  </div>
                  <div role="group" aria-label="Chart metric" className="inline-flex rounded-lg bg-slate-100 p-1">
                    {(["enrollments", "revenue"] as const).map((value) => (
                      <button key={value} type="button" aria-pressed={metric === value} onClick={() => setMetric(value)} className={toggleClass(metric === value)}>{value}</button>
                    ))}
                  </div>
                </div>
              </div>
              {period ? <TrendChart stats={period} metric={metric} chartStyle={chartStyle} /> : <p role="status" className="grid min-h-80 place-items-center text-sm text-slate-500">{status === "error" ? "Trend data unavailable" : "Loading trends…"}</p>}
            </section>

            <section className={cn(panel, "p-4 sm:p-6")}>
              <h2 className="text-lg font-semibold text-navy">Enrollments by course</h2>
              <CourseDistribution courses={stats?.courseDistribution} />
            </section>
          </div>

          <div className="@container min-w-0 space-y-5">
            <section className={cn(panel, "min-w-0 overflow-hidden")}>
              <div className="flex items-center justify-between gap-3 px-4 py-5 sm:px-6">
                <div>
                  <h2 className="text-lg font-semibold text-navy">Learner activity</h2>
                  <p className="mt-1 text-sm text-slate-500">Recent enrollments and course progress</p>
                </div>
                <Link href="/admin/students" className="shrink-0 text-xs font-semibold text-blue-700 hover:underline">View students</Link>
              </div>
              {stats?.recentEnrollments.length ? (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {stats.recentEnrollments.slice(0, 6).map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-6">
                      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{row.user.fullName.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>
                      <div className="min-w-0 flex-[1_1_9rem]">
                        <Link href={`/admin/students/${row.user.id}`} className="text-sm font-semibold text-navy hover:underline">{row.user.fullName}</Link>
                        <p className="text-xs text-slate-600">{row.course.title}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <progress className="h-2 w-16 accent-blue-600" max={100} value={row.progressPct} aria-label={`${row.user.fullName} course progress`} />
                        <span className="w-9 text-right tabular-nums">{row.progressPct}%</span>
                        <span className="min-w-16 rounded-md bg-slate-100 px-2 py-1 text-center font-semibold text-navy tabular-nums">{row.examScore === null ? "No score" : `Exam ${row.examScore}%`}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 pb-6 text-sm text-slate-500 sm:px-6">{stats ? "No recent enrollments." : status === "error" ? "Enrollment data unavailable." : "Loading enrollments…"}</p>}
            </section>
            {stats && (canOpen("/admin/documents") || canOpen("/admin/exams")) && (
              <section aria-labelledby="admin-review-heading" className={cn(panel, "overflow-hidden")}>
                <div className="border-b border-slate-100 px-4 py-5 sm:px-6">
                  <h2 id="admin-review-heading" className="text-lg font-semibold text-navy">Academic operations</h2>
                </div>
                <div className={cn("grid divide-y divide-slate-100", canOpen("/admin/documents") && canOpen("/admin/exams") && "@3xl:grid-cols-2 @3xl:divide-x @3xl:divide-y-0")}>
                  {canOpen("/admin/documents") && (
                    <div className="px-4 py-5 sm:px-6">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-navy">Documents awaiting review</h3>
                        <Link href="/admin/documents" className="text-sm font-semibold text-blue-700 hover:underline">Open reviews</Link>
                      </div>
                      {stats.recentDocuments.length ? (
                        <ul className="divide-y divide-slate-100">
                          {stats.recentDocuments.map((document) => (
                            <li key={document.id} className="flex items-center gap-3 py-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800"><FileText className="size-4" /></span>
                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-semibold text-navy">{document.fullName}</p>
                                <p className="text-xs capitalize text-slate-600">{document.documentType.toLowerCase().replaceAll("_", " ")}</p>
                              </div>
                              <time dateTime={document.createdAt} className="shrink-0 text-xs text-slate-600">{formatReviewDate(document.createdAt)}</time>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">No documents to display.</p>}
                    </div>
                  )}
                  {canOpen("/admin/exams") && (
                    <div className="px-4 py-5 sm:px-6">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-navy">Exam participation</h3>
                        <Link href="/admin/exams" className="text-sm font-semibold text-blue-700 hover:underline">View exam monitoring</Link>
                      </div>
                      {stats.recentExams.length ? (
                        <ul className="divide-y divide-slate-100">
                          {stats.recentExams.map((exam) => (
                            <li key={exam.id} className="flex items-center gap-3 py-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><ClipboardCheck className="size-4" /></span>
                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-semibold text-navy">{exam.title}</p>
                                <time dateTime={exam.startsAt} className="text-xs text-slate-600">{formatReviewDate(exam.startsAt)}</time>
                              </div>
                              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-navy tabular-nums">{number(exam.attempts)} {exam.attempts === 1 ? "attempt" : "attempts"}</span>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">No published exams to display.</p>}
                    </div>
                  )}
                </div>
              </section>
            )}
            {queues.length > 0 && (
              <section className={cn(panel, "p-4 sm:p-6")}>
                <h2 className="text-lg font-semibold text-navy">Work queue</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {[...queues].sort((a, b) => b.value - a.value).map(({ label, value, href, icon: Icon }) => (
                    <Link key={href} href={href} className="group flex min-w-0 flex-[1_1_100%] items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-navy transition hover:border-blue-200 hover:bg-blue-50 @xl:flex-[1_1_40%] @4xl:flex-[1_1_29%]">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-blue-50"><Icon className="size-4" /></span>
                      <span className="flex-1">{label}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", value > 0 ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-600")}>{number(value)}</span>
                      <ArrowRight className="size-4 text-slate-400" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {stats && canViewBookings && (
              <section className={cn(panel, "p-4 sm:p-6")}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-navy">Counselling bookings</h2>
                  <Link href="/admin/counselling" className="text-xs font-semibold text-blue-700 hover:underline">View all</Link>
                </div>
                {stats.upcomingCounselling.length ? (
                  <ul className="mt-4 flex flex-wrap gap-3">
                    {stats.upcomingCounselling.map((booking) => (
                      <li key={booking.id} className="min-w-0 flex-[1_1_100%] rounded-xl border border-slate-200 bg-slate-50/70 p-3 @xl:flex-[1_1_40%] @5xl:flex-[1_1_22%]">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-blue-800">
                            {booking.scheduledAt
                              ? new Date(booking.scheduledAt).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
                              : new Date(booking.preferredDate).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", month: "short", day: "numeric" })}
                          </span>
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", booking.status === "CONFIRMED" ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-900")}>
                            {booking.status === "CONFIRMED" ? "Confirmed" : "Pending"}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-navy">{booking.fullName}</p>
                        {booking.subjectInterest && <p className="text-xs text-slate-600">{booking.subjectInterest}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-3 text-sm text-slate-500">No bookings to display.</p>}
              </section>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

function formatReviewDate(value: string) {
  return new Date(value).toLocaleDateString("en-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function toggleClass(active: boolean) {
  return cn("rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition", active ? "bg-blue-100 text-blue-900" : "text-slate-600 hover:text-navy");
}

function TrendChart({ stats, metric, chartStyle }: { stats: Stats; metric: Metric; chartStyle: ChartStyle }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const revenue = metric === "revenue";
  const format = revenue ? money : number;
  const value = revenue ? stats.kpis.rangeRevenue : stats.kpis.rangeEnrollments;
  const previous = revenue ? stats.kpis.prevRangeRevenue : stats.kpis.prevRangeEnrollments;
  const delta = previous > 0 ? Math.round(((value - previous) / previous) * 100) : null;
  const peak = Math.max(1, ...stats.series.flatMap((point) => revenue
    ? [point.revenue, point.prevRevenue]
    : [point.enrollments, point.prevEnrollments]));
  const max = Math.ceil(peak / 4) * 4;
  const points = stats.series.map((point, index) => ({
    label: point.label,
    current: point[metric],
    previous: revenue ? point.prevRevenue : point.prevEnrollments,
    x: (index + 0.5) / stats.series.length * 100,
  }));
  const height = (value: number) => value / max * 100;
  const line = (key: "current" | "previous") => points.map((point) => `${point.x},${100 - height(point[key])}`).join(" ");
  const selected = hovered === null ? null : points[hovered];

  return (
    <figure className="mt-5">
      <figcaption className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-3xl font-semibold tracking-tight text-navy tabular-nums">{format(value)}</span>
          {delta !== null && (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold", delta < 0 ? "bg-rose-50 text-rose-700" : "bg-teal-50 text-teal-800")}>
              {delta < 0 ? <ArrowDownRight className="size-3" /> : <ArrowUpRight className="size-3" />}{delta > 0 ? "+" : ""}{delta}%
            </span>
          )}
        </div>
        <div className="flex gap-4 pb-1 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-blue-600" />Current</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-slate-400" />Previous</span>
        </div>
      </figcaption>
      <div className="mt-4 flex overflow-x-auto pt-2 pb-1">
        <div aria-hidden="true" className="relative h-52 w-14 shrink-0 sm:h-64 sm:w-[4.5rem]">
          {[100, 75, 50, 25, 0].map((tick) => (
            <span key={tick} className="absolute right-3 translate-y-1/2 text-[10px] text-slate-500 tabular-nums sm:text-xs" style={{ bottom: `${tick}%` }}>
              {revenue ? `৳${Intl.NumberFormat("en-BD", { notation: "compact", maximumFractionDigits: 1 }).format(max * tick / 100)}` : number(max * tick / 100)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ minWidth: points.length * 34 }}>
          <div className="relative h-52 border-b border-slate-200 bg-[linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-size-[100%_25%] sm:h-64">
            {chartStyle === "area" && (
              <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
                <polygon points={`${points[0]?.x ?? 0},100 ${line("current")} ${points.at(-1)?.x ?? 100},100`} className="fill-blue-100/85" />
                <polyline points={line("previous")} fill="none" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" className="stroke-slate-400" />
                <polyline points={line("current")} fill="none" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-blue-600" />
              </svg>
            )}
            <div className="absolute inset-0 flex" onMouseLeave={() => setHovered(null)}>
              {points.map((point, index) => (
                <button key={index} type="button" aria-label={`${point.label}. Current ${format(point.current)}. Previous ${format(point.previous)}.`} onMouseEnter={() => setHovered(index)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onClick={() => setHovered(index)} className={cn("relative flex min-w-0 flex-1 items-end justify-center gap-1 focus-visible:outline-2 focus-visible:outline-blue-700", hovered === index && "bg-blue-100/25")}>
                  {chartStyle === "bars" ? (
                    <>
                      <span className="w-[31%] max-w-6 rounded-t bg-slate-300" style={{ height: `${height(point.previous)}%` }} />
                      <span className="w-[31%] max-w-6 rounded-t bg-blue-600" style={{ height: `${height(point.current)}%` }} />
                    </>
                  ) : hovered === index && <span className="absolute size-2.5 translate-y-1/2 rounded-full border-2 border-blue-600 bg-white" style={{ bottom: `${height(point.current)}%` }} />}
                </button>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="flex">{points.map((point, index) => <span key={index} className="min-w-0 flex-1 pt-2 text-center text-[10px] text-slate-600 sm:text-xs">{point.label}</span>)}</div>
        </div>
      </div>
      <div className="mt-2 min-h-8 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {selected ? <><strong className="text-navy">{selected.label}</strong> · Current {format(selected.current)} · Previous {format(selected.previous)}</> : "Select a point to see both values."}
      </div>
    </figure>
  );
}

function CourseDistribution({ courses }: { courses?: Stats["courseDistribution"] }) {
  const visible = courses?.filter((course) => course.count > 0) ?? [];
  const total = visible.reduce((sum, course) => sum + course.count, 0);
  const stops: string[] = [];
  let count = 0;
  for (const course of visible) {
    const start = count / total * 100;
    count += course.count;
    stops.push(`${distributionColors[stops.length]} ${start}% ${count / total * 100}%`);
  }
  return (
    <>
      <div className="mx-auto my-8 grid size-44 place-items-center rounded-full bg-slate-100" style={stops.length ? { backgroundImage: `conic-gradient(${stops.join(",")})` } : undefined}>
        <div className="grid size-36 content-center rounded-full bg-white text-center">
          <span className="text-2xl font-semibold text-navy tabular-nums">{courses ? number(total) : "—"}</span>
          <span className="text-xs text-slate-600">Enrollments</span>
        </div>
      </div>
      {visible.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {visible.map((course, index) => (
            <li key={course.id} className="flex items-start gap-2 text-sm text-slate-700">
              <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: distributionColors[index] }} />
              <span className="flex-1">{course.title}</span><span className="font-semibold tabular-nums">{course.pct}%</span>
            </li>
          ))}
        </ul>
      ) : courses && <p className="mt-4 text-center text-sm text-slate-500">No active enrollments yet.</p>}
    </>
  );
}
