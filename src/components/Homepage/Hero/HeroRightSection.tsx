"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { PublicCourse } from "@/lib/courses/types";

type HeroCourse = Pick<PublicCourse, "slug" | "title" | "price" | "thumbnailUrl">;

// 1 = moving to the next course (top card leaves to the left), -1 = previous.
type Direction = 1 | -1;

const SWIPE_THRESHOLD = 70;
const AUTOPLAY_MS = 5000;
const IMAGE_SIZES = "(min-width: 640px) 512px, 90vw";
const imageSrc = (course: HeroCourse) => course.thumbnailUrl || "/hero/students-collage.png";

// A deck: the top card can be dragged; the course that comes next waits
// right behind it. On a swipe the top card flies off (tilting with x) and the
// card behind rises into its place. Every card sits in the same grid cell,
// so the deck never changes the page layout.
const cardVariants: Variants = {
  enter: { opacity: 0, scale: 0.86, y: 34, zIndex: 0 },
  behind: {
    opacity: 1,
    scale: 0.93,
    y: 26,
    zIndex: 1,
    transition: { type: "spring", stiffness: 260, damping: 28 },
  },
  top: {
    opacity: 1,
    scale: 1,
    y: 0,
    zIndex: 2,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
  // A waiting card that is replaced (drag changed direction) just fades away.
  fadeOut: { opacity: 0, scale: 0.86, y: 34, zIndex: 0, pointerEvents: "none", transition: { duration: 0.2 } },
  exit: (direction: Direction) => ({
    x: direction * -380,
    opacity: 0,
    zIndex: 3,
    // A leaving card must not catch clicks meant for the new top card.
    pointerEvents: "none",
    transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
  }),
};

function CourseCard({
  course,
  isTop,
  canSwipe,
  onPeek,
  onSwipe,
}: {
  course: HeroCourse;
  isTop: boolean;
  canSwipe: boolean;
  onPeek: (direction: Direction) => void;
  onSwipe: (direction: Direction) => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-400, 0, 400], [-9, 0, 9]);
  const start = useRef<number | null>(null);
  const dragged = useRef(false);

  // Swiping back puts the old top card behind the deck: drop its drag offset.
  useEffect(() => {
    if (!isTop) animate(x, 0, { type: "spring", stiffness: 260, damping: 28 });
  }, [isTop, x]);

  function settle() {
    animate(x, 0, { type: "spring", stiffness: 420, damping: 32 });
    onPeek(1);
  }

  function release(clientX: number) {
    if (start.current === null) return;
    const dx = clientX - start.current;
    start.current = null;
    if (dragged.current && Math.abs(dx) > SWIPE_THRESHOLD) onSwipe(dx < 0 ? 1 : -1);
    else settle();
  }

  return (
    <motion.div
      variants={cardVariants}
      initial="enter"
      animate={isTop ? "top" : "behind"}
      exit={isTop ? "exit" : "fadeOut"}
      style={{ x, rotate }}
      inert={!isTop}
      aria-hidden={!isTop}
      className={`relative col-start-1 row-start-1 touch-pan-y select-none rounded-[1.6rem] bg-white p-2 shadow-[0_22px_48px_-18px_#123e8159] sm:p-3 ${
        isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
      }`}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        dragged.current = false;
        if (isTop && canSwipe && event.button === 0) start.current = event.clientX;
      }}
      onPointerMove={(event) => {
        if (start.current === null) return;
        const dx = event.clientX - start.current;
        if (!dragged.current && Math.abs(dx) > 6) {
          dragged.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (!dragged.current) return;
        x.set(dx);
        onPeek(dx > 0 ? -1 : 1);
      }}
      onPointerUp={(event) => release(event.clientX)}
      onPointerCancel={() => {
        start.current = null;
        settle();
      }}
      onClickCapture={(event) => {
        // A drag ends with a click; don't let it open the course.
        if (dragged.current) event.preventDefault();
      }}
    >
      {/* The thumbnail opens the course too; the title link below is the one
          keyboard and screen-reader users reach. */}
      <Link
        href={`/courses/${course.slug}`}
        prefetch={false}
        draggable={false}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-video overflow-hidden rounded-[1.15rem] bg-heroBg"
      >
        <Image
          src={imageSrc(course)}
          alt=""
          fill
          draggable={false}
          loading="eager"
          sizes={IMAGE_SIZES}
          className="pointer-events-none object-contain"
        />
      </Link>
      <div className="flex items-center gap-3 px-2 pt-4 pb-2 sm:px-4 sm:pt-5 sm:pb-3">
        <Link
          href={`/courses/${course.slug}`}
          prefetch={false}
          draggable={false}
          className="group min-w-0 flex-1 rounded-lg focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <h2 className="line-clamp-2 min-h-[2.6em] text-lg leading-[1.3] font-bold break-words transition-colors group-hover:text-accent sm:text-2xl">
            {course.title}
          </h2>
          <p className="mt-1 text-lg font-bold text-accent">
            {course.price ? `৳${course.price.toLocaleString("en-US")}` : "ফ্রি"}
          </p>
        </Link>
        {/* Room for the prev/next control, which the deck pins on top of this
            spot so it stays put while cards swap underneath. */}
        {canSwipe && <div aria-hidden className="w-[98px] shrink-0 sm:w-[106px]" />}
      </div>
    </motion.div>
  );
}

// Keep a press on a button from starting a card drag.
const stopDrag = (event: React.PointerEvent) => event.stopPropagation();

/**
 * Prev / next pair in a soft pill tray. Next is the primary action: a blue
 * gradient button whose amber ring fills up while the slideshow counts down,
 * and pauses with it. When the ring completes, the deck moves on.
 */
