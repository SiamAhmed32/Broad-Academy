"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderPlus,
  Paperclip,
  Plus,
  Search,
  Settings2,
} from "lucide-react";

import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminEmpty,
  AdminHeaderActions,
  AdminInput,
  AdminLoading,
  useAdminToast,
} from "@/components/Admin";
import {
  LessonEditorModal,
  type LessonEditorState,
} from "@/components/Admin/content/LessonEditorModal";
import { SectionCard } from "@/components/Admin/content/SectionCard";
import {
  formatMinutes,
  quizHref,
  type ContentResponse,
  type CourseOption,
  type Lesson,
  type LessonType,
  type Module,
} from "@/components/Admin/content/types";
import { useAdminCan } from "@/components/Admin/AdminPermissionsContext";
import { adminFetch } from "@/lib/admin/client";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { cn } from "@/lib/utils";

type PendingDelete =
  | { kind: "module"; id: string; title: string; lessonCount: number }
  | { kind: "lesson"; id: string; title: string };

type TypeFilter = "ALL" | LessonType;

const statusTone: Record<string, "success" | "muted" | "warning"> = {
  PUBLISHED: "success",
  DRAFT: "muted",
  ARCHIVED: "warning",
};

function plural(count: number, singular: string, pluralForm?: string) {
  return `${count} ${count === 1 ? singular : (pluralForm ?? `${singular}s`)}`;
}

