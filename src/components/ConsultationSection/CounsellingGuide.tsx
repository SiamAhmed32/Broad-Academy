import Image from "next/image";
import { counsellingGuideDefaults } from "@/lib/counselling/guide-content";

export default function CounsellingGuide({
  videoId,
  description,
  sections,
}: {
  videoId: string | null;
  description: string | null;
  sections?: Partial<Record<keyof typeof counsellingGuideDefaults, string | null>>;
}) {
  const benefitsTitle = sections?.counsellingBenefitsTitle ?? counsellingGuideDefaults.counsellingBenefitsTitle;
  const benefitsText = sections?.counsellingBenefitsText ?? counsellingGuideDefaults.counsellingBenefitsText;
  const stepsTitle = sections?.counsellingStepsTitle ?? counsellingGuideDefaults.counsellingStepsTitle;
  const steps = (sections?.counsellingStepsText ?? counsellingGuideDefaults.counsellingStepsText).split(/\r?\n/).map((step) => step.trim()).filter(Boolean);
  return (
    <section lang="bn" className="font-bangla min-w-0 rounded-3xl border border-navy/10 bg-white p-5 sm:p-8">
      <h2 className="text-2xl font-bold leading-snug text-navy">
        স্টাডি প্ল্যান ও কাউন্সেলিং সম্পর্কে জানুন
      </h2>
      {videoId ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}`}
          title="স্টাডি প্ল্যান ও কাউন্সেলিং ভিডিও"
          className="mt-5 aspect-video w-full rounded-2xl bg-navy"
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <div className="mt-5 rounded-2xl bg-gradient-to-br from-blue-50 to-slate-100 px-4 sm:px-8">
          <Image
            src="/consultation/counselling-illustration.png"
            width={612}
            height={408}
            sizes="(min-width: 1024px) 520px, 90vw"
            alt=""
            className="mx-auto h-auto w-full max-w-[480px]"
          />
        </div>
      )}
      {description && (
        <p className="mt-5 whitespace-pre-wrap break-words leading-relaxed text-navy/80">
          {description.split(/(https?:\/\/[^\s<>"']+)/gi).map((part, index) =>
            /^https?:\/\//i.test(part) ? (
              <a
                key={index}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-medium text-btnBg underline"
              >
                {part}
              </a>
            ) : part,
          )}
        </p>
      )}
      {(benefitsTitle || benefitsText) && <div className="mt-6">
        {benefitsTitle && <h3 className="text-lg font-semibold text-navy">{benefitsTitle}</h3>}
        {benefitsText && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-navy/75">{benefitsText}</p>}
      </div>}
      {(stepsTitle || steps.length > 0) && <div className="mt-6 border-t border-navy/10 pt-5">
        {stepsTitle && <h3 className="text-lg font-semibold text-navy">{stepsTitle}</h3>}
        <ol className="mt-3 list-decimal space-y-2 pl-6 leading-relaxed text-navy/75 marker:font-semibold marker:text-btnBg">
          {steps.map((step, index) => <li key={index} className="pl-1">{step}</li>)}
        </ol>
      </div>}
    </section>
  );
}

