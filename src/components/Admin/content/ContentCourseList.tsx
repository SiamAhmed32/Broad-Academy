"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, ChevronRight, Search } from "lucide-react";

import {
  AdminBadge,
  AdminEmpty,
  AdminInput,
  AdminPagination,
  type AdminPaginationMeta,
} from "@/components/Admin";
import type {
  ContentCourseStatus,
  ContentCourseSummary,
} from "@/lib/admin/course-content-list";
import { cn } from "@/lib/utils";

type StatusFilter = "ALL" | ContentCourseStatus;

const statusTone = {
  PUBLISHED: "success",
  DRAFT: "muted",
  ARCHIVED: "warning",
} as const;

const filters: { id: StatusFilter; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "PUBLISHED", label: "Published" },
  { id: "DRAFT", label: "Draft" },
  { id: "ARCHIVED", label: "Archived" },
];

function plural(count: number, word: string) {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

export default function ContentCourseList({
  courses,
  pagination,
  query,
  status,
}: {
  courses: ContentCourseSummary[];
  pagination: AdminPaginationMeta;
  query: string;
  status: StatusFilter;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query);
  const lastPushedQuery = useRef(query);

  function go(next: { q?: string; status?: StatusFilter; page?: number }) {
    const q = (next.q ?? query).trim();
    const st = next.status ?? status;
    const page = next.page ?? 1;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (st !== "ALL") params.set("status", st);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  // Search as the admin types, without hitting the server on every keystroke.
  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === lastPushedQuery.current) return;
    const timer = setTimeout(() => {
      lastPushedQuery.current = trimmed;
      go({ q: trimmed });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const hasFilters = Boolean(query || status !== "ALL");

  if (pagination.total === 0 && !hasFilters) {
    return (
      <AdminEmpty
        title="No courses yet"
        description="Create a course first, then come back here to add its chapters and lessons."
        actionLabel="Go to Courses"
        onAction={() => router.push("/admin/courses")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-navy sm:text-3xl">
          Course content
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick a course to manage its chapters and lessons.
        </p>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            aria-label="Search courses"
            className="h-10 pl-9"
          />
        </div>
        <div
          role="group"
          aria-label="Filter by status"
          className="inline-flex h-10 items-center self-start rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium"
        >
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => go({ status: filter.id })}
              aria-pressed={status === filter.id}
              className={cn(
                "rounded-lg px-3 py-1.5 transition",
                status === filter.id
                  ? "bg-navy font-semibold text-white shadow-sm"
                  : "text-slate-600 hover:text-navy",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <section
        className={cn(
          "overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-opacity",
          pending && "opacity-60",
        )}
      >
        {courses.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-slate-500">
            No courses match your search.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/admin/content?courseId=${encodeURIComponent(course.id)}`}
                  className="group flex items-center gap-3.5 px-4 py-3 transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none sm:px-5"
                >
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                    {course.thumbnailUrl ? (
                      <Image
                        src={course.thumbnailUrl}
                        alt=""
                        fill
                        sizes="48px"
                        className="object-cover object-top"
                      />
                    ) : (
                      <BookOpen aria-hidden="true" className="h-5 w-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy sm:text-base">
                      {course.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {course.chapterCount === 0
                        ? "No content yet"
                        : `${plural(course.chapterCount, "chapter")} · ${plural(course.lessonCount, "lesson")}`}
                    </span>
                  </span>
                  <AdminBadge variant={statusTone[course.status] ?? "muted"}>
                    {course.status.charAt(0) + course.status.slice(1).toLowerCase()}
                  </AdminBadge>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-accent"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pagination.total > pagination.limit ? (
          <AdminPagination
            pagination={pagination}
            onPageChange={(page) => go({ page })}
          />
        ) : null}
      </section>
    </div>
  );
}
