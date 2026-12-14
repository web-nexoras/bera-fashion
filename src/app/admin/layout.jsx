import { AdminSidebar } from "@/features/admin-dashboard/components/AdminSidebar";
import { AdminTopbar } from "@/features/admin-dashboard/components/AdminTopbar";
import { AdminOrderBadgeWatcher } from "@/features/admin-dashboard/components/AdminOrderBadgeWatcher";
import { requireAdmin } from "@/lib/auth";
export const metadata = {
    title: { absolute: "BERA Admin" },
    robots: { index: false, follow: false },
};
export default async function AdminLayout({ children }) {
    await requireAdmin("/admin");
    return (<div className="min-h-screen bg-canvas">
      <AdminOrderBadgeWatcher />
      <AdminSidebar />
      <div className="min-h-screen lg:pl-[268px]">
        <AdminTopbar />
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>);
}
