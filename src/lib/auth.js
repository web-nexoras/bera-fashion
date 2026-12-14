import "server-only";
import { redirect } from "next/navigation";
import { getSession, isAdmin, isOwner, isStaffOrAdmin } from "@/lib/api/session";
/** Server-side guards for protected layouts. */
export async function requireUser(returnTo = "/account") {
    const session = await getSession();
    if (!session || session.user.isBlocked)
        redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
    return session;
}
export async function requireAdmin(returnTo = "/admin") {
    const session = await getSession();
    if (!session || session.user.isBlocked)
        redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
    if (!isStaffOrAdmin(session.user) && !isAdmin(session.user))
        redirect("/account?error=forbidden");
    return session;
}
export async function requireOwner(returnTo = "/admin") {
    const session = await getSession();
    if (!session || session.user.isBlocked)
        redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
    if (!isOwner(session.user))
        redirect("/admin?error=owner_required");
    return session;
}
