import { NextRequest, NextResponse } from "next/server";

import { requireStaffApi } from "@/lib/admin/guard";
import { hasAdminPermission } from "@/lib/admin/permissions";
import {
  createCloudinaryUploadSignature,
  uploadConfig,
  uploadPurposeSchema,
} from "@/lib/admin/uploads";
import { errorResponse } from "@/lib/auth/response";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { user, error } = await requireStaffApi();
  if (error || !user) return error!;

  const parsedPurpose = uploadPurposeSchema.safeParse(
    request.nextUrl.searchParams.get("purpose"),
  );
  if (!parsedPurpose.success) {
    return errorResponse("Invalid image destination.", 422);
  }

  const purpose = parsedPurpose.data;
  if (!hasAdminPermission(user, uploadConfig[purpose].permission)) {
    return errorResponse("You do not have permission to upload this image.", 403);
  }

  const signed = createCloudinaryUploadSignature(purpose);
  if (!signed) {
    return errorResponse("Image storage is not configured.", 503);
  }

  return NextResponse.json(
    { success: true, data: signed },
    { headers: { "Cache-Control": "no-store" } },
  );
}
