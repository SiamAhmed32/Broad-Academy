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
    select: { counsellingYoutubeUrl: true, counsellingDescription: true },
  });
}

export async function getPublicCounsellingGuide() {
  try {
    return await getCounsellingGuide();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2022") return null;
    throw error;
  }
}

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
