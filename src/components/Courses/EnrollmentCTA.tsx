"use client";

import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Copy,
  ImageUp,
  LoaderCircle,
  LockKeyhole,
  X,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { isEnrollmentRequestOpen } from "@/lib/enrollments/status";
import type {
  EnrollmentState,
  InitialEnrollmentProps,
} from "@/lib/enrollments/state";
import { notify } from "@/lib/toast";
import { invalidateEnrolledCoursesCache } from "./CourseCardAction";
import { useRouter } from "next/navigation";

type Fields = Record<string, string[] | undefined>;

const subscribeNoop = () => () => {};

export default function EnrollmentCTA({
  courseId,
  courseSlug,
  courseTitle,
  coursePrice,
  compact = false,
  initialEnrollment,
}: {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  coursePrice: number;
  compact?: boolean;
  initialEnrollment?: InitialEnrollmentProps;
}) {
  const router = useRouter();
  const [prevCourseId, setPrevCourseId] = useState(courseId);
  const [prevInitialEnrollment, setPrevInitialEnrollment] = useState(initialEnrollment);
  const [state, setState] = useState<EnrollmentState | null>(
    initialEnrollment ? initialEnrollment.state : null,
  );
  const [loading, setLoading] = useState(initialEnrollment === undefined);
  const [authenticated, setAuthenticated] = useState(
    initialEnrollment ? initialEnrollment.authenticated : true,
  );

  if (prevCourseId !== courseId || prevInitialEnrollment !== initialEnrollment) {
    setPrevCourseId(courseId);
    setPrevInitialEnrollment(initialEnrollment);
    setState(initialEnrollment ? initialEnrollment.state : null);
    setLoading(initialEnrollment === undefined);
    setAuthenticated(initialEnrollment ? initialEnrollment.authenticated : true);
  }

  const hasAccessRef = useRef(state?.hasAccess);
  const authenticatedRef = useRef(authenticated);
  useEffect(() => {
    hasAccessRef.current = state?.hasAccess;
    authenticatedRef.current = authenticated;
  }, [state?.hasAccess, authenticated]);

  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Fields>({});
  const [fileName, setFileName] = useState("");
  // true on the client, false during SSR: the portal needs document.body.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    let cancelled = false;
    async function loadEnrollmentState() {
      try {
        const response = await fetch(
          `/api/enrollment-requests?courseId=${encodeURIComponent(courseId)}`,
          { cache: "no-store" },
        );
        if (cancelled) return;
        if (response.status === 401) {
          setAuthenticated(false);
          return;
        }
        if (response.ok) {
          const payload = await response.json();
          if (cancelled) return;
          setAuthenticated(true);
          setState(payload.data);
        }
      } catch {
        // Network or JSON parsing failure, ignore and keep existing state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (!initialEnrollment) {
      void loadEnrollmentState();
    }

    const interval = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        authenticatedRef.current &&
        !hasAccessRef.current
      ) {
        void loadEnrollmentState();
      }
    }, 30_000);

    const handleFocus = () => {
      if (authenticatedRef.current && !hasAccessRef.current) {
        void loadEnrollmentState();
      }
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [courseId, initialEnrollment]);

  function openModal() {
    setFields({});
    setFileName("");
    setOpen(true);
  }

  function closeModal() {
    setFields({});
    setFileName("");
    setOpen(false);
  }

  async function enrollFree() {
    setPending(true);
    try {
      const response = await fetch("/api/enrollments/free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        notify.error(payload.message ?? "Could not enroll in this course.");
        return;
      }
      invalidateEnrolledCoursesCache();
      router.push(`/learn/${encodeURIComponent(payload.data.slug)}`);
      router.refresh();
    } catch {
      notify.error("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFields({});
    // React clears event.currentTarget once the handler yields, so keep the
    // element for the reset after the await.
    const formElement = event.currentTarget;

    try {
      const formData = new FormData(formElement);
      formData.set("courseId", courseId);
      const response = await fetch("/api/enrollment-requests", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();
      if (!response.ok) {
        notify.error(payload.message ?? "Could not submit your enrollment request.");
        setFields(payload.fields ?? {});
        return;
      }

      setState((current) =>
        current
          ? {
              ...current,
              request: {
                id: payload.data.id,
                status: payload.data.status,
                submittedAt: payload.data.submittedAt,
                reviewNote: null,
              },
            }
          : current,
      );
      notify.success(payload.message);
      closeModal();
      formElement.reset();
    } catch (error) {
      console.error("Enrollment request submission failed:", error);
      notify.error(
        error instanceof Error && error.message
          ? error.message
          : "Could not reach the server. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return (
      <button disabled className={ctaClass("loading", compact)}>
        <LoaderCircle className="h-4 w-4 animate-spin" />
        Checking access
      </button>
    );
  }

  if (!authenticated) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/courses/${courseSlug}`)}`}
        className={ctaClass("login", compact)}
      >
        <LockKeyhole className="h-4 w-4" />
        Sign in to enroll
      </Link>
    );
  }

  if (state?.hasAccess) {
    return (
      <div className={compact ? "" : "space-y-2"}>
        <Link href={`/learn/${courseSlug}`} className={ctaClass("active", compact)}>
          <CheckCircle2 className="h-4 w-4" />
          Continue course
          <ArrowRight className="h-4 w-4" />
        </Link>
        {!compact ? (
          <p className="text-center text-xs font-medium text-emerald-700">
            Access verified — your course is ready.
          </p>
        ) : null}
      </div>
    );
  }

  if ((state?.course.price ?? coursePrice) === 0) {
    return (
      <button type="button" onClick={enrollFree} disabled={pending} className={ctaClass("default", compact)}>
        {pending ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Opening course</> : <>Start free course <ArrowRight className="h-4 w-4" /></>}
      </button>
    );
  }

  if (state?.request && isEnrollmentRequestOpen(state.request.status)) {
    return (
      <div className={compact ? "" : "space-y-2"}>
        <div
          className={ctaClass(
            state.request.status === "REVIEWING" ? "reviewing" : "pending",
            compact,
          )}
        >
          <Clock3 className="h-4 w-4" />
          {state.request.status === "REVIEWING" ? "Payment under review" : "Request submitted"}
        </div>
        {!compact ? (
          <p className="text-center text-xs font-medium text-amber-800/80">
            Waiting for payment verification. We will email you when access is ready.
          </p>
        ) : null}
      </div>
    );
  }

  const isRejected = state?.request?.status === "REJECTED";

  return (
    <>
      {isRejected ? (
        <div className={compact ? "" : "space-y-2"}>
          <button
            type="button"
            onClick={openModal}
            className={ctaClass("rejected", compact)}
          >
            Resubmit payment proof
            <ArrowRight className="h-4 w-4" />
          </button>
          {!compact ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs leading-5 text-red-700">
              Previous request rejected
              {state.request?.reviewNote ? `: ${state.request.reviewNote}` : "."}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={openModal}
            disabled={!state?.paymentConfigured}
            className={ctaClass("default", compact)}
          >
            Request enrollment <ArrowRight className="h-4 w-4" />
          </button>
          {!compact && !state?.paymentConfigured ? (
            <p className="mt-3 text-center text-xs text-red-600">
              bKash payment number has not been configured.
            </p>
          ) : null}
        </>
      )}

      {open && state && mounted
        ? createPortal(
            <div
              className="fixed inset-0 z-[150] overflow-y-auto bg-navy/70 p-3 backdrop-blur-sm sm:p-4 md:p-6"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeModal();
              }}
            >
              <div className="flex min-h-full items-center justify-center">
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="enrollment-title"
                  className="relative flex max-h-[min(92vh,850px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:rounded-[2rem]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex shrink-0 items-start justify-between gap-4 border-b border-navy/8 bg-white px-5 py-4 sm:px-7 sm:py-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">
                        {isRejected ? "Resubmission" : "Secure manual enrollment"}
                      </p>
                      <h2 id="enrollment-title" className="mt-1 text-lg font-bold text-navy sm:text-xl">
                        {isRejected ? "Resubmit bKash payment proof" : "Submit bKash payment proof"}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-xl p-2 text-navy/50 transition hover:bg-navy/5 hover:text-navy"
                      aria-label="Close enrollment form"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 sm:p-7">
                    {isRejected && state.request?.reviewNote ? (
                      <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-5 text-red-700">
                        <span className="font-bold">Reason for previous rejection:</span>{" "}
                        {state.request.reviewNote}
                      </div>
                    ) : null}
                    <div className="rounded-2xl border border-[#e2136e]/20 bg-[#fff5fa] p-4 sm:p-5">
                      <p className="text-sm font-semibold text-navy">{courseTitle}</p>
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        <PaymentInfo label="Send money to" value={state.bkashNumber ?? "Not configured"} copy />
                        <PaymentInfo
                          label="Exact amount"
                          value={`৳${coursePrice.toLocaleString("en-US")}`}
                        />
                      </div>
                      <p className="mt-3 text-xs leading-5 text-navy/60">
                        Use bKash Send Money, keep the transaction ID, and take a clear screenshot showing the successful payment.
                      </p>
                    </div>

                    <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
                      <EnrollmentField label="Student phone" error={fields.studentPhone?.[0]}>
                        <input
                          name="studentPhone"
                          defaultValue=""
                          autoComplete="off"
                          required
                          inputMode="tel"
                          placeholder="01XXXXXXXXX"
                          className={inputClass}
                        />
                      </EnrollmentField>
                      <EnrollmentField label="Guardian phone" error={fields.guardianPhone?.[0]}>
                        <input
                          name="guardianPhone"
                          required
                          inputMode="tel"
                          placeholder="01XXXXXXXXX"
                          className={inputClass}
                        />
                      </EnrollmentField>
                      <EnrollmentField label="bKash sender number" error={fields.bkashSenderNumber?.[0]}>
                        <input
                          name="bkashSenderNumber"
                          required
                          inputMode="tel"
                          placeholder="Number used for payment"
                          className={inputClass}
                        />
                      </EnrollmentField>
                      <EnrollmentField label="Transaction ID" error={fields.bkashTransactionId?.[0]}>
                        <input
                          name="bkashTransactionId"
                          required
                          autoCapitalize="characters"
                          placeholder="Example: BQ12ABC345"
                          className={`${inputClass} uppercase`}
                        />
                      </EnrollmentField>

                      <EnrollmentField label="Your class" error={fields.classLevel?.[0]}>
                        <select
                          name="classLevel"
                          required
                          defaultValue={state.profileClassLevel ?? ""}
                          className={inputClass}
                        >
                          <option value="" disabled>
                            Select class (1–12)
                          </option>
                          {Array.from({ length: 12 }, (_, index) => index + 1).map((level) => (
                            <option key={level} value={level}>
                              Class {level}
                            </option>
                          ))}
                        </select>
                      </EnrollmentField>

                      <div className="sm:col-span-2">
                        <EnrollmentField label="Payment screenshot" error={fields.paymentProof?.[0]}>
                          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-navy/15 bg-[#f8fafc] px-4 py-4 text-center transition hover:border-btnBg/50 hover:bg-btnBg/3">
                            <ImageUp className="h-6 w-6 text-btnBg" />
                            <span className="mt-1.5 text-sm font-semibold text-navy">
                              {fileName || "Choose payment screenshot"}
                            </span>
                            <span className="mt-0.5 text-xs text-navy/45">JPG, PNG, or WebP · maximum 5 MB</span>
                            <input
                              type="file"
                              name="paymentProof"
                              accept="image/jpeg,image/png,image/webp"
                              required
                              className="sr-only"
                              onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
                            />
                          </label>
                        </EnrollmentField>
                      </div>

                      <div className="sm:col-span-2">
                        <EnrollmentField label="Note for our team (optional)">
                          <textarea
                            name="studentNote"
                            maxLength={500}
                            rows={3}
                            placeholder="Any information that may help us verify your enrollment"
                            className={`${inputClass} h-auto py-3`}
                          />
                        </EnrollmentField>
                      </div>

                      <button
                        type="submit"
                        disabled={pending || state.request?.status === "PENDING"}
                        className="sm:col-span-2 flex h-13 items-center justify-center gap-2 rounded-2xl bg-btnBg px-6 text-sm font-bold text-white shadow-lg shadow-btnBg/20 transition hover:bg-[#0068d8] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
                        {pending
                          ? "Uploading securely..."
                          : isRejected
                            ? "Resubmit payment for verification"
                            : "Submit payment for verification"}
                      </button>
                    </form>

                    <p className="mt-4 text-center text-xs leading-5 text-navy/45">
                      Submission does not unlock the course automatically. A staff member must verify the payment first.
                    </p>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function PaymentInfo({
  label,
  value,
  copy = false,
}: {
  label: string;
  value: string;
  copy?: boolean;
}) {
  return (
    <div className="rounded-xl bg-white p-3 shadow-sm">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy/45">{label}</span>
      <div className="mt-1 flex items-center justify-between gap-2">
        <strong className="text-base text-navy">{value}</strong>
        {copy ? (
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(value).then(
                () => notify.success("bKash number copied."),
                () => notify.error("Could not copy the number. Please copy it manually."),
              )
            }
            className="rounded-lg p-1.5 text-[#e2136e] hover:bg-[#e2136e]/8"
            aria-label="Copy bKash number"
          >
            <Copy className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function EnrollmentField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-navy">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-medium text-red-600">{error}</span> : null}
    </label>
  );
}

function ctaClass(
  variant:
    | "default"
    | "pending"
    | "reviewing"
    | "active"
    | "rejected"
    | "login"
    | "loading",
  compact: boolean,
) {
  return cn(
    "flex items-center justify-center gap-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60",
    compact ? "h-12 rounded-xl px-5" : "mt-5 h-13 w-full rounded-2xl px-5",
    variant === "default" &&
      "bg-btnBg text-white shadow-lg shadow-btnBg/20 hover:bg-[#0068d8]",
    variant === "pending" &&
      "cursor-default bg-amber-500 text-white shadow-lg shadow-amber-500/25",
    variant === "reviewing" &&
      "cursor-default bg-blue-600 text-white shadow-lg shadow-blue-600/25",
    variant === "active" &&
      "bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700",
    variant === "rejected" &&
      "border-2 border-red-500 bg-red-50 text-red-700 hover:bg-red-100",
    (variant === "login" || variant === "loading") &&
      "bg-btnBg text-white shadow-lg shadow-btnBg/20 hover:bg-[#0068d8]",
  );
}

const inputClass =
  "h-12 w-full rounded-xl border border-navy/12 bg-[#f8fafc] px-4 text-sm text-navy outline-none transition placeholder:text-navy/35 focus:border-btnBg focus:ring-4 focus:ring-btnBg/10";
