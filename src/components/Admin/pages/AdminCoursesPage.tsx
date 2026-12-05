"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BookOpen,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";

import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminEmpty,
  AdminHeaderActions,
  AdminInput,
  AdminLoading,
  AdminPagination,
  AdminSelect,
  type AdminPaginationMeta,
} from "@/components/Admin";
import { useAdminCan } from "@/components/Admin/AdminPermissionsContext";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import Modal from "@/components/reusables/Modal";
import { adminFetch, formatAdminDate } from "@/lib/admin/client";
import { courseLevelLabels } from "@/lib/courses/constants";

import type { AdminCourseList } from "@/lib/admin/course-list";

type Course = AdminCourseList["courses"][number];

const statusVariant = {
  DRAFT: "muted" as const,
  PUBLISHED: "success" as const,
  ARCHIVED: "warning" as const,
};

const statusLabel = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

const PAGE_SIZE = 10;

const emptyPagination: AdminPaginationMeta = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 1,
};

type ConfirmAction =
  | { type: "archive"; course: Course }
  | { type: "unarchive"; course: Course }
  | { type: "delete"; course: Course }
  | null;

export default function AdminCoursesPage({ initialData }: { initialData: AdminCourseList | null }) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const initialAllLoaded = Boolean(
    initialData && initialData.pagination.total <= initialData.courses.length,
  );
  const [cachedCourses, setCachedCourses] = useState<Course[] | null>(
    initialAllLoaded && initialData ? initialData.courses : null,
  );
  const [remoteCourses, setRemoteCourses] = useState<Course[]>(
    initialData ? initialData.courses.slice(0, PAGE_SIZE) : [],
  );
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(Boolean(initialData));
  const [listError, setListError] = useState(initialData ? "" : "Could not load courses. Please try again.");
  const currentRequest = useRef<AbortController | null>(null);
  const hasChangedFilters = useRef(false);
  const lastSearch = useRef("");
  const canManage = useAdminCan(ADMIN_PERMISSIONS.COURSES);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [remotePagination, setRemotePagination] = useState<AdminPaginationMeta>(
    initialData
      ? {
          ...initialData.pagination,
          limit: PAGE_SIZE,
          totalPages: Math.max(1, Math.ceil(initialData.pagination.total / PAGE_SIZE)),
        }
      : emptyPagination,
  );
  const [counts, setCounts] = useState(initialData?.counts ?? { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 });

  // View modal
  const [previewCourse, setPreviewCourse] = useState<Course | null>(null);

  // Confirm action modal (archive / unarchive / delete)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const reloadAllOrPage = useCallback(async () => {
    currentRequest.current?.abort();
    const controller = new AbortController();
    currentRequest.current = controller;
    setLoading(true);
    setListError("");

    const params = new URLSearchParams({
      page: cachedCourses !== null ? "1" : String(page),
      limit: cachedCourses !== null ? "50" : String(PAGE_SIZE),
      sort: cachedCourses !== null ? "newest" : sort,
    });
    if (cachedCourses === null) {
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
    }

    const res = await adminFetch<{
      courses: Course[];
      counts: typeof counts;
      pagination: AdminPaginationMeta;
    }>(`/api/admin/courses?${params}`, { signal: controller.signal });

    if (controller.signal.aborted) return;

    if (res.success && res.data) {
      setCounts(res.data.counts || { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 });
      setHasLoaded(true);
      if (
        cachedCourses !== null &&
        res.data.pagination.total <= res.data.courses.length
      ) {
        setCachedCourses(res.data.courses);
      } else {
        setCachedCourses(null);
        setRemoteCourses(res.data.courses);
        setRemotePagination(res.data.pagination || emptyPagination);
      }
    } else {
      setListError(res.message || "Could not load courses. Please try again.");
    }
    setLoading(false);
  }, [cachedCourses, page, search, sort, status]);

  useEffect(() => {
    if (cachedCourses !== null) return;
    if (!hasChangedFilters.current && page === 1 && !search && !status && sort === "newest") {
      return;
    }

    hasChangedFilters.current = true;
    const searchChanged = search !== lastSearch.current;
    const timer = setTimeout(() => {
      lastSearch.current = search;
      void reloadAllOrPage();
    }, searchChanged ? 180 : 0);

    return () => {
      clearTimeout(timer);
      currentRequest.current?.abort();
    };
  }, [cachedCourses, reloadAllOrPage, page, search, sort, status]);

  useEffect(() => () => currentRequest.current?.abort(), []);

  const localResult = useMemo(() => {
    if (cachedCourses === null) return null;
    const query = search.trim().toLowerCase();
    const filtered = cachedCourses.filter((course) => {
      if (status && course.status !== status) return false;
      if (!query) return true;
      return (
        course.title.toLowerCase().includes(query) ||
        course.subject.toLowerCase().includes(query) ||
        course.category.toLowerCase().includes(query)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "title-asc") return a.title.localeCompare(b.title);
      if (sort === "price-desc") return b.price - a.price;
      if (sort === "price-asc") return a.price - b.price;
      return b.createdAt.localeCompare(a.createdAt);
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;

    return {
      courses: sorted.slice(start, start + PAGE_SIZE),
      pagination: { page: safePage, limit: PAGE_SIZE, total, totalPages },
    };
  }, [cachedCourses, page, search, sort, status]);

  const courses = localResult ? localResult.courses : remoteCourses;
  const pagination = localResult ? localResult.pagination : remotePagination;

  async function executeAction() {
    if (!confirmAction) return;
    setActionLoading(true);

    if (confirmAction.type === "delete") {
      const res = await adminFetch(
        `/api/admin/courses/${confirmAction.course.id}`,
        {
          method: "DELETE",
        },
      );
      setActionLoading(false);
      if (res.success) {
        setConfirmAction(null);
        setPreviewCourse(null);
        void reloadAllOrPage();
      }
    } else {
      const nextStatus =
        confirmAction.type === "archive" ? "ARCHIVED" : "DRAFT"; // unarchive → back to draft

      const res = await adminFetch(
        `/api/admin/courses/${confirmAction.course.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      setActionLoading(false);
      if (res.success) {
        setConfirmAction(null);
        void reloadAllOrPage();
      }
    }
  }

  const totalCourses = counts.DRAFT + counts.PUBLISHED + counts.ARCHIVED;

  // ── Confirm modal config ─────────────────────────────────────────────────────
  const confirmConfig = confirmAction
    ? {
        archive: {
          icon: <Archive className="h-10 w-10 text-amber-500" />,
          title: "Archive this course?",
          description:
            "The course will be hidden from students and the website. You can restore it at any time from the Archived filter.",
          confirmLabel: "Archive",
          confirmClass: "bg-amber-500 hover:bg-amber-600 text-white",
        },
        unarchive: {
          icon: <RotateCcw className="h-10 w-10 text-sky-500" />,
          title: "Restore this course?",
          description:
            "The course will be moved back to Draft status. You can then edit and republish it.",
          confirmLabel: "Restore to Draft",
          confirmClass: "bg-sky-600 hover:bg-sky-700 text-white",
        },
        delete: {
          icon: <Trash2 className="h-10 w-10 text-red-500" />,
          title: "Permanently delete this course?",
          description:
            "This will delete the course and ALL its modules, lessons, and quizzes forever. This action cannot be undone.",
          confirmLabel: "Delete permanently",
          confirmClass: "bg-red-600 hover:bg-red-700 text-white",
        },
      }[confirmAction.type]
    : null;

  return (
    <div>
      {canManage ? (
        <AdminHeaderActions>
          <Link
            href="/admin/courses/new"
            className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-accent/90 sm:h-10 sm:px-4"
          >
            <Plus className="h-4 w-4" />
            Add new course
          </Link>
        </AdminHeaderActions>
      ) : null}

      {/* Stat cards */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Published"
          value={counts.PUBLISHED}
          icon={Globe}
          accent="text-emerald-600"
        />
        <StatCard
          label="Drafts"
          value={counts.DRAFT}
          icon={FileText}
          accent="text-slate-500"
        />
        <StatCard
          label="Archived"
          value={counts.ARCHIVED}
          icon={Archive}
          accent="text-amber-600"
        />
      </div>

      {/* Slim search & filters bar */}
      <AdminCard className="mb-3 rounded-xl p-2 sm:px-2.5 sm:py-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <AdminInput
              className="h-9 rounded-lg border-slate-200 bg-slate-50/40 pl-9 text-sm focus:bg-white"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, subject, or category..."
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <AdminSelect
              className="h-9 w-auto min-w-[140px] rounded-lg border-slate-200 bg-white px-2.5 text-xs font-medium sm:text-sm"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All statuses ({totalCourses})</option>
              <option value="PUBLISHED">Published ({counts.PUBLISHED})</option>
              <option value="DRAFT">Drafts ({counts.DRAFT})</option>
              <option value="ARCHIVED">Archived ({counts.ARCHIVED})</option>
            </AdminSelect>
            <AdminSelect
              className="h-9 w-auto min-w-[135px] rounded-lg border-slate-200 bg-white px-2.5 text-xs font-medium sm:text-sm"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort courses"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title-asc">Title A–Z</option>
              <option value="price-desc">Price: High → Low</option>
              <option value="price-asc">Price: Low → High</option>
            </AdminSelect>
          </div>
        </div>
      </AdminCard>

      {/* Table */}
      {loading && !hasLoaded ? (
        <AdminLoading label="Loading courses..." />
      ) : listError ? (
        <AdminCard>
          <p role="alert" className="mb-3 text-sm text-red-700">{listError}</p>
          <AdminButton variant="secondary" onClick={() => void reloadAllOrPage()}>Try again</AdminButton>
        </AdminCard>
      ) : courses.length === 0 ? (
        <AdminEmpty
          title="No courses found"
          description={
            search || status
              ? "Try changing your search or filter."
              : "Create your first course to get started."
          }
          actionLabel={canManage ? "Add new course" : undefined}
          onAction={canManage ? () => router.push("/admin/courses/new") : undefined}
        />
      ) : (
        <AdminCard className={`overflow-hidden rounded-xl p-0 transition-opacity ${loading ? "opacity-60" : ""}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th className="px-5 py-3 font-semibold text-navy">Title</th>
                  <th className="px-5 py-3 font-semibold text-navy">Subject</th>
                  <th className="px-5 py-3 font-semibold text-navy">Level</th>
                  <th className="px-5 py-3 font-semibold text-navy">Status</th>
                  <th className="px-5 py-3 font-semibold text-navy">Updated</th>
                  <th className="px-5 py-3 text-right font-semibold text-navy">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course, index) => (
                  <motion.tr
                    key={course.id}
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.03 }}
                    className={`border-b border-slate-100 last:border-0 hover:bg-slate-50/70 transition-colors ${
                      course.status === "ARCHIVED" ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                          {course.thumbnailUrl ? (
                            <Image
                              src={course.thumbnailUrl}
                              alt=""
                              fill
                              sizes="44px"
                              className="object-cover object-top"
                            />
                          ) : (
                            <BookOpen aria-hidden="true" className="h-5 w-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="max-w-[220px] truncate font-semibold text-navy" title={course.title}>
                            {course.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {course.price === 0 ? "Free" : `Paid · ৳${course.price.toLocaleString()}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.subject}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {courseLevelLabels[course.level]}
                    </td>
                    <td className="px-5 py-4">
                      <AdminBadge variant={statusVariant[course.status]}>
                        {statusLabel[course.status]}
                      </AdminBadge>
                    </td>
                    <td className="px-5 py-4 text-slate-500">
                      {formatAdminDate(course.updatedAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* View */}
                        <ActionBtn
                          title="View Details"
                          onClick={() => setPreviewCourse(course)}
                        >
                          <Eye className="h-4 w-4" />
                        </ActionBtn>

                        {/* Edit */}
                        <Link
                          href={`/admin/courses/${course.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy transition hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
                          title="Edit Course"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>

                        {/* Archive / Unarchive */}
                        {!canManage ? null : course.status !== "ARCHIVED" ? (
                          <ActionBtn
                            title="Archive Course"
                            hoverClass="hover:border-amber-400/40 hover:bg-amber-50 hover:text-amber-600"
                            onClick={() =>
                              setConfirmAction({ type: "archive", course })
                            }
                          >
                            <Archive className="h-4 w-4" />
                          </ActionBtn>
                        ) : (
                          <ActionBtn
                            title="Restore Course"
                            hoverClass="hover:border-sky-400/40 hover:bg-sky-50 hover:text-sky-600"
                            onClick={() =>
                              setConfirmAction({ type: "unarchive", course })
                            }
                          >
                            <RotateCcw className="h-4 w-4" />
                          </ActionBtn>
                        )}

                        {/* Permanent delete — only for archived */}
                        {canManage && course.status === "ARCHIVED" && (
                          <ActionBtn
                            title="Permanently Delete"
                            hoverClass="hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                            onClick={() =>
                              setConfirmAction({ type: "delete", course })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </ActionBtn>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination pagination={pagination} onPageChange={setPage} />
        </AdminCard>
      )}

      {/* ── Preview / View modal ───────────────────────────────────────────────── */}
      <Modal
        isOpen={previewCourse !== null}
        onClose={() => setPreviewCourse(null)}
        title="Course Overview"
        size="lg"
      >
        {previewCourse ? (
          <div className="p-5 sm:p-7">
            {/* Header */}
            <div className="border-b border-slate-100 pb-4 pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <AdminBadge variant={statusVariant[previewCourse.status]}>
                  {statusLabel[previewCourse.status]}
                </AdminBadge>
                <span className="text-xs text-slate-400">
                  Created {formatAdminDate(previewCourse.createdAt)}
                </span>
              </div>
              <h2 className="mt-2.5 text-xl font-bold tracking-tight text-navy sm:text-2xl">
                {previewCourse.title}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-400">
                /{previewCourse.slug}
              </p>
            </div>

            {/* Thumbnail + Metadata */}
            <div className="mt-5 grid gap-5 sm:grid-cols-[240px_minmax(0,1fr)] items-start">
              <div className="space-y-3">
                <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 p-2">
                  {previewCourse.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewCourse.thumbnailUrl}
                      alt={previewCourse.title}
                      className="max-h-56 w-full rounded-xl object-contain"
                    />
                  ) : (
                    <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-xl text-slate-400">
                      <BookOpen className="h-6 w-6" />
                      <span className="text-xs font-medium">No Thumbnail</span>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Pricing
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-lg font-bold text-navy">
                      {previewCourse.price === 0
                        ? "Free"
                        : `৳${previewCourse.price.toLocaleString()}`}
                    </span>
                    {previewCourse.originalPrice &&
                    previewCourse.originalPrice > previewCourse.price ? (
                      <span className="text-xs text-slate-400 line-through">
                        ৳{previewCourse.originalPrice.toLocaleString()}
                      </span>
                    ) : null}
                    <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80">
                      {previewCourse.price === 0 ? "Open" : "Paid"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <InfoTile
                  label="Instructor"
                  value={previewCourse.instructorName || "—"}
                />
                <InfoTile
                  label="Level"
                  value={courseLevelLabels[previewCourse.level]}
                />
                <InfoTile label="Subject" value={previewCourse.subject} />
                <InfoTile label="Category" value={previewCourse.category} />
                <InfoTile
                  label="Content"
                  value={`${previewCourse.lessonCount} ${
                    previewCourse.lessonCount === 1 ? "lesson" : "lessons"
                  } · ${previewCourse.durationMinutes} min`}
                />
                <InfoTile
                  label="Last Updated"
                  value={formatAdminDate(previewCourse.updatedAt)}
                />
              </div>
            </div>

            {/* Action footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              {/* Left side: archive / unarchive / delete */}
              <div className="flex flex-wrap gap-2">
                {!canManage ? null : previewCourse.status !== "ARCHIVED" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCourse(null);
                      setConfirmAction({
                        type: "archive",
                        course: previewCourse,
                      });
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-amber-600 transition hover:border-amber-300 hover:bg-amber-50"
                  >
                    <Archive className="h-4 w-4" />
                    Archive
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewCourse(null);
                        setConfirmAction({
                          type: "unarchive",
                          course: previewCourse,
                        });
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-sky-600 transition hover:border-sky-300 hover:bg-sky-50"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewCourse(null);
                        setConfirmAction({
                          type: "delete",
                          course: previewCourse,
                        });
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete permanently
                    </button>
                  </>
                )}
              </div>
              {/* Right: Public link (if published) + Edit */}
              <div className="flex flex-wrap items-center gap-2">
                {previewCourse.status === "PUBLISHED" ? (
                  <Link
                    href={`/courses/${previewCourse.slug}`}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-navy transition hover:bg-slate-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    View live
                  </Link>
                ) : null}
                <Link
                  href={`/admin/courses/${previewCourse.id}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-navy px-5 text-sm font-semibold text-white transition hover:bg-navy/90"
                >
                  <Pencil className="h-4 w-4" />
                  Edit Course
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* ── Confirm action modal (archive / unarchive / delete) ───────────────── */}
      <Modal
        isOpen={confirmAction !== null}
        onClose={() => !actionLoading && setConfirmAction(null)}
        size="sm"
      >
        {confirmAction && confirmConfig ? (
          <div className="p-6 sm:p-8 text-center">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-slate-50">
              {confirmConfig.icon}
            </div>
            <h2 className="text-lg font-bold text-navy mb-2">
              {confirmConfig.title}
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed mb-1">
              {confirmConfig.description}
            </p>
            <p className="text-sm font-semibold text-navy mt-3 mb-6 truncate px-4">
              &ldquo;{confirmAction.course.title}&rdquo;
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void executeAction()}
                disabled={actionLoading}
                className={`inline-flex w-full h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-60 ${confirmConfig.confirmClass}`}
              >
                {actionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {confirmConfig.confirmLabel}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={actionLoading}
                className="inline-flex w-full h-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

// ── Helper components ─────────────────────────────────────────────────────────

function ActionBtn({
  children,
  title,
  onClick,
  hoverClass = "hover:border-accent/40 hover:bg-accent/5 hover:text-accent",
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  hoverClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy transition ${hoverClass}`}
    >
      {children}
    </button>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 ${accent}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p className="mt-0.5 text-xl font-bold text-navy">
          {value.toLocaleString()}
        </p>
      </div>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p
        className="mt-1 truncate text-sm font-semibold text-navy"
        title={value}
      >
        {value}
      </p>
    </div>
  );
}
