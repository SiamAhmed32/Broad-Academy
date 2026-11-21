import type { Metadata } from "next";

import { Layout } from "@/components/Layout";
import CounsellingPageContent from "@/components/ConsultationSection/CounsellingPageContent";
import CounsellingGuide from "@/components/ConsultationSection/CounsellingGuide";
import { getPublicCounsellingGuide } from "@/lib/site/config";
import { extractYouTubeVideoId } from "@/lib/video/youtube";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Study Plan / Counselling",
  description:
    "Request a Study Plan / Counselling session. Our advisors will reach out personally to help you choose the right academic path for your child.",
};

export default async function CounsellingPage() {
  const guide = await getPublicCounsellingGuide();
  const videoId = extractYouTubeVideoId(guide?.counsellingYoutubeUrl ?? "");
  return (
    <Layout>
      <CounsellingPageContent
        guide={<CounsellingGuide videoId={videoId} description={guide?.counsellingDescription ?? null} sections={guide ?? undefined} />}
      />
    </Layout>
  );
}
