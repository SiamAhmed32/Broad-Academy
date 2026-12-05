import { NextRequest, NextResponse } from "next/server";

import { requireStaffApi } from "@/lib/admin/guard";
import { hasAdminPermission } from "@/lib/admin/permissions";
import {
  ALLOWED_IMAGE_TYPES,
  createCloudinaryUploadSignature,
  MAX_IMAGE_BYTES,
  uploadConfig,
  uploadPurposeSchema,
} from "@/lib/admin/uploads";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";

export const runtime = "nodejs";

const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 512 * 1024;

function hasValidImageSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mimeType === "image/png") {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return png.every((byte, index) => bytes[index] === byte);
  }

  if (mimeType === "image/webp") {
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }

  return false;
}

function safeFileName(name: string) {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, 100);
  return cleaned || "image";
}

export async function POST(request: NextRequest) {
  if (!isTrustedOrigin(request)) {
    return errorResponse("Request origin could not be verified.", 403);
  }

  const { user, error } = await requireStaffApi();
  if (error || !user) return error!;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return errorResponse("Image must be 5 MB or smaller.", 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Invalid upload request.", 400);
  }

  const parsedPurpose = uploadPurposeSchema.safeParse(formData.get("purpose"));
  if (!parsedPurpose.success) {
    return errorResponse("Invalid image destination.", 422);
  }

  const config = uploadConfig[parsedPurpose.data];
  if (!hasAdminPermission(user, config.permission)) {
    return errorResponse("You do not have permission to upload this image.", 403);
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return errorResponse("Choose an image to upload.", 422);
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return errorResponse("Image must be between 1 byte and 5 MB.", 422);
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return errorResponse("Only JPG, PNG, and WebP images are allowed.", 422);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasValidImageSignature(bytes, file.type)) {
    return errorResponse("The selected file is not a valid image.", 422);
  }

  const signed = createCloudinaryUploadSignature(parsedPurpose.data);
  if (!signed) {
    return errorResponse("Image storage is not configured.", 503);
  }

  const cloudinaryForm = new FormData();
  cloudinaryForm.append("file", new Blob([bytes], { type: file.type }), safeFileName(file.name));
  cloudinaryForm.append("api_key", signed.apiKey);
  cloudinaryForm.append("timestamp", String(signed.timestamp));
  cloudinaryForm.append("folder", signed.folder);
  cloudinaryForm.append("signature", signed.signature);

  let uploadResponse: Response;
  try {
    uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`,
      {
        method: "POST",
        body: cloudinaryForm,
        cache: "no-store",
      },
    );
  } catch {
    return errorResponse("Image storage is temporarily unavailable.", 502);
  }

  const result = (await uploadResponse.json().catch(() => null)) as {
    secure_url?: string;
    public_id?: string;
    width?: number;
    height?: number;
    bytes?: number;
  } | null;

  if (
    !uploadResponse.ok ||
    !result?.secure_url ||
    !result.public_id ||
    !result.secure_url.startsWith(`https://res.cloudinary.com/${signed.cloudName}/`)
  ) {
    return errorResponse("The image could not be uploaded. Please try again.", 502);
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
