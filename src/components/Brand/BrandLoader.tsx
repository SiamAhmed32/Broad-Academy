import Image from "next/image";

import { cn } from "@/lib/utils";
import logo from "../../../public/logo.png";

type BrandLoaderProps = {
  /** Spoken to screen readers and shown under the logo. */
  label?: string;
  /** screen: whole viewport. page: under a navbar. panel: inside an admin or dashboard shell. */
  variant?: "screen" | "page" | "panel";
  className?: string;
};

const sizes = {
  screen: "min-h-screen",
  page: "min-h-[70vh]",
  panel: "min-h-[55vh]",
} as const;

/**
 * The one loading screen used across the site. Pure CSS (see `.ba-loader` in
 * globals.css), so it renders instantly from the server with no JavaScript.
 */
export default function BrandLoader({
  label = "Loading",
  variant = "page",
  className,
}: BrandLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "ba-loader flex w-full flex-col items-center justify-center gap-6 px-6",
        sizes[variant],
        variant === "screen" && "bg-[#f7f9fc]",
        className,
      )}
    >
      <span className="sr-only">{label}</span>

      <div aria-hidden="true" className="relative flex h-32 w-32 items-center justify-center">
        <span className="ba-loader-glow absolute inset-3 rounded-full bg-btnBg/25 blur-2xl" />
        <span className="absolute inset-0 rounded-full border border-navy/8" />
        <span className="ba-loader-ring absolute inset-0 rounded-full" />
        <span className="ba-loader-logo relative block h-[4.25rem] w-[4.25rem]">
          <Image src={logo} alt="" fill sizes="68px" className="object-contain" priority />
        </span>
      </div>

      <div aria-hidden="true" className="flex flex-col items-center gap-3">
        <span className="text-lg font-bold tracking-[-0.02em] text-navy">Broad Academy</span>
        <span className="relative block h-1 w-40 overflow-hidden rounded-full bg-navy/10">
          <span className="ba-loader-bar absolute inset-y-0 left-0 w-2/5 rounded-full bg-btnBg" />
        </span>
        <span className="text-xs font-medium tracking-wide text-navy/45">{label}</span>
      </div>
    </div>
  );
}
