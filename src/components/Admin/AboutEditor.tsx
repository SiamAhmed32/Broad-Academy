"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminButton, AdminCard, AdminField, AdminImageUpload, AdminInput, AdminPageHeader, AdminSelect, AdminTextarea, useAdminToast } from "@/components/Admin";
import { profilePlatforms, type AboutSections } from "@/lib/about/content";
import { adminFetch } from "@/lib/admin/client";

function move<T>(items: T[], index: number, offset: number) {
  const next = [...items];
  const target = index + offset;
  if (target < 0 || target >= next.length) return items;
  [next[target], next[index]] = [next[index], next[target]];
  return next;
}

export default function AboutEditor({ initialSections }: { initialSections: AboutSections }) {
  const [sections, setSections] = useState(initialSections);
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const { showToast } = useAdminToast();
  const busy = saving || uploads > 0;

  function updateSection(index: number, patch: Partial<AboutSections[number]>) {
    setSections((current) => current.map((section, i) => i === index ? { ...section, ...patch } : section));
  }

  function updateCard(sectionIndex: number, cardIndex: number, patch: Partial<AboutSections[number]["cards"][number]>) {
    setSections((current) => current.map((section, i) => i === sectionIndex
      ? { ...section, cards: section.cards.map((card, j) => j === cardIndex ? { ...card, ...patch } : card) }
      : section));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaving(true);
    const result = await adminFetch("/api/admin/about", { method: "PUT", body: JSON.stringify(sections) });
    setSaving(false);
    const message = result.success ? "About Us updated." : result.message ?? "Could not save About Us.";
    showToast(message, !result.success);
  }

  return (
    <div>
      <AdminPageHeader title="About Us" description="Manage the sections and profile cards shown on the public page." actions={
        <Link href="/about" target="_blank" className="font-semibold text-accent">View About Us</Link>
      } />
      <form onSubmit={save} className="space-y-5">
        {sections.map((section, index) => (
          <AdminCard key={index} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-navy">{section.title || "Untitled section"}</h2>
              <div className="flex flex-wrap gap-2">
                <AdminButton type="button" variant="ghost" disabled={busy || index === 0} onClick={() => setSections(move(sections, index, -1))}>Move up</AdminButton>
                <AdminButton type="button" variant="ghost" disabled={busy || index === sections.length - 1} onClick={() => setSections(move(sections, index, 1))}>Move down</AdminButton>
                <AdminButton type="button" variant="ghost" disabled={busy} onClick={() => setSections(sections.filter((_, i) => i !== index))}>Remove section</AdminButton>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Section heading">
                <AdminInput value={section.title} maxLength={120} onChange={(e) => updateSection(index, { title: e.target.value })} />
              </AdminField>
              <AdminField label="Card layout">
                <AdminSelect value={section.layout} onChange={(e) => updateSection(index, { layout: e.target.value === "featured" ? "featured" : "grid" })}>
                  <option value="featured">Larger founder cards</option>
                  <option value="grid">Compact team cards</option>
                </AdminSelect>
              </AdminField>
            </div>
            <AdminField label="Section description">
              <AdminTextarea value={section.description} maxLength={1000} onChange={(e) => updateSection(index, { description: e.target.value })} />
            </AdminField>
            {section.cards.map((card, cardIndex) => (
              <fieldset key={cardIndex} className="space-y-4 rounded-xl border border-slate-200 p-4">
                <legend className="px-2 font-medium text-navy">{card.name || "New profile"}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <AdminImageUpload label="Portrait" value={card.photo} purpose="instructor-avatar" aspect="square" disabled={busy}
                    onChange={(photo) => updateCard(index, cardIndex, { photo })}
                    onUploadingChange={(uploading) => setUploads((count) => count + (uploading ? 1 : -1))}
                  />
                  <div className="space-y-3">
                    <AdminField label="Name"><AdminInput required value={card.name} maxLength={120} onChange={(e) => updateCard(index, cardIndex, { name: e.target.value })} /></AdminField>
                    <AdminField label="Role"><AdminInput value={card.role} maxLength={160} onChange={(e) => updateCard(index, cardIndex, { role: e.target.value })} /></AdminField>
                    <AdminField label="Credentials or description"><AdminTextarea value={card.description} maxLength={1500} onChange={(e) => updateCard(index, cardIndex, { description: e.target.value })} /></AdminField>
                  </div>
                </div>
                <div className="space-y-3">
                  <h3 className="font-medium text-navy">Social and contact links</h3>
                  {(card.links ?? []).map((link, linkIndex) => (
                    <div key={linkIndex} className="grid items-end gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
                      <AdminField label="Platform">
                        <AdminSelect value={link.platform} onChange={(event) => {
                          const platform = profilePlatforms.find((value) => value === event.target.value);
                          if (platform) updateCard(index, cardIndex, { links: card.links?.map((item, i) => i === linkIndex ? { ...item, platform } : item) });
                        }}>
                          {profilePlatforms.map((platform) => <option key={platform}>{platform}</option>)}
                        </AdminSelect>
                      </AdminField>
                      <AdminField label="Link">
                        <AdminInput
                          required
                          type="url"
                          maxLength={500}
                          placeholder={link.platform === "Email" ? "mailto:name@example.com" : "https://…"}
                          value={link.href}
                          onChange={(event) => updateCard(index, cardIndex, {
                            links: card.links?.map((item, i) => i === linkIndex ? { ...item, href: event.target.value } : item),
                          })}
                        />
                      </AdminField>
                      <AdminButton type="button" variant="ghost" disabled={busy} onClick={() => updateCard(index, cardIndex, {
                        links: card.links?.filter((_, i) => i !== linkIndex),
                      })}>Remove link</AdminButton>
                    </div>
                  ))}
                  <AdminButton type="button" variant="ghost" disabled={busy || (card.links?.length ?? 0) >= profilePlatforms.length}
                    onClick={() => updateCard(index, cardIndex, { links: [...(card.links ?? []), { platform: "Facebook", href: "" }] })}
                  >Add link</AdminButton>
                </div>
                <div className="flex flex-wrap gap-2">
                  <AdminButton type="button" variant="ghost" disabled={busy || cardIndex === 0} onClick={() => updateSection(index, { cards: move(section.cards, cardIndex, -1) })}>Move up</AdminButton>
                  <AdminButton type="button" variant="ghost" disabled={busy || cardIndex === section.cards.length - 1} onClick={() => updateSection(index, { cards: move(section.cards, cardIndex, 1) })}>Move down</AdminButton>
                  <AdminButton type="button" variant="ghost" disabled={busy} onClick={() => updateSection(index, { cards: section.cards.filter((_, i) => i !== cardIndex) })}>Remove profile</AdminButton>
                </div>
              </fieldset>
            ))}
            <AdminButton type="button" variant="ghost" disabled={busy || section.cards.length >= 40}
              onClick={() => updateSection(index, { cards: [...section.cards, { name: "", role: "", description: "", photo: "" }] })}
            >Add profile</AdminButton>
          </AdminCard>
        ))}
        <div className="flex flex-wrap justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <AdminButton type="button" variant="ghost" disabled={busy || sections.length >= 12}
            onClick={() => setSections([...sections, { title: "", description: "", layout: "grid", cards: [] }])}
          >Add section</AdminButton>
          <AdminButton type="submit" disabled={busy} isLoading={saving}>Save About Us</AdminButton>
        </div>
      </form>
    </div>
  );
}
