import Image from "next/image";
import Link from "next/link";
import logo from "../../../public/logo.png";

import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  compact?: boolean;
  href?: string;
  inverse?: boolean;
  wordmarkClassName?: string;
};

export default function BrandLogo({
  className,
  compact = false,
  href = "/",
  inverse = false,
  wordmarkClassName,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      aria-label="Broad Academy home"
      className={cn("inline-flex items-center", className)}
    >
      <span className="relative h-14 w-14 shrink-0 overflow-hidden">
        <Image
          src={logo}
          alt=""
          fill
          sizes="56px"
          className="object-contain"
          priority
        />
      </span>
      {!compact && (
        // Both words are sized to the same width so they stack as one
        // block, about as tall as the visible mark (the PNG has padding).
        <span
          className={cn(
            "-ml-px flex flex-col justify-center font-bold leading-[0.9] tracking-[-0.02em]",
            wordmarkClassName,
          )}
        >
          <span
            className={cn(
              "text-[24px]",
              inverse ? "text-white" : "text-navy",
            )}
          >
            Broad
          </span>
          <span
            className={cn(
              "text-[14.9px]",
              inverse ? "text-white" : "text-navy",
            )}
          >
            Academy
          </span>
        </span>
      )}
    </Link>
  );
}
