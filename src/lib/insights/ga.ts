import { createSign } from "node:crypto";

/**
 * Minimal Google Analytics 4 Data API client. It signs a service-account JWT
 * itself, so no extra dependency is needed.
 */

export type GaRangeDays = 7 | 30 | 90;

export type GaMetricTotals = {
  visitors: number;
  newVisitors: number;
  sessions: number;
  pageViews: number;
  bounceRate: number; // 0..1
  avgSessionSeconds: number;
};

export type GaInsights = {
  totals: GaMetricTotals;
  previous: GaMetricTotals;
  daily: { date: string; visitors: number; pageViews: number }[];
  pages: { label: string; visitors: number; views: number }[];
  sources: { label: string; sessions: number }[];
  referrers: { label: string; sessions: number }[];
  devices: { label: string; visitors: number }[];
  countries: { label: string; visitors: number }[];
  online: number;
};

export type GaStatus =
  | { state: "not_configured"; missing: string[] }
  | { state: "error"; message: string }
  | { state: "ready"; data: GaInsights };

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";

function readConfig() {
  const propertyId = process.env.GA_PROPERTY_ID?.trim().replace(/^properties\//, "");
  const clientEmail = process.env.GA_CLIENT_EMAIL?.trim();
  const privateKey = process.env.GA_PRIVATE_KEY?.replace(/\\n/g, "\n").replace(/^"|"$/g, "").trim();
  const missing = [
    !propertyId && "GA_PROPERTY_ID",
    !clientEmail && "GA_CLIENT_EMAIL",
    !privateKey && "GA_PRIVATE_KEY",
  ].filter(Boolean) as string[];
  return { propertyId, clientEmail, privateKey, missing };
}

function b64url(input: string | Buffer) {
  return Buffer.from(input).toString("base64url");
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function getAccessToken(clientEmail: string, privateKey: string) {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: clientEmail,
      scope: SCOPE,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(privateKey).toString("base64url");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`,
    }),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error_description?: string }
    | null;
  if (!response.ok || !json?.access_token) {
    throw new Error(json?.error_description ?? "Google sign-in for Analytics failed.");
  }
  tokenCache = {
    token: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  return tokenCache.token;
}

type GaRow = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
type GaReport = { rows?: GaRow[] };

async function callApi(propertyId: string, token: string, method: string, body: unknown) {
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${method}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );
  const json = (await response.json().catch(() => null)) as
    | (GaReport & { error?: { message?: string } })
    | null;
  if (!response.ok) {
    throw new Error(json?.error?.message ?? `Google Analytics returned ${response.status}.`);
  }
  return json ?? {};
}

const num = (value: string | undefined) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

function emptyTotals(): GaMetricTotals {
  return { visitors: 0, newVisitors: 0, sessions: 0, pageViews: 0, bounceRate: 0, avgSessionSeconds: 0 };
}

function totalsFromRow(row?: GaRow): GaMetricTotals {
  const m = row?.metricValues ?? [];
  return {
    visitors: num(m[0]?.value),
    newVisitors: num(m[1]?.value),
    sessions: num(m[2]?.value),
    pageViews: num(m[3]?.value),
    bounceRate: num(m[4]?.value),
    avgSessionSeconds: num(m[5]?.value),
  };
}

function ranked<T>(report: GaReport, map: (dim: string, metrics: number[]) => T): T[] {
  return (report.rows ?? []).map((row) =>
    map(
      row.dimensionValues?.[0]?.value || "(not set)",
      (row.metricValues ?? []).map((m) => num(m.value)),
    ),
  );
}

const cache = new Map<string, { at: number; data: GaInsights }>();
const CACHE_MS = 5 * 60_000;

export async function getGaStatus(days: GaRangeDays): Promise<GaStatus> {
  const { propertyId, clientEmail, privateKey, missing } = readConfig();
  if (!propertyId || !clientEmail || !privateKey) return { state: "not_configured", missing };

  const hit = cache.get(`${propertyId}:${days}`);
  if (hit && Date.now() - hit.at < CACHE_MS) return { state: "ready", data: hit.data };

  try {
    const token = await getAccessToken(clientEmail, privateKey);
    const current = { startDate: `${days - 1}daysAgo`, endDate: "today" };
    const previous = { startDate: `${days * 2 - 1}daysAgo`, endDate: `${days}daysAgo` };
    const metrics = [
      "activeUsers",
      "newUsers",
      "sessions",
      "screenPageViews",
      "bounceRate",
      "averageSessionDuration",
    ].map((name) => ({ name }));
    const run = (body: object) => callApi(propertyId, token, "runReport", body);

    const [totals, daily, pages, sources, referrers, devices, countries, realtime] = await Promise.all([
      run({ dateRanges: [current, previous], metrics }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "date" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 8,
      }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "sessionSource" }],
        metrics: [{ name: "sessions" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 8,
      }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      }),
      run({
        dateRanges: [current],
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 8,
      }),
      callApi(propertyId, token, "runRealtimeReport", { metrics: [{ name: "activeUsers" }] }).catch(
        () => ({}) as GaReport,
      ),
    ]);

    // With two date ranges GA adds a "dateRange" dimension to every row.
    const byRange = (name: string) =>
      (totals.rows ?? []).find((row) => row.dimensionValues?.some((d) => d.value === name));
    const data: GaInsights = {
      totals: byRange("date_range_0") ? totalsFromRow(byRange("date_range_0")) : emptyTotals(),
      previous: byRange("date_range_1") ? totalsFromRow(byRange("date_range_1")) : emptyTotals(),
      daily: ranked(daily, (date, [visitors, pageViews]) => ({
        date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
        visitors,
        pageViews,
      })),
      pages: ranked(pages, (label, [views, visitors]) => ({ label, views, visitors })),
      sources: ranked(sources, (label, [sessions]) => ({ label, sessions })),
      referrers: ranked(referrers, (label, [sessions]) => ({ label, sessions })),
      devices: ranked(devices, (label, [visitors]) => ({ label, visitors })),
      countries: ranked(countries, (label, [visitors]) => ({ label, visitors })),
      online: num(realtime.rows?.[0]?.metricValues?.[0]?.value),
    };
    cache.set(`${propertyId}:${days}`, { at: Date.now(), data });
    return { state: "ready", data };
  } catch (error) {
    console.error("Google Analytics report failed.", error);
    return {
      state: "error",
      message: error instanceof Error ? error.message : "Google Analytics could not be reached.",
    };
  }
}
