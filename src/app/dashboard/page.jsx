import { redirect } from "next/navigation";
import { isStaffOrAdmin } from "@/lib/api/session";
import { requireUser } from "@/lib/auth";

export default async function DashboardIndexPage() {
  const session = await requireUser("/dashboard/settings/profile");
  redirect(isStaffOrAdmin(session.user) ? "/admin" : "/account");
}
