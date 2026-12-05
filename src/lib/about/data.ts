import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import { aboutSectionsSchema, defaultAboutSections } from "./content";

export async function getAboutSections() {
  const content = await db.aboutPageContent.findUnique({ where: { id: "about" } });
  if (!content) return defaultAboutSections;
  const founder = defaultAboutSections[0].cards[0];
  return aboutSectionsSchema.parse(content.sections).map((section) => ({
    ...section,
    cards: section.cards.map((card) =>
      card.name.toLowerCase() === founder.name.toLowerCase() && card.links === undefined
        ? { ...card, photo: card.photo || founder.photo, links: founder.links }
        : card,
    ),
  }));
}

export const getPublicAboutSections = unstable_cache(
  getAboutSections,
  ["public-about-sections"],
  { revalidate: 120, tags: ["about-content"] },
);
