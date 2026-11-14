import AboutEditor from "@/components/Admin/AboutEditor";
import { getAboutSections } from "@/lib/about/data";
import { requireStaff } from "@/lib/admin/guard";
import { ADMIN_PERMISSIONS } from "@/lib/admin/permissions";

export default async function AdminAboutPage() {
  await requireStaff(ADMIN_PERMISSIONS.INSTRUCTORS);
  return <AboutEditor initialSections={await getAboutSections()} />;
}
