import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/api/session";
import { requireUser } from "@/lib/auth";

export default async function DashboardSettingsRedirectPage() {
  const session = await requireUser("/dashboard/settings/profile");
  redirect(isAdmin(session.user) ? "/admin/settings" : "/account/settings");
}
