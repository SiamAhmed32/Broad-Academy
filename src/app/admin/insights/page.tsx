import AdminInsightsPage from "@/components/Admin/pages/AdminInsightsPage";
import { requireStaff } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { getGaStatus, type GaRangeDays } from "@/lib/insights/ga";
import { getSiteInsights } from "@/lib/insights/site";

const RANGES: GaRangeDays[] = [7, 30, 90];

export default async function Page({ searchParams }: {
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  await requireStaff(ADMIN_PERMISSIONS.INSIGHTS_VIEW);
  const params = await searchParams;
  const raw = Number(typeof params.range === "string" ? params.range : 30);
  const days = (RANGES.includes(raw as GaRangeDays) ? raw : 30) as GaRangeDays;

  const [ga, site] = await Promise.all([getGaStatus(days), getSiteInsights(days)]);
  return <AdminInsightsPage days={days} ga={ga} site={site} />;
}
