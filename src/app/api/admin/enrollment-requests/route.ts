import { after, NextRequest, NextResponse } from "next/server";

import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { requireStaffApi } from "@/lib/admin/guard";
import { paginate, paginationMeta } from "@/lib/admin/utils";
import { adminListQuerySchema } from "@/lib/admin/validation";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";
import { db } from "@/lib/db";
import { enrollmentReviewSchema } from "@/lib/enrollments/validation";
import { ensureEnrollmentAccessCode } from "@/lib/enrollments/access-code";
import { sendEnrollmentDecisionEmail } from "@/lib/enrollments/email";
import { ensureStudentId } from "@/lib/students/id";
import { sscBatchFromClass } from "@/lib/students/ssc-batch";
import { createUserNotification } from "@/lib/notifications/service";

const enrollmentRequestDetailInclude = {
  user: {
    select: { id: true, fullName: true, email: true, phone: true },
  },
  course: { select: { id: true, title: true, slug: true, price: true } },
  reviewedBy: { select: { fullName: true } },
} as const;

export async function GET(request: NextRequest) {
  const { error } = await requireStaffApi(ADMIN_PERMISSIONS.ENROLLMENTS);
  if (error) return error;

  const parsed = adminListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  if (!parsed.success) return errorResponse("Invalid query.", 422);

  const { search, status, courseId, id, page, limit } = parsed.data;
  const where = id
    ? { id }
    : {
        ...(status
          ? {
              status: status as
                | "PENDING"
                | "REVIEWING"
                | "APPROVED"
                | "REJECTED"
                | "CANCELLED",
            }
          : {}),
        ...(courseId ? { courseId } : {}),
        ...(search
          ? {
              OR: [
                { user: { fullName: { contains: search, mode: "insensitive" as const } } },
                { user: { email: { contains: search, mode: "insensitive" as const } } },
                { course: { title: { contains: search, mode: "insensitive" as const } } },
                { bkashTransactionId: { contains: search, mode: "insensitive" as const } },
                { studentPhone: { contains: search, mode: "insensitive" as const } },
                { guardianPhone: { contains: search, mode: "insensitive" as const } },
                { bkashSenderNumber: { contains: search, mode: "insensitive" as const } },
              ],
            }
          : {}),
      };

  const { skip, take } = paginate(page, limit);
  const [requests, total] = await Promise.all([
    db.enrollmentRequest.findMany({
      where,
      include: enrollmentRequestDetailInclude,
      orderBy: { submittedAt: "desc" },
      skip,
      take,
    }),
    db.enrollmentRequest.count({ where }),
  ]);

  return NextResponse.json(
    {
      success: true,
      data: { requests, pagination: paginationMeta(total, page, limit) },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function sendDecisionEmail(request: {
  id: string;
  user: { fullName: string; email: string };
  course: { title: string; slug: string };
}, reviewNote: string | null, kind: "approved" | "withdrawn" | "rejected") {
  const approved = kind === "approved";
  try {
    const receipt = await sendEnrollmentDecisionEmail({
      studentName: request.user.fullName,
      studentEmail: request.user.email,
      courseTitle: request.course.title,
      courseSlug: request.course.slug,
      approved,
      withdrawn: kind === "withdrawn",
      reviewNote: approved ? null : reviewNote,
    });
    console.info("Enrollment email accepted by SMTP.", { enrollmentRequestId: request.id, messageId: receipt.messageId, kind });
    return receipt;
  } catch (error) {
    const failure = error as { code?: string; responseCode?: number } | null;
    console.error("Enrollment decision email failed.", {
      enrollmentRequestId: request.id,
      kind,
      code: failure?.code,
      responseCode: failure?.responseCode,
    });
    return null;
  }
}

export async function PATCH(request: NextRequest) {
  if (!isTrustedOrigin(request)) {
    return errorResponse("Request origin could not be verified.", 403);
  }

  const { user, error } = await requireStaffApi(ADMIN_PERMISSIONS.ENROLLMENTS);
  if (error || !user) return error!;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.");
  }

  const parsed = enrollmentReviewSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      "Please review the decision details.",
      422,
      parsed.error.flatten().fieldErrors,
    );
  }

  const requestRecord = await db.enrollmentRequest.findUnique({
    where: { id: parsed.data.id },
    select: {
      id: true,
      userId: true,
      courseId: true,
      status: true,
      classLevel: true,
      reviewedAt: true,
      reviewNote: true,
      user: { select: { fullName: true, email: true, studentId: true } },
      course: { select: { title: true, slug: true } },
    },
  });
  if (!requestRecord) return errorResponse("Enrollment request not found.", 404);
  if (
    parsed.data.action === "RESEND_WITHDRAWAL_EMAIL" ||
    parsed.data.action === "RESEND_APPROVAL_EMAIL" ||
    parsed.data.action === "RESEND_REJECTION_EMAIL"
  ) {
    const kind =
      parsed.data.action === "RESEND_APPROVAL_EMAIL"
        ? "approved"
        : parsed.data.action === "RESEND_REJECTION_EMAIL"
          ? "rejected"
          : "withdrawn";
    const allowed =
      kind === "approved"
        ? requestRecord.status === "APPROVED"
        : kind === "rejected"
          ? requestRecord.status === "REJECTED"
          : requestRecord.status === "REVIEWING" && Boolean(requestRecord.reviewedAt) && Boolean(requestRecord.reviewNote);
    if (!allowed) {
      return errorResponse("This request status does not allow that email to be resent.", 409);
    }
    const receipt = await sendDecisionEmail(requestRecord, requestRecord.reviewNote, kind);
    if (!receipt) {
      return errorResponse("Could not resend the email. Please try again.", 502);
    }
    const label = kind === "approved" ? "Approval" : kind === "rejected" ? "Rejection" : "Withdrawal";
    return NextResponse.json({
      success: true,
      message: `${label} email submitted for delivery.`,
    });
  }

  if (parsed.data.action === "UNAPPROVE") {
    const { reviewNote } = parsed.data;
    const updatedRequest = await db.$transaction(async (tx) => {
      const changed = await tx.enrollmentRequest.updateMany({
        where: { id: requestRecord.id, status: "APPROVED" },
        data: { status: "REVIEWING", reviewedById: user.id, reviewNote, reviewedAt: new Date() },
      });
      if (!changed.count) return null;

      await tx.enrollment.updateMany({
        where: { userId: requestRecord.userId, courseId: requestRecord.courseId, status: "ACTIVE" },
        data: { status: "CANCELLED" },
      });

      return tx.enrollmentRequest.findUniqueOrThrow({
        where: { id: requestRecord.id },
        include: enrollmentRequestDetailInclude,
      });
    });

    if (!updatedRequest) return errorResponse("Only an approved request can be unapproved.", 409);

    after(() =>
      createUserNotification({
        userId: requestRecord.userId,
        title: "Course access withdrawn",
        content: `Your access to "${requestRecord.course.title}" has been removed while we review your enrollment. Reason: ${reviewNote}`,
        type: "ENROLLMENT_APPROVAL_WITHDRAWN",
        category: "ALERT",
        link: "/dashboard?tab=enrollments",
      }).catch(() => {
        console.error("Enrollment withdrawal notification failed.", { enrollmentRequestId: requestRecord.id });
      }),
    );

    const receipt = await sendDecisionEmail(requestRecord, reviewNote, "withdrawn");
    return NextResponse.json({
      success: true,
      data: { ...updatedRequest, decisionEmailAccepted: Boolean(receipt) },
      message: receipt
        ? "Course access removed. Withdrawal email submitted for delivery."
        : "Course access removed. The email could not be sent. Use Resend withdrawal email to try again.",
    });
  }

  if (!["PENDING", "REVIEWING"].includes(requestRecord.status)) {
    return errorResponse(
      `This request is already ${requestRecord.status.toLowerCase()} and cannot be reviewed again.`,
      409,
    );
  }

  if (parsed.data.action === "REVIEWING") {
    const claimed = await db.enrollmentRequest.updateMany({
      where: { id: requestRecord.id, status: "PENDING" },
      data: {
        status: "REVIEWING",
        reviewedById: user.id,
        reviewNote: parsed.data.reviewNote,
        reviewedAt: null,
      },
    });
    if (claimed.count === 0) {
      return errorResponse(
        "This payment request is already being reviewed. Refresh to see the latest reviewer.",
        409,
      );
    }

    const updatedRequest = await db.enrollmentRequest.findUniqueOrThrow({
      where: { id: requestRecord.id },
      include: enrollmentRequestDetailInclude,
    });
    return NextResponse.json({ success: true, data: updatedRequest });
  }

  if (parsed.data.action === "APPROVE") {
    const enrolledAt = new Date();
    const result = await db.$transaction(async (tx) => {
      const changed = await tx.enrollmentRequest.updateMany({
        where: { id: requestRecord.id, status: { in: ["PENDING", "REVIEWING"] } },
        data: {
          status: "APPROVED",
          reviewedById: user.id,
          reviewNote: parsed.data.reviewNote,
          reviewedAt: enrolledAt,
        },
      });
      if (!changed.count) return null;
      const enrollment = await tx.enrollment.upsert({
        where: {
          userId_courseId: {
            userId: requestRecord.userId,
            courseId: requestRecord.courseId,
          },
        },
        update: {
          status: "ACTIVE",
          source: "MANUAL_PAYMENT",
          grantedById: user.id,
          grantNote: parsed.data.reviewNote,
          grantedAt: enrolledAt,
          enrolledAt,
          expiresAt: null,
          completedAt: null,
        },
        create: {
          userId: requestRecord.userId,
          courseId: requestRecord.courseId,
          status: "ACTIVE",
          source: "MANUAL_PAYMENT",
          grantedById: user.id,
          grantNote: parsed.data.reviewNote,
          grantedAt: enrolledAt,
        },
      });

      const studentId = await ensureStudentId(tx, requestRecord.userId, enrolledAt);

      const student = await tx.user.findUnique({
        where: { id: requestRecord.userId },
        select: { sscBatch: true },
      });
      await tx.user.update({
        where: { id: requestRecord.userId },
        data: {
          classLevel: requestRecord.classLevel,
          // Keep a batch an admin already set; otherwise derive it from the class.
          ...(student?.sscBatch
            ? {}
            : { sscBatch: sscBatchFromClass(requestRecord.classLevel, enrolledAt) }),
        },
      });

      return { enrollment, studentId };
    });
    if (!result) return errorResponse("The request status has changed. Refresh and try again.", 409);
    void ensureEnrollmentAccessCode(result.enrollment.id).catch(() => undefined);
    void createUserNotification({
      userId: requestRecord.userId,
      title: "Enrollment approved",
      content: `Your payment for "${requestRecord.course.title}" was verified. You can start learning now.`,
      type: "ENROLLMENT_APPROVED",
      category: "ALERT",
      link: `/learn/${requestRecord.course.slug}`,
    }).catch(() => undefined);

    if (!requestRecord.user.studentId && result.studentId) {
      void createUserNotification({
        userId: requestRecord.userId,
        title: "Your student ID is ready",
        content: `Your Broad Academy student ID is ${result.studentId}. Find it anytime in your dashboard profile.`,
        type: "STUDENT_ID_ASSIGNED",
        category: "UPDATE",
        link: "/dashboard?tab=profile",
      }).catch(() => undefined);
    }

    const updatedRequest = await db.enrollmentRequest.findUniqueOrThrow({
      where: { id: requestRecord.id },
      include: enrollmentRequestDetailInclude,
    });
    const receipt = await sendDecisionEmail(requestRecord, null, "approved");
    return NextResponse.json({
      success: true,
      data: { ...updatedRequest, decisionEmailAccepted: Boolean(receipt) },
      message: receipt
        ? "Course access activated. Approval email submitted for delivery."
        : "Course access activated. The email could not be sent. Use Resend approval email to try again.",
      enrollment: result.enrollment,
    });
  }

  const result = await db.enrollmentRequest.updateMany({
    where: { id: requestRecord.id, status: { in: ["PENDING", "REVIEWING"] } },
    data: {
      status: "REJECTED",
      reviewedById: user.id,
      reviewNote: parsed.data.reviewNote,
      reviewedAt: new Date(),
    },
  });
  if (!result.count) return errorResponse("The request status has changed. Refresh and try again.", 409);
  const rejectionNote = parsed.data.reviewNote?.trim();
  void createUserNotification({
    userId: requestRecord.userId,
    title: "Enrollment not approved",
    content: rejectionNote
      ? `Your enrollment for "${requestRecord.course.title}" was not approved. Note: ${rejectionNote}`
      : `Your enrollment for "${requestRecord.course.title}" was not approved. You can review and resubmit.`,
    type: "ENROLLMENT_REJECTED",
    category: "ALERT",
    link: `/courses/${requestRecord.course.slug}`,
  }).catch(() => undefined);

  const updatedRequest = await db.enrollmentRequest.findUniqueOrThrow({
    where: { id: requestRecord.id },
    include: enrollmentRequestDetailInclude,
  });
  const receipt = await sendDecisionEmail(requestRecord, parsed.data.reviewNote, "rejected");
  return NextResponse.json({
    success: true,
    data: { ...updatedRequest, decisionEmailAccepted: Boolean(receipt) },
    message: receipt
      ? "Request rejected. Rejection email submitted for delivery."
      : "Request rejected. The email could not be sent. Use Resend rejection email to try again.",
  });
}
