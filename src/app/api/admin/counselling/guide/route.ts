import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { requireStaffApi } from "@/lib/admin/guard";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";
import { db } from "@/lib/db";
import { getCounsellingGuide } from "@/lib/site/config";
import { extractYouTubeVideoId } from "@/lib/video/youtube";

const guideSchema = z.object({
  counsellingYoutubeUrl: z.string().trim().max(500).refine(
    (value) => !value || extractYouTubeVideoId(value) !== null,
    "Enter a valid YouTube video link.",
  ),
  counsellingDescription: z.string().trim().max(10000),
  counsellingBenefitsTitle: z.string().trim().max(200),
  counsellingBenefitsText: z.string().trim().max(10000),
  counsellingStepsTitle: z.string().trim().max(200),
  counsellingStepsText: z.string().trim().max(10000),
});

export async function GET() {
  const { error } = await requireStaffApi(ADMIN_PERMISSIONS.COUNSELLING);
  if (error) return error;
  return NextResponse.json({ success: true, data: (await getCounsellingGuide()) ?? {} });
}

export async function PATCH(request: NextRequest) {
  if (!isTrustedOrigin(request)) return errorResponse("Request origin could not be verified.", 403);
  const { error } = await requireStaffApi(ADMIN_PERMISSIONS.COUNSELLING);
  if (error) return error;

  const parsed = guideSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse(parsed.error.issues[0].message, 422);

  const { counsellingYoutubeUrl, counsellingDescription, counsellingBenefitsTitle, counsellingBenefitsText, counsellingStepsTitle, counsellingStepsText } = parsed.data;
  const guide = {
    counsellingYoutubeUrl: counsellingYoutubeUrl || null,
    counsellingDescription: counsellingDescription || null,
    counsellingBenefitsTitle,
    counsellingBenefitsText,
    counsellingStepsTitle,
    counsellingStepsText,
  };
  await db.siteConfig.upsert({
    where: { id: "default" },
    create: { id: "default", ...guide },
    update: guide,
    select: { id: true },
  });
  revalidateTag("counselling-guide", { expire: 0 });
  return NextResponse.json({ success: true });
}
