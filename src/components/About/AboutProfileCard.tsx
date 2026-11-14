"use client";

import Image from "next/image";
import { useState } from "react";
import { Camera, Globe, Mail, MessageCircle } from "lucide-react";
import { FacebookIcon, YoutubeIcon } from "@/components/Instructors/SocialIcons";
import { WhatsAppIcon } from "@/components/icons/BrandIcons";
import type { AboutSections } from "@/lib/about/content";
import styles from "./AboutProfileCard.module.css";

type Profile = AboutSections[number]["cards"][number];

const socialStyles = {
  Facebook: { icon: FacebookIcon, color: "bg-blue-600" },
  YouTube: { icon: YoutubeIcon, color: "bg-red-600" },
  LinkedIn: { icon: null, text: "in", color: "bg-sky-700" },
  Instagram: { icon: Camera, color: "bg-pink-700" },
  WhatsApp: { icon: WhatsAppIcon, color: "bg-green-700" },
  GitHub: { icon: null, text: "GH", color: "bg-slate-900" },
  Discord: { icon: MessageCircle, color: "bg-indigo-600" },
  Email: { icon: Mail, color: "bg-emerald-700" },
  Website: { icon: Globe, color: "bg-slate-700" },
};

export default function AboutProfileCard({ card, featured, heading }: {
  card: Profile;
  featured: boolean;
  heading: "h2" | "h3";
}) {
  const [flipped, setFlipped] = useState(false);
  const Heading = heading;
  const initials = card.name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("");

  return (
    <article className={`${styles.card} ${featured ? styles.featured : styles.compact}`} data-flipped={flipped}>
      <button
        type="button"
        className={styles.toggle}
        aria-label={`Flip profile card for ${card.name}`}
        aria-pressed={flipped}
        onClick={() => setFlipped((value) => !value)}
        onKeyDown={(event) => { if (event.key === "Escape") setFlipped(false); }}
      >
        <span className={styles.flipIcon} aria-hidden="true">↻</span>
      </button>
      <div className={styles.faces}>
        <div className={`${styles.face} ${styles.front}`} aria-hidden="true">
          <div className={styles.portrait}>
            {card.photo ? (
              <Image src={card.photo} alt="" fill sizes={featured ? "(max-width: 440px) 85vw, 280px" : "(max-width: 330px) 85vw, 206px"} className="object-cover object-top" />
            ) : <span>{initials}</span>}
          </div>
        </div>
        <div className={`${styles.face} ${styles.back}`}>
          <div className={styles.avatar} aria-hidden="true">
            {card.photo ? <Image src={card.photo} alt="" fill sizes={featured ? "150px" : "100px"} className="object-cover object-top" /> : initials}
          </div>
          <Heading className={styles.name}>{card.name}</Heading>
          {card.role && <p className="mt-1 font-semibold">{card.role}</p>}
          {card.description && <p className="mt-1 whitespace-pre-line leading-relaxed">{card.description}</p>}
          {!!card.links?.length && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {card.links.map(({ platform, href }, index) => {
                const social = socialStyles[platform];
                const Icon = social.icon;
                return (
                  <a
                    key={index}
                    href={href}
                    target={platform === "Email" ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    aria-label={`${card.name} · ${platform}`}
                    className={`grid size-10 place-items-center rounded-full text-sm font-bold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${social.color}`}
                  >
                    {Icon ? <Icon aria-hidden="true" className="size-5" /> : "text" in social ? social.text : null}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
