import { createHash } from "node:crypto";
import { z } from "zod";

import { ADMIN_PERMISSIONS, type AdminPermission } from "@/lib/admin/permissions";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const uploadPurposeSchema = z.enum([
  "course-thumbnail",
  "instructor-avatar",
  "instructor-cover",
  "testimonial-avatar",
  "exam-banner",
  "exam-question-image",
  "quiz-question-image",
]);

export type UploadPurpose = z.infer<typeof uploadPurposeSchema>;

export const uploadConfig: Record<
  UploadPurpose,
  { folder: string; permission: AdminPermission }
> = {
  "course-thumbnail": {
    folder: "broad-academy/course-thumbnails",
    permission: ADMIN_PERMISSIONS.COURSES,
  },
  "instructor-avatar": {
    folder: "broad-academy/instructor-avatars",
    permission: ADMIN_PERMISSIONS.INSTRUCTORS,
  },
  "instructor-cover": {
    folder: "broad-academy/instructor-covers",
    permission: ADMIN_PERMISSIONS.INSTRUCTORS,
  },
  "testimonial-avatar": {
    folder: "broad-academy/testimonial-avatars",
    permission: ADMIN_PERMISSIONS.TESTIMONIALS,
  },
  "exam-banner": {
    folder: "broad-academy/exam-banners",
    permission: ADMIN_PERMISSIONS.EXAMS,
  },
  "exam-question-image": {
    folder: "broad-academy/exam-question-images",
    permission: ADMIN_PERMISSIONS.EXAMS,
  },
  "quiz-question-image": {
    folder: "broad-academy/quiz-question-images",
    permission: ADMIN_PERMISSIONS.CONTENT,
  },
};

export function createCloudinaryUploadSignature(purpose: UploadPurpose) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  const folder = uploadConfig[purpose].folder;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  return { cloudName, apiKey, timestamp, folder, signature };
}
