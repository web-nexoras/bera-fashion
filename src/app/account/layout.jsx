import { AccountSidebar } from "@/features/user-dashboard/components/AccountSidebar";
import { AccountTopbar } from "@/features/user-dashboard/components/AccountTopbar";
import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/api/session";
export const metadata = {
    title: "My Account",
    robots: { index: false, follow: false },
};
export default async function AccountLayout({ children }) {
    const session = await requireUser("/account");
    if (isAdmin(session.user)) redirect("/admin");
    const initialUser = session.user;
    return (<div className="min-h-screen bg-canvas">
      <div className="lg:flex">
        <AccountSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AccountTopbar initialUser={{
            name: initialUser.name,
            email: initialUser.email,
            avatar: initialUser.avatar,
        }}/>
          <main className="container-x w-full min-w-0 flex-1 py-6 sm:py-8">{children}</main>
        </div>
      </div>
    </div>);
}
