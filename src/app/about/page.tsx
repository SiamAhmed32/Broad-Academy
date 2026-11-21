import type { Metadata } from "next";

import AboutProfileCard from "@/components/About/AboutProfileCard";
import { Layout } from "@/components/Layout";
import { getAboutSections } from "@/lib/about/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us | Broad Academy",
  description:
    "Learn about Broad Academy — our mission, story, and commitment to helping Bangladeshi students excel from Class 6 through HSC.",
  openGraph: {
    title: "About Broad Academy",
    description:
      "A learning community built on expert mentorship, structured programs, and family-centered support.",
  },
};

const AboutRoutePage = async () => {
  const sections = await getAboutSections();
  return (
    <Layout>
      <main className="bg-white">
        {sections.map((section, index) => {
          const Heading = index === 0 ? "h1" : "h2";
          const featured = section.layout === "featured";
          return (
            <section key={index} className={`${index === 0 ? "pt-10 sm:pt-12" : "pt-3 sm:pt-4"} pb-3 sm:pb-4`}>
              <div className="mx-auto max-w-6xl px-5 sm:px-8">
                {section.title && <Heading className="text-center text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl">{section.title}</Heading>}
                {section.description && <p className="mx-auto mt-2 max-w-2xl whitespace-pre-line text-center font-medium leading-7 text-slate-600 sm:text-lg">{section.description}</p>}
                {section.cards.length > 0 && (
                  <div className={`mx-auto mt-6 flex flex-wrap justify-center gap-5 sm:mt-8 ${featured ? "max-w-[660px]" : ""}`}>
                    {section.cards.map((card, cardIndex) => (
                      <AboutProfileCard key={cardIndex} card={card} featured={featured} heading={index === 0 ? "h2" : "h3"} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </main>
    </Layout>
  );
};

export default AboutRoutePage;
