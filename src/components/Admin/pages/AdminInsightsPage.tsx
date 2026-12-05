"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ExternalLink,
  Globe2,
  Monitor,
  MousePointerClick,
  Plug,
  Smartphone,
  Tablet,
  Users,
} from "lucide-react";

import { AdminBadge, AdminCard } from "@/components/Admin";
import type { GaRangeDays, GaStatus } from "@/lib/insights/ga";
import type { SiteInsights } from "@/lib/insights/site";
import { cn } from "@/lib/utils";

const RANGES: { days: GaRangeDays; label: string }[] = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

const fmt = new Intl.NumberFormat("en-US");

function change(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function duration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function Delta({ value, inverse = false }: { value: number | null; inverse?: boolean }) {
  if (value === null) return <span className="text-xs font-medium text-slate-400">New</span>;
  if (Math.abs(value) < 0.5) return <span className="text-xs font-medium text-slate-400">No change</span>;
  const up = value > 0;
  const good = inverse ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold",
        good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {Math.abs(Math.round(value))}%
    </span>
  );
}

function Kpi({ label, value, delta, inverse }: { label: string; value: string; delta: number | null; inverse?: boolean }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">{value}</p>
        <Delta value={delta} inverse={inverse} />
      </div>
    </div>
  );
}

type Series = { id: string; label: string; color: string; points: number[] };

