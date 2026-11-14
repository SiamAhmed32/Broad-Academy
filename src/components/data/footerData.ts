import { contactDetails } from "@/components/data/contactData";
import type { NavSession } from "@/lib/nav/types";
import { navLinks } from "@/components/data/navData";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/site/community";

export const footerTagline =
  "Broad Academy offers quality education from Class 7 to university admission, helping students learn, grow, and succeed.";

/** Main site pages — mirrors the navbar, no duplicates elsewhere. */
export const footerNavLinks = navLinks;

export const footerContact = {
  email: contactDetails.email,
  emailHref: contactDetails.emailHref,
  phone: contactDetails.phone,
  phoneHref: contactDetails.phoneHref,
  whatsappHref: contactDetails.whatsappHref,
  technicalWhatsapp: contactDetails.technicalWhatsapp,
  technicalWhatsappHref: contactDetails.technicalWhatsappHref,
  address: contactDetails.address,
  hours: contactDetails.hours,
};

export const footerSocialLinks = [
  {
    label: "Facebook",
    href: "https://www.facebook.com/broadacademybd/",
  },
  {
    label: "WhatsApp",
    href: WHATSAPP_COMMUNITY_URL,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/c/BroadAcademy",
  },
] as const;

/** Legal pages — shown once in the bottom bar only. */
export const footerLegalLinks = [
  { title: "Privacy Policy", href: "/privacy-policy" },
  { title: "Terms & Conditions", href: "/terms-and-conditions" },
  { title: "Refund Policy", href: "/refund-policy" },
];

/** Account column — reflects whether someone is signed in, and their role. */
export function footerAccountLinksFor(navSession: NavSession | null) {
  if (!navSession) {
    return [
      { title: "Log In", href: "/login" },
      { title: "Get Started", href: "/register" },
    ];
  }

  if (navSession.role === "ADMIN") {
    return [
      { title: "Admin panel", href: "/admin" },
      { title: "Manage courses", href: "/admin/courses" },
      { title: "Manage students", href: "/admin/students" },
    ];
  }

  return [
    { title: "My dashboard", href: "/dashboard" },
    { title: "My profile", href: "/dashboard/profile" },
    { title: "Submit documents", href: "/submit-documents" },
  ];
}
