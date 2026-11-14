import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { ComponentType } from "react";

import BrandLogo from "@/components/Brand/BrandLogo";
import {
  footerContact,
  footerLegalLinks,
  footerNavLinks,
  footerSocialLinks,
  footerTagline,
} from "@/components/data/footerData";
import { FacebookIcon, WhatsAppIcon, YouTubeIcon } from "@/components/icons/BrandIcons";
import { Container } from "@/components/reusables";

const socialIcons = { Facebook: FacebookIcon, WhatsApp: WhatsAppIcon, YouTube: YouTubeIcon };

const LinkColumn = ({
  title,
  links,
}: {
  title: string;
  links: { title: string; href: string }[];
}) => (
  <div>
    <h3 className="text-sm font-semibold text-white">
      {title}
    </h3>
    <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5">
      {links.map((link) => (
        <li key={`${title}-${link.href}`}>
          <Link
            href={link.href}
            className="text-sm text-white/65 underline-offset-4 transition hover:text-[#8ec5ff] hover:underline"
          >
            {link.title}
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

const ContactRow = ({
  icon: Icon,
  children,
  href,
}: {
  icon: ComponentType<{ className?: string }>;
  children: React.ReactNode;
  href?: string;
}) => {
  const content = (
    <>
      <span className="mt-1 flex shrink-0 items-center justify-center text-white/70">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 break-words leading-6">{children}</span>
    </>
  );

  return (
    <li>
      {href ? (
        <a
          href={href}
          className="group flex items-start gap-3 text-sm text-white/65 transition hover:text-white"
          {...(href.startsWith("http")
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          {content}
        </a>
      ) : (
        <div className="group flex items-start gap-3 text-sm text-white/65">
          {content}
        </div>
      )}
    </li>
  );
};

const Footer = () => {
  return (
    <footer className="bg-[#160f2c] text-soft">
      <Container className="pt-14 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <BrandLogo inverse />
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/65">
              {footerTagline}
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {footerSocialLinks.map((social) => {
                const Icon = socialIcons[social.label];
                return (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition hover:border-white/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Icon className="h-5 w-5" />
                </a>
              ); })}
            </div>
          </div>

          <div className="lg:col-span-4">
            <LinkColumn title="Company" links={[...footerNavLinks, ...footerLegalLinks]} />
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold text-white">
              Contact
            </h3>
            <ul className="mt-5 space-y-4">
              <ContactRow icon={Phone} href={footerContact.phoneHref}>
                01710785565 (ADIB HASAN, Founder &amp; CEO)
              </ContactRow>
              <ContactRow icon={Mail} href={footerContact.emailHref}>
                {footerContact.email}
              </ContactRow>
              <ContactRow icon={MapPin}>Banasree, Dhaka.</ContactRow>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 py-6 text-center">
          <p className="text-sm text-white/45" suppressHydrationWarning>
            © {new Date().getFullYear()} Broad Academy. All rights reserved.
          </p>

        </div>
      </Container>
    </footer>
  );
};

export default Footer;
