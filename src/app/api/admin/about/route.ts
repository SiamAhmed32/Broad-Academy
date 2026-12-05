import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { aboutSectionsSchema, founderPortrait } from "@/lib/about/content";
import { requireStaffApi } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { errorResponse } from "@/lib/auth/response";
import { isTrustedOrigin } from "@/lib/auth/security";
import { db } from "@/lib/db";
import { isManagedCloudinaryImage } from "@/lib/media/images";

export async function PUT(request: NextRequest) {
  if (!isTrustedOrigin(request)) return errorResponse("Request origin could not be verified.", 403);
  const { error } = await requireStaffApi(ADMIN_PERMISSIONS.INSTRUCTORS);
  if (error) return error;

  const parsed = aboutSectionsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("Check the section and profile fields before saving.", 422);
  if (parsed.data.some((section) => section.cards.some(
    (card) => card.photo && card.photo !== founderPortrait && !isManagedCloudinaryImage(card.photo),
  ))) return errorResponse("Upload profile photos using the image picker.", 422);

  const sections = parsed.data.map((section) => ({
    ...section,
    cards: section.cards.map((card) => ({ ...card, links: card.links ?? [] })),
  }));
  await db.aboutPageContent.upsert({
    where: { id: "about" },
    create: { id: "about", sections },
    update: { sections },
  });
  revalidateTag("about-content", { expire: 0 });
  revalidatePath("/about");
  revalidatePath("/admin/about");
  return NextResponse.json({ success: true });
}
