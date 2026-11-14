import { z } from "zod";
import { footerContact, footerSocialLinks } from "@/components/data/footerData";

export const founderPortrait = "/owner image/owner.jpg";
export const profilePlatforms = ["Facebook", "YouTube", "LinkedIn", "Instagram", "WhatsApp", "GitHub", "Discord", "Email", "Website"] as const;

function validProfileLink(platform: string, href: string) {
  if (platform === "Email") {
    return /^mailto:[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/i.test(href);
  }
  try {
    return new URL(href).protocol === "https:";
  } catch {
    return false;
  }
}

export const aboutSectionsSchema = z.array(z.object({
  title: z.string().trim().max(120),
  description: z.string().trim().max(1000),
  layout: z.enum(["featured", "grid"]),
  cards: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    role: z.string().trim().max(160),
    description: z.string().trim().max(1500),
    photo: z.string().trim().max(500),
    links: z.array(z.object({
      platform: z.enum(profilePlatforms),
      href: z.string().trim().min(1).max(500),
    }).refine(({ platform, href }) => validProfileLink(platform, href))).max(9).optional(),
  })).max(40),
})).max(12);

export type AboutSections = z.infer<typeof aboutSectionsSchema>;

export const defaultAboutSections: AboutSections = [
  {
    title: "Our Pioneers",
    description: "Meet the leadership behind Broad Academy.",
    layout: "featured",
    cards: [{
      name: "Adib Hasan",
      role: "Founder & CEO",
      description: "Broad Academy",
      photo: founderPortrait,
      links: [...footerSocialLinks.map(({ label, href }) => ({ platform: label, href })), { platform: "Email", href: `mailto:${footerContact.email}` }],
    }],
  },
  {
    title: "Our Team",
    description: "Meet the people who support students at Broad Academy.",
    layout: "grid",
    cards: [{ name: "Hasibul Hoque Probal", role: "Technical Support", description: "", photo: "" }],
  },
];
