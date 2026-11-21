"use client";

import { Loader2, Mail, Send } from "lucide-react";
import Image from "next/image";
import { FormEvent, useState } from "react";

import { apiFetch } from "@/lib/api/client";
import { Container } from "@/components/reusables";
import { notify } from "@/lib/toast";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NewsletterPage = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setInvalid(true);
      notify.error("সঠিক ইমেইল ঠিকানা লিখুন।");
      return;
    }
    setInvalid(false);
    setLoading(true);

    const form = event.currentTarget;
    const honeypot = (form.elements.namedItem("website") as HTMLInputElement)
      ?.value;

    const result = await apiFetch("/api/newsletter/subscribe", {
      method: "POST",
      body: JSON.stringify({
        email,
        source: "homepage",
        website: honeypot,
      }),
    });

    setLoading(false);

    if (!result.success) {
      // One message only: the field error if there is one, else the general one.
      setInvalid(Boolean(result.fields?.email?.length));
      notify.error(
        result.fields?.email?.[0] ??
          result.message ??
          "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
      );
      return;
    }

    notify.success(result.message ?? "ধন্যবাদ! আপনি সফলভাবে সাবস্ক্রাইব করেছেন।");
    setEmail("");
  };

  return (
    <section className="bg-[#FDFDFD] py-14 sm:py-16 lg:py-20">
      <Container>
        <div className="relative overflow-hidden rounded-[2rem] border border-[#E2E8F0]/70 bg-white shadow-[0_10px_40px_-20px_rgba(2,88,250,0.15)]">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-10 -top-16 h-64 w-64 rounded-full bg-[#F2F6FE]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-[#F2F6FE]"
          />

          <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-8 lg:p-14">
            <div>
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F2F6FE] text-[#0258FA]">
                <Mail className="h-7 w-7" fill="currentColor" />
              </span>

              <h2 className="mt-6 text-3xl font-extrabold leading-tight tracking-[-0.02em] text-[#00132A] sm:text-4xl">
                সর্বশেষ আপডেট পান
              </h2>

              <p className="mt-4 text-lg font-bold leading-8 text-[#00132A]">
                নতুন কোর্স, শিক্ষামূলক রিসোর্স ও গুরুত্বপূর্ণ ঘোষণার সঙ্গে
                সবসময় যুক্ত থাকুন।
              </p>

              <p className="mt-4 max-w-md text-sm leading-7 text-[#42506B] sm:text-base">
                আমাদের নিউজলেটারে যুক্ত হয়ে পরীক্ষার প্রস্তুতি, শেখার কৌশল,
                নতুন কোর্সের আপডেট এবং অভিভাবকদের জন্য প্রয়োজনীয় তথ্য সবার
                আগে পান। সম্পূর্ণ স্প্যাম-মুক্ত, যেকোনো সময় আনসাবস্ক্রাইব করার
                সুবিধা রয়েছে।
              </p>

              <div className="mt-6">
                <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                  <label className="sr-only" htmlFor="homepage-newsletter-email">
                    ইমেইল ঠিকানা
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <div className="relative flex-1">
                      <Mail className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
                      <input
                        id="homepage-newsletter-email"
                        type="email"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          setInvalid(false);
                        }}
                        aria-invalid={invalid}
                        required
                        autoComplete="email"
                        placeholder="আপনার ইমেইল"
                        className="h-14 w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-11 pr-4 text-sm font-medium text-[#00132A] shadow-xs outline-none transition-all placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:border-[#0258FA] focus:bg-white focus:ring-4 focus:ring-[#0258FA]/15 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-400/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0258FA] px-7 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#0047D4] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          সাবস্ক্রাইব করুন
                        </>
                      )}
                    </button>
                  </div>

                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden
                  />
                </form>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[520px]">
              <Image
                src="/newsletter/newsletter-illustration.png"
                alt="নিউজলেটার সাবস্ক্রিপশন ইলাস্ট্রেশন"
                width={1350}
                height={1165}
                className="h-auto w-full object-contain"
                sizes="(max-width: 1024px) 100vw, 520px"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default NewsletterPage;
