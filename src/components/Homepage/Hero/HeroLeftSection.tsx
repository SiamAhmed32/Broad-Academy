import PrimaryButton from "@/components/reusables/PrimaryButton";
import { BookOpen, Users } from "lucide-react";
import Link from "next/link";

export default function HeroLeftSection() {
  return (
    <div className="mx-auto text-center lg:mx-0 lg:text-left">
      <h1 className="text-[clamp(2.1rem,11vw,4.75rem)] leading-[1.09] font-extrabold tracking-[-0.06em] lg:text-[clamp(3.5rem,5.35vw,4.5rem)]">
        Broad Academy
        <span className="block text-[#0863df]">
          Beyond{" "}
          <span className="relative inline-block">
            Infinity
            <span aria-hidden className="absolute -bottom-[0.15em] left-0 h-[0.19em] w-full -rotate-3 rounded-[50%] border-t-[0.085em] border-[#ffbe38]" />
          </span>
        </span>
      </h1>
      <p lang="bn" className="font-bangla mx-auto mt-6 max-w-md text-base leading-relaxed font-medium text-body sm:text-xl lg:mx-0 lg:mt-8">
        ?????? ???? ????? ???? ??, ???? ???? ?????<br />
        ?? ?? ???? ???? ???, ???????? ???? ???? ??? ????? ???? ????? ?????? ???? ???? ??? ???? ??????
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
        <PrimaryButton
          href="/instructors"
          className="gap-2 bg-btnBg px-6 py-3.5 text-sm font-semibold text-soft shadow-lg shadow-btnBg/20 transition hover:bg-btnBg/90 hover:text-soft"
        >
          <Users className="h-4 w-4" />
          Meet Our Team
        </PrimaryButton>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 rounded-lg border border-navy/15 bg-white px-6 py-3.5 text-sm font-semibold text-btnBg transition hover:bg-navy/10 hover:text-btnBg"
        >
          <BookOpen className="h-4 w-4" />
          Explore Courses
        </Link>
      </div>
    </div>
  );
}
