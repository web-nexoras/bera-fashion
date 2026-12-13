import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/api/session";
import { requireUser } from "@/lib/auth";

export default async function DashboardIndexPage() {
  const session = await requireUser("/dashboard/settings/profile");
  redirect(isAdmin(session.user) ? "/admin" : "/account");
}
