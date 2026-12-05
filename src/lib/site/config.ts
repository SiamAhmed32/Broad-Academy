import { unstable_cache } from "next/cache";
import { Prisma } from "@/generated/prisma/client";

import { db } from "@/lib/db";
import { extractYouTubeVideoId } from "@/lib/video/youtube";

const SITE_CONFIG_ID = "default";

export async function getSiteConfig() {
  try {
    return await db.siteConfig.findUnique({
      where: { id: SITE_CONFIG_ID },
      select: { enrollmentGuideYoutubeUrl: true },
    });
  } catch {
    return null;
  }
}

export async function getCounsellingGuide() {
  return db.siteConfig.findUnique({
    where: { id: SITE_CONFIG_ID },
    select: { counsellingYoutubeUrl: true, counsellingDescription: true, counsellingBenefitsTitle: true, counsellingBenefitsText: true, counsellingStepsTitle: true, counsellingStepsText: true },
  });
}

async function loadPublicCounsellingGuide() {
  try {
    return await getCounsellingGuide();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2022") {
      try {
        const guide = await db.siteConfig.findUnique({
          where: { id: SITE_CONFIG_ID },
          select: { counsellingYoutubeUrl: true, counsellingDescription: true },
        });
        return guide && { ...guide, counsellingBenefitsTitle: null, counsellingBenefitsText: null, counsellingStepsTitle: null, counsellingStepsText: null };
      } catch (fallbackError) {
        if (fallbackError instanceof Prisma.PrismaClientKnownRequestError && fallbackError.code === "P2022") return null;
        throw fallbackError;
      }
    }
    throw error;
  }
}

export const getPublicCounsellingGuide = unstable_cache(
  loadPublicCounsellingGuide,
  ["public-counselling-guide"],
  { revalidate: 120, tags: ["counselling-guide"] },
);

export const getEnrollmentGuideVideo = unstable_cache(
  async () => {
    const config = await getSiteConfig();
    const rawUrl = config?.enrollmentGuideYoutubeUrl?.trim() || null;
    if (!rawUrl) return null;

    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) return null;

    return {
      videoId,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
    };
  },
  ["enrollment-guide-video"],
  { revalidate: 120, tags: ["site-config"] },
);