export default function AdminContentPage({
  initialContent,
}: {
  initialContent?: Promise<ContentResponse | null>;
}) {
  const router = useRouter();
  const { showToast } = useAdminToast();
  const requestIdRef = useRef(0);

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [courseId, setCourseId] = useState("");
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [lessonSearch, setLessonSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");

  const [reordering, setReordering] = useState(false);
  const [newChapter, setNewChapter] = useState("");
  const [addingChapter, setAddingChapter] = useState(false);
  const [editor, setEditor] = useState<LessonEditorState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const canEdit = useAdminCan(ADMIN_PERMISSIONS.CONTENT);
  const [deleting, setDeleting] = useState(false);

  const applyContent = useCallback(
    (res: Awaited<ReturnType<typeof fetchContent>>, requestId: number) => {
      // Ignore responses for a course the admin has already switched away from.
      if (requestId !== requestIdRef.current) return;

      if (res.success && res.data) {
        const selected = res.data.selectedCourseId ?? "";
        const loadedModules = res.data.course?.modules ?? [];
        setCourses(res.data.courses);
        setCourseId(selected);
        setModules(loadedModules);
        setActiveModuleId((prev) =>
          prev && loadedModules.some((m) => m.id === prev)
            ? prev
            : (loadedModules[0]?.id ?? null),
        );
        if (selected) {
          window.history.replaceState(null, "", `?courseId=${encodeURIComponent(selected)}`);
        }
      } else {
        showToast(res.message ?? "Could not load the course content.", true);
      }
      setLoading(false);
    },
    [showToast],
  );

  const loadCourse = useCallback(
    async (id?: string) => {
      const requestId = ++requestIdRef.current;
      applyContent(await fetchContent(id), requestId);
    },
    [applyContent],
  );

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("courseId") ?? undefined;
    const requestId = ++requestIdRef.current;
    if (initialContent) {
      void initialContent.then((prefetched) => {
        if (prefetched) {
          applyContent({ success: true, data: prefetched, message: "" }, requestId);
        } else {
          void fetchContent(fromUrl).then((res) => applyContent(res, requestId));
        }
      });
      return;
    }
    void fetchContent(fromUrl).then((res) => applyContent(res, requestId));
  }, [applyContent, initialContent]);

  const refresh = useCallback(async () => {
    if (courseId) await loadCourse(courseId);
  }, [courseId, loadCourse]);

  // ---- Chapters ----

  async function addChapter(event: React.FormEvent) {
    event.preventDefault();
    const title = newChapter.trim();
    if (title.length < 2) {
      showToast("Write a chapter name (at least 2 letters).", true);
      return;
    }
    setAddingChapter(true);
    const res = await adminFetch("/api/admin/modules", {
      method: "POST",
      body: JSON.stringify({ courseId, title }),
    });
    if (res.success) {
      setNewChapter("");
      await refresh();
      showToast("Chapter added. Now add lessons to it.");
    } else {
      showToast(res.message ?? "Could not add the chapter.", true);
    }
    setAddingChapter(false);
  }

  async function renameChapter(id: string, title: string, label: string) {
    if (title.length < 2) {
      showToast("Write a chapter name (at least 2 letters).", true);
      return false;
    }
    const res = await adminFetch("/api/admin/modules", {
      method: "PATCH",
      body: JSON.stringify({ id, title, label: label || null }),
    });
    if (!res.success) {
      showToast(res.message ?? "Could not rename the chapter.", true);
      return false;
    }
    setModules((current) =>
      current.map((m) => (m.id === id ? { ...m, title, label: label || null } : m)),
    );
    showToast("Chapter updated.");
    return true;
  }

  async function moveChapter(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= modules.length) return;
    const next = [...modules];
    [next[index], next[target]] = [next[target], next[index]];
    setModules(next);
    setReordering(true);
    const res = await adminFetch("/api/admin/modules/reorder", {
      method: "PUT",
      body: JSON.stringify({ courseId, ids: next.map((m) => m.id) }),
    });
    if (!res.success) {
      showToast(res.message ?? "Could not change the order.", true);
      await refresh();
    }
    setReordering(false);
  }

  // ---- Lessons ----

  async function moveLesson(moduleId: string, index: number, direction: -1 | 1) {
    const mod = modules.find((m) => m.id === moduleId);
    if (!mod) return;
    const target = index + direction;
    if (target < 0 || target >= mod.lessons.length) return;
    const lessons = [...mod.lessons];
    [lessons[index], lessons[target]] = [lessons[target], lessons[index]];
    setModules((current) => current.map((m) => (m.id === moduleId ? { ...m, lessons } : m)));
    setReordering(true);
    const res = await adminFetch("/api/admin/lessons/reorder", {
      method: "PUT",
      body: JSON.stringify({ moduleId, ids: lessons.map((l) => l.id) }),
    });
    if (!res.success) {
      showToast(res.message ?? "Could not change the order.", true);
      await refresh();
    }
    setReordering(false);
  }

  const handleLessonCreated = useCallback(
    async ({ id, type }: { id: string; type: Lesson["type"] }) => {
      if (type === "QUIZ") {
        showToast("Quiz lesson saved. Now write the questions.");
        setEditor(null);
        router.push(quizHref(courseId, id));
        return;
      }
      setEditor(null);
      showToast("Lesson saved.");
      await refresh();
    },
    [courseId, refresh, router, showToast],
  );

  // ---- Delete ----

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    const url =
      pendingDelete.kind === "module"
        ? `/api/admin/modules?id=${encodeURIComponent(pendingDelete.id)}`
        : `/api/admin/lessons?id=${encodeURIComponent(pendingDelete.id)}`;
    const res = await adminFetch(url, { method: "DELETE" });
    if (res.success) {
      await refresh();
      showToast(pendingDelete.kind === "module" ? "Chapter deleted." : "Lesson deleted.");
      setPendingDelete(null);
    } else {
      showToast(res.message ?? "Could not delete. Please try again.", true);
    }
    setDeleting(false);
  }

  // ---- Derived ----

  const course = courses.find((c) => c.id === courseId);
  const allLessons = modules.flatMap((m) => m.lessons);
  const videoCount = allLessons.filter((l) => l.type === "VIDEO").length;
  const readingCount = allLessons.filter((l) => l.type === "READING").length;
  const quizCount = allLessons.filter((l) => l.type === "QUIZ").length;
  const totalDuration = formatMinutes(allLessons.reduce((sum, l) => sum + l.durationSeconds, 0));
  const fileCount = allLessons.reduce((sum, l) => sum + (l.resources?.length ?? 0), 0);

  const normalizedSearch = lessonSearch.trim().toLowerCase();
  const isFiltering = Boolean(normalizedSearch || typeFilter !== "ALL");
  const allCollapsed = modules.length > 0 && modules.every((m) => collapsed.has(m.id));

  function toggleChapter(id: string) {
    setActiveModuleId(id);
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllChapters() {
    if (allCollapsed) {
      setCollapsed(new Set());
    } else {
      setCollapsed(new Set(modules.map((m) => m.id)));
    }
  }

  function jumpToModule(id: string) {
    setActiveModuleId(id);
    setCollapsed((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    requestAnimationFrame(() => {
      document.getElementById(`chapter-${id}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function focusNewChapter() {
    const input = document.getElementById("new-chapter-input") as HTMLInputElement | null;
    if (!input) return;
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => input.focus(), 200);
  }

  const totalLessonDenominator = Math.max(1, allLessons.length);
  const videoPct = allLessons.length ? Math.round((videoCount / totalLessonDenominator) * 100) : 0;
  const readingPct = allLessons.length ? Math.round((readingCount / totalLessonDenominator) * 100) : 0;
  const quizPct = allLessons.length ? Math.max(0, 100 - videoPct - readingPct) : 0;

  const filteredModules = modules
    .map((mod, index) => {
      const visibleLessons = mod.lessons.filter((lesson) => {
        const matchesType = typeFilter === "ALL" || lesson.type === typeFilter;
        const matchesQuery =
          !normalizedSearch ||
          lesson.title.toLowerCase().includes(normalizedSearch) ||
          mod.title.toLowerCase().includes(normalizedSearch);
        return matchesType && matchesQuery;
      });
      return { mod, index, visibleLessons };
    })
    .filter(({ visibleLessons }) => !isFiltering || visibleLessons.length > 0);

  return (
    <div>
      {course ? (
        <AdminHeaderActions>
          {course.status === "PUBLISHED" ? (
            <Link
              href={`/courses/${course.slug}`}
              target="_blank"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy transition hover:bg-slate-50 md:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
              Preview
            </Link>
          ) : null}
          <Link
            href={`/admin/courses/${course.id}`}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy transition hover:bg-slate-50 sm:inline-flex"
          >
            <Settings2 className="h-3.5 w-3.5 text-slate-500" />
            Course details
          </Link>
          {canEdit ? (
            <AdminButton
              size="sm"
              className="whitespace-nowrap sm:h-10 sm:px-4"
              onClick={focusNewChapter}
            >
              <Plus className="h-4 w-4" />
              Add chapter
            </AdminButton>
          ) : null}
        </AdminHeaderActions>
      ) : null}

      {loading ? (
        <AdminLoading label="Loading content..." />
      ) : courses.length === 0 ? (
        <AdminEmpty
          title="No courses yet"
          description="Create a course first, then come back here to add its chapters and lessons."
          actionLabel="Go to Courses"
          onAction={() => router.push("/admin/courses")}
        />
      ) : (
        <div className="space-y-3.5">
          {/* Slim course switcher & filter toolbar */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-sm sm:px-3.5">
            <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Link
                  href="/admin/content"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-navy transition hover:bg-slate-50"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  All courses
                </Link>
                <div className="flex min-w-0 items-center gap-2">
                  <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                  <h1 className="truncate text-sm font-semibold text-navy sm:text-base" title={course?.title}>
                    {course?.title}
                  </h1>
                </div>

                {course ? (
                  <>
                    <AdminBadge variant={statusTone[course.status] ?? "muted"}>
                      {course.status.charAt(0) + course.status.slice(1).toLowerCase()}
                    </AdminBadge>
                    <div className="hidden items-center gap-1.5 pl-1 text-xs text-slate-500 sm:flex">
                      <span>{plural(modules.length, "chapter")}</span>
                      <span>·</span>
                      <span>{plural(allLessons.length, "lesson")}</span>
                      {totalDuration ? (
                        <>
                          <span>·</span>
                          <span>{totalDuration}</span>
                        </>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:w-52 sm:flex-initial">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <AdminInput
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Find a lesson..."
                    aria-label="Find a lesson"
                    className="h-9 rounded-lg border-slate-200 bg-slate-50/50 pl-8 text-xs focus:bg-white sm:text-sm"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Filter by lesson type"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50/70 p-0.5 text-xs font-medium"
                >
                  {(
                    [
                      { id: "ALL", label: "All" },
                      { id: "VIDEO", label: "Video" },
                      { id: "READING", label: "Reading" },
                      { id: "QUIZ", label: "Quiz" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTypeFilter(tab.id)}
                      aria-pressed={typeFilter === tab.id}
                      className={cn(
                        "rounded-md px-2.5 py-1 transition",
                        typeFilter === tab.id
                          ? "bg-navy font-semibold text-white shadow-sm"
                          : "text-slate-600 hover:text-navy",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {modules.length > 0 ? (
                  <button
                    type="button"
                    onClick={toggleAllChapters}
                    disabled={isFiltering}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-navy transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                  >
                    {allCollapsed ? (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        Expand all
                      </>
                    ) : (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        Collapse all
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          {/* Mobile chapter jump strip */}
          {modules.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
              {modules.map((mod, idx) => {
                const isActive = activeModuleId === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => jumpToModule(mod.id)}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition",
                      isActive
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-slate-200 bg-white text-slate-600",
                    )}
                  >
                    {String(idx + 1).padStart(2, "0")}. {mod.title}
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Two-pane Curriculum Studio */}
          <div
            className={cn(
              "grid items-start gap-4 lg:grid-cols-[264px_minmax(0,1fr)] transition",
            )}
          >
            {/* Left Sticky Course Outline Rail */}
            <aside className="hidden space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:sticky lg:top-20 lg:block">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Course Outline
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-navy">
                  {modules.length}
                </span>
              </div>

              {modules.length === 0 ? (
                <p className="py-2 text-xs text-slate-500">No chapters yet.</p>
              ) : (
                <ul className="max-h-[42vh] space-y-1 overflow-y-auto pr-0.5">
                  {modules.map((mod, idx) => {
                    const isActive = activeModuleId === mod.id;
                    return (
                      <li key={mod.id}>
                        <button
                          type="button"
                          onClick={() => jumpToModule(mod.id)}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition",
                            isActive
                              ? "bg-blue-50 font-semibold text-blue-900"
                              : "text-slate-700 hover:bg-slate-100",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold",
                              isActive
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-500",
                            )}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="flex-1 truncate">{mod.title}</span>
                          <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/80">
                            {mod.lessons.length}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Content mix breakdown */}
              <div className="space-y-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-navy">Content Mix</span>
                  <span className="text-slate-500">{plural(allLessons.length, "lesson")}</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                  {videoCount ? <div style={{ width: `${videoPct}%` }} className="bg-blue-500" /> : null}
                  {readingCount ? <div style={{ width: `${readingPct}%` }} className="bg-emerald-500" /> : null}
                  {quizCount ? <div style={{ width: `${quizPct}%` }} className="bg-amber-500" /> : null}
                </div>
                <div className="grid grid-cols-3 gap-1 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    {videoCount} Vid
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {readingCount} Read
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    {quizCount} Quiz
                  </div>
                </div>
                {fileCount ? (
                  <div className="flex items-center gap-1.5 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
                    <Paperclip className="h-3 w-3" />
                    <span>{plural(fileCount, "attached file")}</span>
                  </div>
                ) : null}
              </div>

              {canEdit ? (
                <button
                  type="button"
                  onClick={focusNewChapter}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent/5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New chapter
                </button>
              ) : null}
            </aside>

            {/* Right Curriculum Canvas */}
            <div className="min-w-0 space-y-3.5">
              {modules.length === 0 ? <GettingStarted /> : null}

              {modules.length > 0 && filteredModules.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                  <p className="text-sm font-semibold text-navy">No lessons match your filter</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try clearing the search query or switching back to &ldquo;All&rdquo;.
                  </p>
                  <AdminButton
                    size="sm"
                    variant="ghost"
                    className="mt-4"
                    onClick={() => {
                      setLessonSearch("");
                      setTypeFilter("ALL");
                    }}
                  >
                    Clear filters
                  </AdminButton>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredModules.map(({ mod, index, visibleLessons }) => (
                    <SectionCard
                      key={mod.id}
                      module={mod}
                      index={index}
                      total={modules.length}
                      courseId={courseId}
                      collapsed={!isFiltering && collapsed.has(mod.id)}
                      reordering={reordering}
                      visibleLessons={isFiltering ? visibleLessons : undefined}
                      filtering={isFiltering}
                      active={activeModuleId === mod.id}
                      onToggle={() => toggleChapter(mod.id)}
                      onMove={(direction) => moveChapter(index, direction)}
                      onRename={(title, label) => renameChapter(mod.id, title, label)}
                      onDelete={() =>
                        setPendingDelete({
                          kind: "module",
                          id: mod.id,
                          title: mod.title,
                          lessonCount: mod.lessons.length,
                        })
                      }
                      onAddLesson={(defaultType) =>
                        setEditor({ mode: "create", moduleId: mod.id, defaultType })
                      }
                      onEditLesson={(lesson) => setEditor({ mode: "edit", lessonId: lesson.id })}
                      onDeleteLesson={(lesson) =>
                        setPendingDelete({ kind: "lesson", id: lesson.id, title: lesson.title })
                      }
                      onMoveLesson={(lessonIndex, direction) =>
                        moveLesson(mod.id, lessonIndex, direction)
                      }
                      readOnly={!canEdit}
                    />
                  ))}
                </div>
              )}

              {canEdit ? (
                <form
                  onSubmit={addChapter}
                  className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                        <FolderPlus className="h-4 w-4" />
                      </span>
                      <AdminInput
                        id="new-chapter-input"
                        value={newChapter}
                        onChange={(e) => setNewChapter(e.target.value)}
                        placeholder={
                          modules.length === 0
                            ? "Add your first chapter (e.g. Chapter 1: Motion)..."
                            : `Add another chapter (e.g. Chapter ${modules.length + 1}: Motion)...`
                        }
                        aria-label="New chapter name"
                        maxLength={120}
                        className="h-10 flex-1 rounded-xl bg-slate-50/50 focus:bg-white"
                      />
                    </div>
                    <AdminButton
                      type="submit"
                      isLoading={addingChapter}
                      className="h-10 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      Add chapter
                    </AdminButton>
                  </div>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <LessonEditorModal
        editor={editor}
        modules={modules}
        onClose={() => setEditor(null)}
        onCreated={handleLessonCreated}
        onChanged={refresh}
      />

      <AdminConfirmDialog
        open={pendingDelete !== null}
        variant="danger"
        title={pendingDelete?.kind === "module" ? "Delete this chapter?" : "Delete this lesson?"}
        description={
          pendingDelete?.kind === "module"
            ? `"${pendingDelete.title}" and its ${pendingDelete.lessonCount} ${
                pendingDelete.lessonCount === 1 ? "lesson" : "lessons"
              } will be removed for good, including student progress and quizzes inside it.`
            : pendingDelete
              ? `"${pendingDelete.title}" will be removed for good, including its files, quiz and student progress.`
              : ""
        }
        confirmLabel="Delete"
        isLoading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function fetchContent(courseId?: string) {
  return adminFetch<ContentResponse>(
    courseId ? `/api/admin/content?courseId=${encodeURIComponent(courseId)}` : "/api/admin/content",
  );
}

function GettingStarted() {
  const steps = [
    { title: "Add a chapter", body: "For example “Chapter 1: Motion”. Use the bar below." },
    { title: "Add lessons", body: "Inside each chapter, add Video, Reading or Quiz lessons." },
    { title: "Attach files", body: "Add PDF or Google Drive links to any lesson (optional)." },
  ];
  return (
    <div className="rounded-2xl border border-accent/20 bg-accent/5 p-5">
      <p className="text-sm font-semibold text-navy">
        This course is empty. Here&apos;s how to build it:
      </p>
      <ol className="mt-3.5 grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-slate-200/60 bg-white p-4 shadow-sm">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
              {index + 1}
            </span>
            <span>
              <span className="block text-sm font-semibold text-navy">{step.title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-slate-500">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
