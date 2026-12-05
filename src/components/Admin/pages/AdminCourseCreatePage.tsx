"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  AdminButton,
  AdminCard,
  AdminField,
  AdminImageUpload,
  AdminInput,
  AdminPageHeader,
  AdminSelect,
  AdminTextarea,
  useAdminToast,
} from "@/components/Admin";
import { CourseIncludesEditor } from "@/components/Admin/content/CourseIncludesEditor";
import { CourseInstructorPicker } from "@/components/Admin/content/CourseInstructorPicker";
import type { CourseLevel } from "@/generated/prisma/client";
import { adminFetch, slugifyInput } from "@/lib/admin/client";
import {
  COURSE_DESCRIPTION_MAX_LENGTH,
  courseLevelLabels,
} from "@/lib/courses/constants";

type CourseCreateForm = {
  title: string;
  shortDescription: string;
  description: string;
  detailsHeading: string;
  aboutHeading: string;
  includesHeading: string;
  includes: string[];
  enrollmentGuideYoutubeUrl: string;
  category: string;
  level: CourseLevel;
  subject: string;
  instructorName: string;
  thumbnailUrl: string;
  price: number;
  originalPrice: number | null;
  durationMinutes: number;
  status: "DRAFT" | "PUBLISHED";
};

const emptyForm: CourseCreateForm = {
  title: "",
  shortDescription: "",
  description: "",
  detailsHeading: "কোর্স ডিটেইলস",
  aboutHeading: "কোর্স সম্পর্কে:",
  includesHeading: "এই কোর্সে যা থাকছে",
  includes: [],
  enrollmentGuideYoutubeUrl: "",
  category: "Mathematics",
  level: "CLASS_6",
  subject: "",
  instructorName: "",
  thumbnailUrl: "",
  price: 0,
  originalPrice: null,
  durationMinutes: 60,
  status: "DRAFT",
};

