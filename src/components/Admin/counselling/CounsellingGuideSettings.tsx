"use client";

import { useState } from "react";
import { AdminButton, AdminField, AdminInput, AdminTextarea, useAdminToast } from "@/components/Admin";
import { adminFetch } from "@/lib/admin/client";
import { counsellingGuideDefaults } from "@/lib/counselling/guide-content";

const endpoint = "/api/admin/counselling/guide";
type Guide = {
  counsellingYoutubeUrl: string | null;
  counsellingDescription: string | null;
  counsellingBenefitsTitle: string;
  counsellingBenefitsText: string;
  counsellingStepsTitle: string;
  counsellingStepsText: string;
};

export default function CounsellingGuideSettings() {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useAdminToast();

  async function load() {
    setLoading(true);
    setError("");
    const result = await adminFetch<Guide>(endpoint);
    if (result.success && result.data) {
      setGuide({
        counsellingYoutubeUrl: result.data.counsellingYoutubeUrl ?? "",
        counsellingDescription: result.data.counsellingDescription ?? "",
        counsellingBenefitsTitle: result.data.counsellingBenefitsTitle ?? counsellingGuideDefaults.counsellingBenefitsTitle,
        counsellingBenefitsText: result.data.counsellingBenefitsText ?? counsellingGuideDefaults.counsellingBenefitsText,
        counsellingStepsTitle: result.data.counsellingStepsTitle ?? counsellingGuideDefaults.counsellingStepsTitle,
        counsellingStepsText: result.data.counsellingStepsText ?? counsellingGuideDefaults.counsellingStepsText,
      });
    } else {
      setError(result.message ?? "Could not load the counselling guide.");
    }
    setLoading(false);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await adminFetch(endpoint, {
      method: "PATCH",
      body: JSON.stringify(guide),
    });
    setSaving(false);
    showToast(result.success ? "Counselling guide saved." : result.message ?? "Could not save the guide.", !result.success);
  }

  return (
    <details className="mb-5 rounded-2xl border border-slate-200 bg-white p-5">
      <summary
        className="cursor-pointer font-semibold text-navy"
        onClick={() => { if (!guide && !loading && !error) void load(); }}
      >
        Counselling guide settings
      </summary>
      {loading && <p className="mt-4 text-sm">Loading guide settings…</p>}
      {error && (
        <div className="mt-4 space-y-2">
          <p role="alert" className="text-sm text-red-600">{error}</p>
          <AdminButton type="button" onClick={() => void load()}>Retry</AdminButton>
        </div>
      )}
      {guide && (
        <form onSubmit={save} className="mt-4 space-y-4">
          <AdminField label="YouTube video link">
            <AdminInput
              value={guide.counsellingYoutubeUrl ?? ""}
              onChange={(event) => setGuide({ ...guide, counsellingYoutubeUrl: event.target.value })}
              maxLength={500}
            />
          </AdminField>
          <AdminField label="Description below the video" hint="Paste website or PDF links on their own lines to make them clickable.">
            <AdminTextarea
              value={guide.counsellingDescription ?? ""}
              onChange={(event) => setGuide({ ...guide, counsellingDescription: event.target.value })}
              maxLength={10000}
            />
          </AdminField>
          <AdminField label="Session benefits heading">
            <AdminInput value={guide.counsellingBenefitsTitle} onChange={(event) => setGuide({ ...guide, counsellingBenefitsTitle: event.target.value })} maxLength={200} />
          </AdminField>
          <AdminField label="Session benefits text">
            <AdminTextarea value={guide.counsellingBenefitsText} onChange={(event) => setGuide({ ...guide, counsellingBenefitsText: event.target.value })} maxLength={10000} />
          </AdminField>
          <AdminField label="Booking steps heading">
            <AdminInput value={guide.counsellingStepsTitle} onChange={(event) => setGuide({ ...guide, counsellingStepsTitle: event.target.value })} maxLength={200} />
          </AdminField>
          <AdminField label="Booking steps" hint="Enter one step per line.">
            <AdminTextarea value={guide.counsellingStepsText} onChange={(event) => setGuide({ ...guide, counsellingStepsText: event.target.value })} maxLength={10000} />
          </AdminField>
          <AdminButton type="submit" isLoading={saving}>Save counselling guide</AdminButton>
        </form>
      )}
    </details>
  );
}
