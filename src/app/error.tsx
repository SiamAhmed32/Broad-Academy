"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";

import logo from "../../public/logo.png";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
      <div className="w-full max-w-md rounded-3xl border border-navy/10 bg-white p-8 text-center shadow-xl shadow-navy/5">
        <span className="relative mx-auto block h-16 w-16">
          <Image src={logo} alt="" fill sizes="64px" className="object-contain" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-[-0.02em] text-navy">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-6 text-navy/55">
          This page could not be loaded. Please try again. If it keeps happening, go back to the
          home page.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-btnBg px-6 text-sm font-bold text-white shadow-md shadow-btnBg/25 transition hover:bg-[#0068d8] active:scale-[0.99]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-navy/10 px-6 text-sm font-bold text-navy transition hover:border-btnBg"
          >
            Go to home
          </Link>
        </div>
      </div>
    </main>
  );
}