export default function AdminCourseCreatePage() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { showToast } = useAdminToast();
  const [form, setForm] = useState<CourseCreateForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.instructorName.trim()) {
      setFormError("Select at least one teacher.");
      setFieldErrors({ instructorName: ["Select at least one teacher."] });
      return;
    }
    if (!form.thumbnailUrl) {
      setFormError("Upload a course thumbnail before saving.");
      setFieldErrors({ thumbnailUrl: ["Upload a course thumbnail before saving."] });
      return;
    }

    setSaving(true);
    setFormError("");
    setFieldErrors({});

    const titleSlug = slugifyInput(form.title);
    const res = await adminFetch("/api/admin/courses", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        description: form.description.trim() || null,
        includes: form.includes.map((line) => line.trim()).filter(Boolean),
        enrollmentGuideYoutubeUrl: form.enrollmentGuideYoutubeUrl.trim() || null,
        ...(titleSlug.length >= 2 ? { slug: titleSlug } : {}),
        lessonCount: 0,
        featured: false,
      }),
    });

    setSaving(false);
    if (res.success) {
      router.push("/admin/courses");
      router.refresh();
      return;
    }

    const message = res.message ?? "Could not create course.";
    if (res.fields) {
      setFieldErrors(res.fields);
    }
    showToast(message, true);
  }

  return (
    <div>
      <AdminPageHeader
        title="New course"
        description="Write the course page before uploading lessons. Save as a draft until it is ready to publish."
        actions={
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to courses
          </Link>
        }
      />

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <AdminCard>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <div className="border-b border-slate-100 pb-3 sm:col-span-2">
              <h2 className="font-semibold text-navy">1. Course basics</h2>
              <p className="mt-1 text-sm text-slate-500">
                Help students find and recognise this course.
              </p>
            </div>
            <AdminField
              label="Course title"
              hint="The name students will see"
              error={fieldErrors.title?.[0]}
            >
              <AdminInput
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </AdminField>
            <AdminField label="Subject" error={fieldErrors.subject?.[0]}>
              <AdminInput
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </AdminField>
            <AdminField label="Category" error={fieldErrors.category?.[0]}>
              <AdminInput
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </AdminField>
            <AdminField label="Class level" error={fieldErrors.level?.[0]}>
              <AdminSelect
                value={form.level}
                onChange={(e) =>
                  setForm({ ...form, level: e.target.value as CourseLevel })
                }
              >
                {Object.entries(courseLevelLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <CourseInstructorPicker
              value={form.instructorName}
              onChange={(instructorName) => {
                setForm({ ...form, instructorName });
                setFormError("");
                setFieldErrors((prev) => ({ ...prev, instructorName: [] }));
              }}
              error={fieldErrors.instructorName?.[0]}
            />
            <div className="sm:col-span-2">
              <AdminImageUpload
                label="Course thumbnail"
                value={form.thumbnailUrl}
                onChange={(thumbnailUrl) => {
                  setForm({ ...form, thumbnailUrl });
                  setFormError("");
                  setFieldErrors((prev) => ({ ...prev, thumbnailUrl: [] }));
                }}
                onUploadingChange={setImageUploading}
                purpose="course-thumbnail"
                aspect="video"
                required
                fieldError={fieldErrors.thumbnailUrl?.[0]}
              />
            </div>

            <div className="sm:col-span-2">
              <div className="mb-4 mt-4 border-b border-slate-100 pb-3">
                <h2 className="font-semibold text-navy">2. Course page content</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your own copy for this course, including combo courses. Class
                  and exam totals are not required.
                </p>
              </div>
              <AdminField
                label="Short description"
                hint="Shown below the course title. 10–300 characters."
                error={fieldErrors.shortDescription?.[0]}
              >
                <AdminTextarea
                  required
                  minLength={10}
                  maxLength={300}
                  value={form.shortDescription}
                  onChange={(e) =>
                    setForm({ ...form, shortDescription: e.target.value })
                  }
                />
              </AdminField>
            </div>
            <div className="sm:col-span-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField
                  label="Details section heading"
                  hint="Shown above the full description."
                  error={fieldErrors.detailsHeading?.[0]}
                >
                  <AdminInput
                    value={form.detailsHeading}
                    onChange={(e) =>
                      setForm({ ...form, detailsHeading: e.target.value })
                    }
                  />
                </AdminField>
                <AdminField
                  label="About heading"
                  hint="Shown inside the description card."
                  error={fieldErrors.aboutHeading?.[0]}
                >
                  <AdminInput
                    value={form.aboutHeading}
                    onChange={(e) =>
                      setForm({ ...form, aboutHeading: e.target.value })
                    }
                  />
                </AdminField>
              </div>
            </div>
            <div className="sm:col-span-2">
              <AdminField
                label="Full course description"
                hint="Shown in course details. Line breaks are preserved; you can update this after creating the course."
                error={fieldErrors.description?.[0]}
              >
                <AdminTextarea
                  rows={8}
                  maxLength={COURSE_DESCRIPTION_MAX_LENGTH}
                  value={form.description}
                  placeholder="Explain who the course is for, what students will learn, the schedule and any important instructions."
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </AdminField>
            </div>
            <div className="sm:col-span-2">
              <AdminField
                label="Includes heading"
                hint="Shown above the feature list on this course’s purchase card."
                error={fieldErrors.includesHeading?.[0]}
              >
                <AdminInput
                  value={form.includesHeading}
                  onChange={(e) =>
                    setForm({ ...form, includesHeading: e.target.value })
                  }
                />
              </AdminField>
            </div>
            <div className="sm:col-span-2">
              <CourseIncludesEditor
                value={form.includes}
                onChange={(includes) => setForm({ ...form, includes })}
                error={fieldErrors.includes?.[0]}
              />
            </div>
            <div className="sm:col-span-2">
              <AdminField
                label="Enrollment guide YouTube link (optional)"
                hint="Paste the video explaining how to buy this course. It appears in the purchase card on this course page."
                error={fieldErrors.enrollmentGuideYoutubeUrl?.[0]}
              >
                <AdminInput
                  type="url"
                  inputMode="url"
                  value={form.enrollmentGuideYoutubeUrl}
                  placeholder="https://www.youtube.com/watch?v=..."
                  onChange={(e) =>
                    setForm({
                      ...form,
                      enrollmentGuideYoutubeUrl: e.target.value,
                    })
                  }
                />
              </AdminField>
            </div>

            <div className="mt-4 border-b border-slate-100 pb-3 sm:col-span-2">
              <h2 className="font-semibold text-navy">3. Pricing & publishing</h2>
              <p className="mt-1 text-sm text-slate-500">
                Published courses are visible to students. Use Draft while
                preparing the page.
              </p>
            </div>
            <AdminField
              label="Price (BDT)"
              hint="Set to 0 for a free course; a price above 0 makes it paid."
              error={fieldErrors.price?.[0]}
            >
              <AdminInput
                type="number"
                min={0}
                required
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: Number(e.target.value) })
                }
              />
            </AdminField>
            <AdminField
              label="Original price (optional)"
              hint="A higher original price displays the discount."
              error={fieldErrors.originalPrice?.[0]}
            >
              <AdminInput
                type="number"
                min={0}
                value={form.originalPrice ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    originalPrice:
                      e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </AdminField>
            <AdminField label="Status" error={fieldErrors.status?.[0]}>
              <AdminSelect
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as CourseCreateForm["status"],
                  })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </AdminSelect>
            </AdminField>

            {formError ? (
              <p className="text-sm text-red-600 sm:col-span-2">{formError}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-2 sm:col-span-2">
              <AdminButton
                type="submit"
                isLoading={saving}
                disabled={imageUploading || !form.thumbnailUrl}
              >
                Save course
              </AdminButton>
              <Link
                href="/admin/courses"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-navy transition hover:bg-slate-50"
              >
                Cancel
              </Link>
            </div>
          </form>
        </AdminCard>
      </motion.div>
    </div>
  );
}
