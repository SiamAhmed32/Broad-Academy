import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { getCurrentUser } from "@/lib/auth/session";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";
import { db } from "@/lib/db";
import { ensureEnrollmentAccessCode } from "@/lib/enrollments/access-code";

export async function POST(request: NextRequest) {
  if (!isTrustedOrigin(request)) return errorResponse("Request origin could not be verified.", 403);
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT" || user.status !== "ACTIVE") {
    return errorResponse("Sign in with a student account to enroll.", 401);
  }
  const body = await request.json().catch(() => null);
  const courseId = typeof body?.courseId === "string" ? body.courseId.trim() : "";
  if (!courseId || courseId.length > 100) return errorResponse("Course is required.", 422);

  try {
    const result = await db.$transaction(async (tx) => {
      const courses = await tx.$queryRaw<{ id: string; slug: string; price: number; status: string }[]>`
        SELECT id, slug, price, status FROM "Course" WHERE id = ${courseId} FOR UPDATE
      `;
      const course = courses[0];
      if (!course || course.status !== "PUBLISHED") return { error: "Course not found.", status: 404 } as const;
      if (course.price !== 0) return { error: "This course requires payment.", status: 400 } as const;
      const existing = await tx.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId } },
        select: { id: true, status: true, expiresAt: true },
      });
      if (existing && (existing.status !== "ACTIVE" || (existing.expiresAt && existing.expiresAt <= new Date()))) return { error: "Please contact support about your course access.", status: 403 } as const;
      const enrollment = existing ?? await tx.enrollment.create({ data: { userId: user.id, courseId, status: "ACTIVE", source: "LEGACY", grantNote: "Free course self-enrollment" }, select: { id: true } });
      return { slug: course.slug, enrollmentId: enrollment.id } as const;
    });
    if (result.error !== undefined) return errorResponse(result.error, result.status);
    await ensureEnrollmentAccessCode(result.enrollmentId);
    return NextResponse.json({ success: true, data: { slug: result.slug } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("Enrollment is already being processed. Please try again.", 409);
    }
    console.error("Free course enrollment failed:", error);
    return errorResponse("Could not enroll in this course. Please try again.", 500);
  }
}
