import type { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { paginate, paginationMeta } from "@/lib/admin/utils";
import type { adminListQuerySchema } from "@/lib/admin/validation";
import { db } from "@/lib/db";

type Filters = z.output<typeof adminListQuerySchema>;

export const defaultAdminCourseQuery = { page: 1, limit: 50, sort: "newest", compact: false } satisfies Filters;

export function adminCourseQuery(scope: string[] | null, filters: Filters) {
  const { search, status, sort, page, limit } = filters;
  const scoped = scope ? { id: { in: scope } } : {};
  const where: Prisma.CourseWhereInput = {
    ...scoped,
    ...(status ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}),
    ...(search ? {
      OR: ["title", "subject", "category"].map((field) => ({
        [field]: { contains: search, mode: "insensitive" },
      })),
    } : {}),
  };
  const orders: Record<string, Prisma.CourseOrderByWithRelationInput> = {
    newest: { createdAt: "desc" },
    oldest: { createdAt: "asc" },
    "title-asc": { title: "asc" },
    "price-desc": { price: "desc" },
    "price-asc": { price: "asc" },
  };
  const orderBy: Prisma.CourseOrderByWithRelationInput[] = [
    Object.hasOwn(orders, sort ?? "") ? orders[sort!] : { updatedAt: "desc" },
    { id: "asc" },
  ];

  return { where, scoped, orderBy, ...paginate(page, limit) };
}

export async function listAdminCourses(scope: string[] | null, filters: Filters) {
  const { where, scoped, orderBy, skip, take } = adminCourseQuery(scope, filters);
  const [rows, grouped, filteredTotal] = await Promise.all([
    db.course.findMany({
      where,
      orderBy,
      skip,
      take,
      select: {
        id: true, title: true, slug: true, subject: true, category: true,
        instructorName: true, durationMinutes: true, thumbnailUrl: true,
        level: true, status: true, price: true, originalPrice: true,
        lessonCount: true, updatedAt: true, createdAt: true,
      },
    }),
    db.course.groupBy({ by: ["status"], where: scoped, _count: true }),
    filters.search ? db.course.count({ where }) : null,
  ]);

  const counts = { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 };
  for (const group of grouped) counts[group.status] = group._count;

  const total = filteredTotal ?? (filters.status
    ? counts[filters.status as keyof typeof counts] ?? 0
    : counts.DRAFT + counts.PUBLISHED + counts.ARCHIVED);

  return {
    courses: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    counts,
    pagination: paginationMeta(total, filters.page, filters.limit),
  };
}

export type AdminCourseList = Awaited<ReturnType<typeof listAdminCourses>>;
