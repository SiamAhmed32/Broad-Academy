import Image from "next/image";

const steps = [
  "ফরমে শিক্ষার্থীর তথ্য ও যে বিষয়ে সহায়তা প্রয়োজন তা জানান।",
  "আমাদের টিম আপনার সঙ্গে যোগাযোগ করে সময়সূচি ও সম্মানী জানাবে।",
  "সেশন নিশ্চিত হলে শিক্ষার্থীর জন্য উপযুক্ত স্টাডি প্ল্যান নিয়ে পরামর্শ নিন।",
];

export default function CounsellingGuide({
  videoId,
  description,
}: {
  videoId: string | null;
  description: string | null;
}) {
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
      <div className="mt-6">
        <h3 className="text-lg font-semibold text-navy">সেশন থেকে কী পাবেন</h3>
        <p className="mt-2 leading-relaxed text-navy/75">
          শিক্ষার্থীর লক্ষ্য ও প্রয়োজন অনুযায়ী পড়ার রুটিন, সিলেবাস শেষ করার পরিকল্পনা এবং পরীক্ষার প্রস্তুতি নিয়ে পরামর্শ পাবেন।
        </p>
      </div>
      <div className="mt-6 border-t border-navy/10 pt-5">
        <h3 className="text-lg font-semibold text-navy">কীভাবে সেশন বুক করবেন</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-6 leading-relaxed text-navy/75 marker:font-semibold marker:text-btnBg">
          {steps.map((step) => <li key={step} className="pl-1">{step}</li>)}
        </ol>
      </div>
    </section>
  );
}