function LineChart({ labels, series }: { labels: string[]; series: Series[] }) {
  const [active, setActive] = useState(series[0]?.id);
  const current = series.find((s) => s.id === active) ?? series[0];
  const [hover, setHover] = useState<number | null>(null);
  if (!current || labels.length === 0) {
    return <p className="py-16 text-center text-sm text-slate-500">No data for this period.</p>;
  }

  const W = 800;
  const H = 240;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const max = Math.max(1, ...current.points);
  const niceMax = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const x = (i: number) => pad.l + (labels.length === 1 ? 0 : (i / (labels.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / niceMax) * (H - pad.t - pad.b);
  const line = current.points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(labels.length - 1).toFixed(1)},${H - pad.b} L${x(0).toFixed(1)},${H - pad.b} Z`;
  const ticks = [0, 1, 2, 3, 4].map((i) => (niceMax / 4) * i);
  const step = Math.max(1, Math.ceil(labels.length / 7));
  const shown = hover ?? labels.length - 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          {series.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={current.id === s.id}
              onClick={() => setActive(s.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 transition",
                current.id === s.id ? "bg-navy text-white shadow-sm" : "text-slate-600 hover:text-navy",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {labels[shown]} · <span className="font-semibold text-navy">{fmt.format(current.points[shown] ?? 0)}</span> {current.label.toLowerCase()}
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${current.label} over time`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e8edf5" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{Math.round(t)}</text>
          </g>
        ))}
        <path d={area} fill={current.color} opacity="0.1" />
        <path d={line} fill="none" stroke={current.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {labels.map((label, i) =>
          i % step === 0 || i === labels.length - 1 ? (
            <text key={label} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#94a3b8">{label.slice(5)}</text>
          ) : null,
        )}
        {hover !== null ? (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke={current.color} strokeDasharray="4 4" opacity="0.5" />
            <circle cx={x(hover)} cy={y(current.points[hover] ?? 0)} r="5" fill="#fff" stroke={current.color} strokeWidth="2.5" />
          </g>
        ) : null}
        {labels.map((label, i) => (
          <rect
            key={label}
            x={x(i) - (W - pad.l - pad.r) / labels.length / 2}
            y={pad.t}
            width={(W - pad.l - pad.r) / labels.length}
            height={H - pad.t - pad.b}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>
    </div>
  );
}

function BarList({ rows, empty }: { rows: { label: string; value: number; hint?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.label} className="relative overflow-hidden rounded-lg bg-slate-50">
          <div className="absolute inset-y-0 left-0 rounded-lg bg-accent/10" style={{ width: `${(row.value / max) * 100}%` }} />
          <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0 truncate font-medium text-navy" title={row.label}>{row.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-navy">
              {fmt.format(row.value)}
              {row.hint ? <span className="ml-1.5 text-xs font-normal text-slate-500">{row.hint}</span> : null}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Panel({ title, icon: Icon, children }: { title: string; icon: typeof Users; children: React.ReactNode }) {
  return (
    <AdminCard className="p-5">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-navy">
        <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
        {title}
      </h3>
      {children}
    </AdminCard>
  );
}

const deviceIcon = { desktop: Monitor, mobile: Smartphone, tablet: Tablet } as const;

export default function AdminInsightsPage({
  days,
  ga,
  site,
}: {
  days: GaRangeDays;
  ga: GaStatus;
  site: SiteInsights;
}) {
  const siteLabels = site.daily.map((d) => d.date);
  const gaReady = ga.state === "ready" ? ga.data : null;
  const trackingOn = Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-navy sm:text-3xl">Insights</h1>
          <p className="mt-1 text-sm text-slate-600">
            Website traffic from Google Analytics and growth from your own records, compared with the previous {days} days.
          </p>
        </div>
        <div role="group" aria-label="Date range" className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
          {RANGES.map((r) => (
            <Link
              key={r.days}
              href={`/admin/insights?range=${r.days}`}
              aria-current={days === r.days ? "true" : undefined}
              className={cn(
                "rounded-lg px-3.5 py-1.5 transition",
                days === r.days ? "bg-navy text-white shadow-sm" : "text-slate-600 hover:text-navy",
              )}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Website traffic */}
      <section className="space-y-4" aria-labelledby="traffic-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="traffic-heading" className="flex items-center gap-2 text-lg font-semibold text-navy">
            <BarChart3 className="h-5 w-5 text-accent" aria-hidden="true" /> Website traffic
          </h2>
          {gaReady ? (
            <AdminBadge variant="success">{gaReady.online} online now</AdminBadge>
          ) : (
            <AdminBadge variant="muted">Google Analytics</AdminBadge>
          )}
        </div>

        {ga.state === "not_configured" ? (
          <AdminCard className="p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Plug className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-navy">Connect Google Analytics</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Visitor numbers need a GA4 property. Add these settings in your hosting environment, then redeploy.
                </p>
                <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
                  <li>
                    In Google Analytics create a GA4 property and a Web data stream for the site. Copy the measurement ID (<code>G-XXXXXXXXXX</code>) into <code>NEXT_PUBLIC_GA_MEASUREMENT_ID</code>
                    {trackingOn ? " (already set)" : ""}.
                  </li>
                  <li>In Google Cloud, enable the &ldquo;Google Analytics Data API&rdquo; and create a service account with a JSON key.</li>
                  <li>In GA4 go to Admin, Property access management, and add the service account email as a Viewer.</li>
                  <li>
                    Set <code>GA_PROPERTY_ID</code> (numeric ID from Property details), <code>GA_CLIENT_EMAIL</code> and <code>GA_PRIVATE_KEY</code> from the JSON key.
                  </li>
                </ol>
                <p className="mt-4 text-xs text-slate-500">Still missing: {ga.missing.join(", ")}</p>
                <a
                  href="https://analytics.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
                >
                  Open Google Analytics <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </AdminCard>
        ) : null}

        {ga.state === "error" ? (
          <AdminCard className="border-rose-200 bg-rose-50/60 p-5">
            <p className="text-sm font-semibold text-rose-800">Google Analytics could not be loaded</p>
            <p className="mt-1 text-sm text-rose-700">{ga.message}</p>
            <p className="mt-2 text-xs text-rose-700/80">
              Check that the service account is a Viewer on the property and the Analytics Data API is enabled.
            </p>
          </AdminCard>
        ) : null}

        {gaReady ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Kpi label="Visitors" value={fmt.format(gaReady.totals.visitors)} delta={change(gaReady.totals.visitors, gaReady.previous.visitors)} />
              <Kpi label="Page views" value={fmt.format(gaReady.totals.pageViews)} delta={change(gaReady.totals.pageViews, gaReady.previous.pageViews)} />
              <Kpi label="Sessions" value={fmt.format(gaReady.totals.sessions)} delta={change(gaReady.totals.sessions, gaReady.previous.sessions)} />
              <Kpi label="Bounce rate" value={`${Math.round(gaReady.totals.bounceRate * 100)}%`} delta={change(gaReady.totals.bounceRate, gaReady.previous.bounceRate)} inverse />
              <Kpi label="Avg. session" value={duration(gaReady.totals.avgSessionSeconds)} delta={change(gaReady.totals.avgSessionSeconds, gaReady.previous.avgSessionSeconds)} />
            </div>
            <AdminCard className="p-5">
              <LineChart
                labels={gaReady.daily.map((d) => d.date)}
                series={[
                  { id: "visitors", label: "Visitors", color: "#1d6bff", points: gaReady.daily.map((d) => d.visitors) },
                  { id: "views", label: "Page views", color: "#0d9488", points: gaReady.daily.map((d) => d.pageViews) },
                ]}
              />
            </AdminCard>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Top pages" icon={MousePointerClick}>
                <BarList empty="No page views yet." rows={gaReady.pages.map((p) => ({ label: p.label, value: p.views, hint: "views" }))} />
              </Panel>
              <Panel title="Where visitors come from" icon={Globe2}>
                <BarList empty="No traffic sources yet." rows={gaReady.sources.map((s) => ({ label: s.label, value: s.sessions, hint: "sessions" }))} />
              </Panel>
              <Panel title="Referrers" icon={ExternalLink}>
                <BarList empty="No referrers yet." rows={gaReady.referrers.map((s) => ({ label: s.label, value: s.sessions, hint: "sessions" }))} />
              </Panel>
              <Panel title="Countries" icon={Globe2}>
                <BarList empty="No country data yet." rows={gaReady.countries.map((c) => ({ label: c.label, value: c.visitors, hint: "visitors" }))} />
              </Panel>
            </div>
            <Panel title="Devices" icon={Monitor}>
              <div className="grid gap-3 sm:grid-cols-3">
                {gaReady.devices.map((d) => {
                  const Icon = deviceIcon[d.label as keyof typeof deviceIcon] ?? Monitor;
                  const total = gaReady.devices.reduce((n, x) => n + x.visitors, 0) || 1;
                  return (
                    <div key={d.label} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <div>
                        <p className="text-sm font-semibold capitalize text-navy">{d.label}</p>
                        <p className="text-xs text-slate-500">{fmt.format(d.visitors)} visitors · {Math.round((d.visitors / total) * 100)}%</p>
                      </div>
                    </div>
                  );
                })}
                {gaReady.devices.length === 0 ? <p className="text-sm text-slate-500">No device data yet.</p> : null}
              </div>
            </Panel>
          </>
        ) : null}
      </section>

      {/* Academy growth */}
      <section className="space-y-4" aria-labelledby="growth-heading">
        <h2 id="growth-heading" className="flex items-center gap-2 text-lg font-semibold text-navy">
          <Users className="h-5 w-5 text-accent" aria-hidden="true" /> Academy growth
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="New students" value={fmt.format(site.totals.signups)} delta={change(site.totals.signups, site.previous.signups)} />
          <Kpi label="Enrollments" value={fmt.format(site.totals.enrollments)} delta={change(site.totals.enrollments, site.previous.enrollments)} />
          <Kpi label="Enrollment requests" value={fmt.format(site.totals.enrollmentRequests)} delta={change(site.totals.enrollmentRequests, site.previous.enrollmentRequests)} />
          <Kpi label="Counselling requests" value={fmt.format(site.totals.counselling)} delta={change(site.totals.counselling, site.previous.counselling)} />
        </div>
        <AdminCard className="p-5">
          <LineChart
            labels={siteLabels}
            series={[
              { id: "signups", label: "New students", color: "#1d6bff", points: site.daily.map((d) => d.signups) },
              { id: "enrollments", label: "Enrollments", color: "#0d9488", points: site.daily.map((d) => d.enrollments) },
              { id: "requests", label: "Requests", color: "#d97706", points: site.daily.map((d) => d.requests) },
            ]}
          />
        </AdminCard>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Most enrolled courses" icon={BarChart3}>
            <BarList empty="No enrollments in this period." rows={site.topCourses.map((c) => ({ label: c.title, value: c.enrollments, hint: "enrolled" }))} />
          </Panel>
          <Panel title="Right now" icon={Users}>
            <BarList
              empty=""
              rows={[
                { label: "Active students", value: site.funnel.activeStudents },
                { label: "Enrollment requests to review", value: site.funnel.pendingRequests },
                { label: `Requests approved (${days}d)`, value: site.funnel.approvedRequests },
                { label: "Counselling requests pending", value: site.funnel.pendingCounselling },
              ]}
            />
          </Panel>
        </div>
      </section>
    </div>
  );
}
