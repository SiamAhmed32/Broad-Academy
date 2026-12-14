import { Suspense } from "react";
import Image from "next/image";
import { Container } from "@/components/reusables";
import { fetchHeroCourses } from "@/lib/courses/homepage";
import HeroRightSection from "./HeroRightSection";
import HeroLeftSection from "./HeroLeftSection";
import HeroCommunityStrip from "./HeroCommunityStrip";

async function CourseSpotlight() {
  const courses = await fetchHeroCourses();
  if (!courses.length) {
    return (
      <Image
        src="/owner image/owner.jpg"
        alt="Broad Academy founder"
        width={3264}
        height={2448}
        className="rounded-3xl shadow-xl"
      />
    );
  }
  return <HeroRightSection courses={courses} />;
}

export default function HeroPage() {
  return (
    <section className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_80%_45%,#c7e3ff,transparent_53%),linear-gradient(115deg,#fff_5%,#eef6ff_85%)] text-navy">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(#246ccb12_1px,transparent_1px),linear-gradient(90deg,#246ccb12_1px,transparent_1px)] bg-size-[44px_44px] mask-[radial-gradient(ellipse_at_80%_50%,black,transparent_67%)]"
      />
      <Container className="grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.04fr] lg:gap-12 lg:pt-20 lg:pb-0">
        <HeroLeftSection />
        <div className="mx-auto w-full min-w-0 max-w-xl px-2 sm:px-5">
          <Suspense fallback={<div className="aspect-[1.12] animate-pulse rounded-3xl bg-white/65" />}>
            <CourseSpotlight />
          </Suspense>
        </div>
      </Container>
      <Container className="-mt-4 pb-10 sm:-mt-6 sm:pb-12 lg:mt-0 lg:pb-16">
        <HeroCommunityStrip />
      </Container>
    </section>
  );
}
