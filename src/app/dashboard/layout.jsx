import { AdminSidebar } from "@/features/admin-dashboard/components/AdminSidebar";
import { AdminTopbar } from "@/features/admin-dashboard/components/AdminTopbar";
import { AccountSidebar } from "@/features/user-dashboard/components/AccountSidebar";
import { AccountTopbar } from "@/features/user-dashboard/components/AccountTopbar";
import { isStaffOrAdmin } from "@/lib/api/session";
import { requireUser } from "@/lib/auth";

export const metadata = {
  title: "Profile",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }) {
  const session = await requireUser("/dashboard/settings/profile");

  if (isStaffOrAdmin(session.user)) {
    return (
      <div className="min-h-screen bg-canvas">
        <AdminSidebar />
        <div className="min-h-screen lg:pl-[268px]">
          <AdminTopbar />
          <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="lg:flex">
        <AccountSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AccountTopbar />
          <main className="container-x w-full min-w-0 flex-1 py-6 sm:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