function NavControls({
  ringKey,
  playing,
  onPrev,
  onNext,
}: {
  /** Changes with the course, so the countdown starts over for each one. */
  ringKey: string;
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#eef5ff] p-1.5 ring-1 ring-[#0863df]/10">
      <button
        type="button"
        aria-label="Previous course"
        onPointerDown={stopDrag}
        onClick={onPrev}
        className="group/prev grid size-10 cursor-pointer place-items-center rounded-full bg-white text-[#0863df] shadow-[0_2px_6px_-1px_#0f2a5a26] ring-1 ring-[#0863df]/15 transition duration-200 hover:bg-navy hover:text-white hover:ring-navy focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-90 sm:size-11"
      >
        <ArrowLeft strokeWidth={2.5} className="size-[18px] transition-transform duration-200 group-hover/prev:-translate-x-0.5 sm:size-5" />
      </button>
      <button
        type="button"
        aria-label="Next course"
        onPointerDown={stopDrag}
        onClick={onNext}
        className="group/next relative grid size-10 cursor-pointer place-items-center rounded-full bg-linear-to-br from-[#3b9bff] to-[#0849c9] text-white shadow-[0_8px_18px_-6px_#0863dfb3] transition duration-200 hover:shadow-[0_10px_22px_-6px_#0863dfe6] hover:brightness-110 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent active:scale-90 sm:size-11"
      >
        {/* Autoplay runs off this ring: when it completes, the deck moves on,
            so the ring and the slide change always agree (also after a pause). */}
        <svg aria-hidden viewBox="0 0 52 52" className="pointer-events-none absolute -inset-1 size-[calc(100%+0.5rem)] -rotate-90">
            <circle cx="26" cy="26" r="24.5" fill="none" stroke="#0863df" strokeOpacity="0.12" strokeWidth="2.5" />
            <circle
              key={ringKey}
              cx="26"
              cy="26"
              r="24.5"
              fill="none"
              stroke="#ffb020"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={100}
              className="hero-countdown-ring"
              style={
                {
                  "--hero-countdown-ms": `${AUTOPLAY_MS}ms`,
                  animationPlayState: playing ? "running" : "paused",
                } as React.CSSProperties
              }
              onAnimationEnd={onNext}
            />
        </svg>
        <ArrowRight strokeWidth={2.5} className="relative size-[18px] transition-transform duration-200 group-hover/next:translate-x-0.5 sm:size-5" />
      </button>
    </div>
  );
}

export default function HeroRightSection({ courses }: { courses: HeroCourse[] }) {
  const reducedMotion = useReducedMotion() ?? false;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [{ position, direction }, setSlide] = useState<{ position: number; direction: Direction }>({
    position: 0,
    direction: 1,
  });
  // Which neighbour waits behind the top card: the next one, or the previous
  // one while the user drags to the right.
  const [peek, setPeek] = useState<Direction>(1);
  const count = courses.length;
  const at = (offset: number) => courses[(((position + offset) % count) + count) % count];
  const index = ((position % count) + count) % count;
  const course = at(0);
  const behind = count > 1 ? at(peek) : null;
  const playing = count > 1 && !reducedMotion && !hovered && !focused;

  const go = (dir: Direction) => {
    setPeek(1);
    setSlide((s) => ({ position: s.position + dir, direction: dir }));
  };


  // Behind card first, top card last, so the top card paints above it.
  const deck = behind && behind.slug !== course.slug ? [behind, course] : [course];

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Courses"
        aria-roledescription="carousel"
        className="relative"
        onPointerEnter={(event) => setHovered(event.pointerType === "mouse")}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
        onKeyDown={(event) => {
          if (count < 2) return;
          if (event.key === "ArrowLeft") go(-1);
          if (event.key === "ArrowRight") go(1);
        }}
      >
        <p className="sr-only" aria-live={playing ? "off" : "polite"}>
          Course {index + 1} of {count}: {course.title}. Swipe the card or use the arrow keys to browse.
        </p>
        <div className="relative isolate grid">
          <div aria-hidden className="absolute inset-1 -z-10 -rotate-5 rounded-[1.75rem] bg-[#8ecaff]" />
          <div aria-hidden className="absolute inset-1 -z-10 rotate-4 rounded-[1.75rem] bg-[#1767df]" />
          <AnimatePresence initial={false} custom={direction}>
            {deck.map((c) => (
              <CourseCard
                key={c.slug}
                course={c}
                isTop={c.slug === course.slug}
                canSwipe={count > 1}
                onPeek={setPeek}
                onSwipe={go}
              />
            ))}
          </AnimatePresence>
          {count > 1 && (
            // Pinned over the top card's footer (its title/price row), so the
            // buttons never move while cards fly out and rise in.
            <div className="absolute right-4 bottom-[29px] z-10 sm:right-7 sm:bottom-[43px]">
              <NavControls
                ringKey={course.slug}
                playing={playing}
                onPrev={() => go(-1)}
                onNext={() => go(1)}
              />
            </div>
          )}
        </div>
        {/* Warm the cache with the two courses after the next one, so the card
            that slides in behind is never blank. */}
        {count > 2 && (
          <div aria-hidden className="pointer-events-none invisible absolute size-px overflow-hidden">
            {[at(2), at(-1)].map((c, i) => (
              <div key={`${c.slug}-${i}`} className="relative size-px">
                <Image src={imageSrc(c)} alt="" fill loading="eager" sizes={IMAGE_SIZES} />
              </div>
            ))}
          </div>
        )}
      </section>
    </MotionConfig>
  );
}
