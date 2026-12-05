"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Clock,
  GripVertical,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { AdminInput } from "@/components/Admin";
import { cn } from "@/lib/utils";

import {
  LESSON_TYPES,
  formatMinutes,
  quizHref,
  type Lesson,
  type LessonType,
  type Module,
} from "./types";

type SectionCardProps = {
  module: Module;
  index: number;
  total: number;
  courseId: string;
  collapsed: boolean;
  reordering: boolean;
  visibleLessons?: Lesson[];
  filtering?: boolean;
  active?: boolean;
  onToggle: () => void;
  onMove: (direction: -1 | 1) => void;
  onRename: (title: string, label: string) => Promise<boolean>;
  onDelete: () => void;
  onAddLesson: (type?: LessonType) => void;
  onEditLesson: (lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson) => void;
  onMoveLesson: (lessonIndex: number, direction: -1 | 1) => void;
  /** Hides every editing control (view-only staff). */
  readOnly?: boolean;
};

const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy disabled:pointer-events-none disabled:opacity-30";

export function SectionCard({
  module,
  index,
  total,
  courseId,
  collapsed,
  reordering,
  visibleLessons,
  filtering = false,
  active = false,
  onToggle,
  onMove,
  onRename,
  onDelete,
  onAddLesson,
  onEditLesson,
  onDeleteLesson,
  onMoveLesson,
  readOnly = false,
}: SectionCardProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(module.title);
  const [draftLabel, setDraftLabel] = useState(module.label ?? "");
  const [savingTitle, setSavingTitle] = useState(false);

  const lessonsToRender = visibleLessons ?? module.lessons;
  const totalSeconds = module.lessons.reduce((sum, l) => sum + l.durationSeconds, 0);
  const lessonLabel = `${module.lessons.length} ${module.lessons.length === 1 ? "lesson" : "lessons"}`;
  const duration = formatMinutes(totalSeconds);

  async function submitRename(event: React.FormEvent) {
    event.preventDefault();
    const next = draftTitle.trim();
    const nextLabel = draftLabel.trim();
    if (next === module.title && nextLabel === (module.label ?? "")) {
      setRenaming(false);
      return;
    }
    setSavingTitle(true);
    const ok = await onRename(next, nextLabel);
    setSavingTitle(false);
    if (ok) setRenaming(false);
  }

  return (
    <section
      id={`chapter-${module.id}`}
      className={cn(
        "scroll-mt-20 overflow-hidden rounded-2xl border bg-white shadow-sm transition",
        active ? "border-accent/35 ring-1 ring-accent/10" : "border-slate-200/80",
      )}
    >
      <header className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-3 sm:px-4">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-navy"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand chapter" : "Collapse chapter"}
          title={collapsed ? "Expand chapter" : "Collapse chapter"}
        >
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              collapsed && "-rotate-90",
            )}
          />
        </button>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-navy text-xs font-bold text-white shadow-sm">
          {String(index + 1).padStart(2, "0")}
        </span>

        {renaming ? (
          <form onSubmit={submitRename} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
            <AdminInput
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              aria-label={`Label shown instead of Module ${index + 1}`}
              placeholder={`Module ${index + 1}`}
              title="Label shown above the chapter name (e.g. a subject name). Leave empty to show Module number."
              className="h-9 sm:w-36"
              maxLength={40}
            />
            <AdminInput
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setDraftTitle(module.title);
                  setDraftLabel(module.label ?? "");
                  setRenaming(false);
                }
              }}
              aria-label="Chapter name"
              className="h-9"
              maxLength={120}
              autoFocus
            />
            <button
              type="submit"
              disabled={savingTitle || draftTitle.trim().length < 2}
              className={cn(iconButton, "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700")}
              aria-label="Save chapter name"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTitle(module.title);
                setDraftLabel(module.label ?? "");
                setRenaming(false);
              }}
              className={iconButton}
              aria-label="Cancel renaming"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="min-w-0 flex-1 text-left"
            aria-expanded={!collapsed}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent">
                {module.label || `Module ${index + 1}`}
              </span>
              <span className="text-xs text-slate-400">
                · {lessonLabel}
                {duration ? ` · ${duration}` : ""}
              </span>
            </div>
            <h3 className="truncate text-sm font-semibold text-navy sm:text-base">
              {module.title}
            </h3>
          </button>
        )}

        {!renaming && !readOnly ? (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => onMove(-1)}
              disabled={index === 0 || reordering || filtering}
              className={cn(iconButton, "hidden sm:flex")}
              aria-label="Move chapter up"
              title="Move up"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onMove(1)}
              disabled={index === total - 1 || reordering || filtering}
              className={cn(iconButton, "hidden sm:flex")}
              aria-label="Move chapter down"
              title="Move down"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTitle(module.title);
                setDraftLabel(module.label ?? "");
                setRenaming(true);
              }}
              className={iconButton}
              aria-label="Rename chapter"
              title="Edit name and label"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className={cn(iconButton, "hover:bg-red-50 hover:text-red-600")}
              aria-label="Delete chapter"
              title="Delete chapter"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </header>

      {!collapsed ? (
        <div className="space-y-3 p-3.5 sm:p-4">
          {lessonsToRender.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-xs text-slate-500">
              No lessons in this chapter yet — pick a lesson type below to get started.
            </div>
          ) : (
            <ol className="space-y-2">
              {lessonsToRender.map((lesson) => {
                const realIndex = module.lessons.findIndex((item) => item.id === lesson.id);
                const lessonCode = `${index + 1}.${realIndex + 1}`;
                return (
                  <LessonRow
                    key={lesson.id}
                    lesson={lesson}
                    lessonCode={lessonCode}
                    courseId={courseId}
                    isFirst={realIndex === 0}
                    isLast={realIndex === module.lessons.length - 1}
                    reordering={reordering || filtering}
                    onEdit={() => onEditLesson(lesson)}
                    onDelete={() => onDeleteLesson(lesson)}
                    onMove={(direction) => onMoveLesson(realIndex, direction)}
                    readOnly={readOnly}
                  />
                );
              })}
            </ol>
          )}

          {readOnly ? null : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2">
              <span className="text-xs font-medium text-slate-500">
                Quick add to chapter:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddLesson("VIDEO")}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Video
                </button>
                <button
                  type="button"
                  onClick={() => onAddLesson("READING")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Reading
                </button>
                <button
                  type="button"
                  onClick={() => onAddLesson("QUIZ")}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Quiz
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

function LessonRow({
  lesson,
  lessonCode,
  courseId,
  isFirst,
  isLast,
  reordering,
  onEdit,
  onDelete,
  onMove,
  readOnly = false,
}: {
  lesson: Lesson;
  lessonCode: string;
  courseId: string;
  isFirst: boolean;
  isLast: boolean;
  reordering: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  readOnly?: boolean;
}) {
  const meta = LESSON_TYPES[lesson.type];
  const Icon = meta.icon;
  const duration = formatMinutes(lesson.durationSeconds);
  const fileCount = lesson.resources?.length ?? 0;
  const questionCount = lesson.quiz?._count.questions ?? 0;
  const isQuiz = lesson.type === "QUIZ";

  return (
    <li className="group flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2.5 transition hover:border-accent/35 hover:bg-slate-50/50 sm:flex-nowrap sm:px-3">
      <div className={cn("hidden items-center gap-1 sm:flex", readOnly && "invisible")}>
        <GripVertical className="h-4 w-4 text-slate-300 group-hover:text-slate-400" aria-hidden="true" />
      </div>

      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", meta.tone)}>
        <Icon className="h-4 w-4" />
      </span>

      <button
        type="button"
        onClick={readOnly ? undefined : onEdit}
        className={cn("min-w-0 flex-1 text-left", readOnly && "cursor-default")}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
            {lessonCode}
          </span>
          <p className="truncate text-sm font-semibold text-navy group-hover:text-accent">
            {lesson.title}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          <span className="font-medium">{meta.label}</span>
          {duration ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-slate-400" />
              {duration}
            </span>
          ) : null}
          {fileCount ? (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3 text-slate-400" />
              {fileCount} {fileCount === 1 ? "file" : "files"}
            </span>
          ) : null}
          {isQuiz && questionCount === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
              <CircleAlert className="h-3 w-3" /> No questions yet
            </span>
          ) : questionCount ? (
            <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-700">
              {questionCount} {questionCount === 1 ? "question" : "questions"}
            </span>
          ) : null}
        </div>
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {readOnly ? null : (
          <div className="mr-0.5 flex items-center">
            <button
              type="button"
              onClick={() => onMove(-1)}
              disabled={isFirst || reordering}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy disabled:pointer-events-none disabled:opacity-30"
              aria-label="Move lesson up"
              title="Move up"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onMove(1)}
              disabled={isLast || reordering}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy disabled:pointer-events-none disabled:opacity-30"
              aria-label="Move lesson down"
              title="Move down"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {readOnly ? null : (
          <button
            type="button"
            onClick={onEdit}
            className="h-7 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-navy transition hover:border-accent/40 hover:text-accent"
          >
            Edit
          </button>
        )}
        <Link
          href={quizHref(courseId, lesson.id)}
          className={cn(
            "inline-flex h-7 items-center rounded-lg px-2.5 text-xs font-semibold transition",
            isQuiz && questionCount === 0
              ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
              : "bg-accent/10 text-accent hover:bg-accent/15",
          )}
          title={isQuiz ? "Write the quiz questions" : "Add an optional pop quiz to this lesson"}
        >
          {isQuiz ? "Questions" : questionCount ? "Pop quiz" : readOnly ? "Quiz" : "+ Quiz"}
        </Link>
        {readOnly ? null : (
          <button
            type="button"
            onClick={onDelete}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            aria-label={`Delete ${lesson.title}`}
            title="Delete lesson"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </li>
  );
}
