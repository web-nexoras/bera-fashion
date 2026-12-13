"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Menu, Moon, Search, Sun } from "lucide-react";
import { ADMIN_SIDEBAR_TOGGLE } from "./AdminSidebar";
import { ProfileMenu } from "@/components/shared/profile-menu";
import { useTheme } from "@/components/shared/theme-provider";

const ROUTE_TITLES = {
  "/admin": "Dashboard",
  "/admin/reports": "Dashboard / Reports",
  "/admin/orders": "Commerce / Orders",
  "/admin/products": "Catalog / Products",
  "/admin/products/new": "Catalog / New Product",
  "/admin/categories": "Catalog / Categories",
  "/admin/brands": "Catalog / Brands",
  "/admin/inventory": "Catalog / Inventory",
  "/admin/coupons": "Commerce / Coupons",
  "/admin/customers": "Customers",
  "/admin/returns": "Commerce / Returns",
  "/admin/transactions": "Billing / Transactions",
  "/admin/settings": "Settings",
  "/dashboard/settings/profile": "Settings / Profile",
};

function resolveBreadcrumb(pathname) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.startsWith("/admin/products/")) return "Catalog / Edit Product";
  return "Dashboard";
}

export function AdminTopbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState("");
  const toggleSidebar = () => window.dispatchEvent(new Event(ADMIN_SIDEBAR_TOGGLE));

  const onSearch = (event) => {
    event.preventDefault();
    const term = search.trim();
    if (!term) return;
    router.push(`/admin/orders?search=${encodeURIComponent(term)}`);
    setSearch("");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/90 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-900/90">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          aria-label="Toggle navigation"
          onClick={toggleSidebar}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-600 transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-200 lg:hidden"
        >
          <Menu className="size-5" />
        </button>

        <p className="hidden truncate text-sm font-semibold text-ink-800 dark:text-ink-100 md:block">
          {resolveBreadcrumb(pathname)}
        </p>

        <form onSubmit={onSearch} className="relative ml-auto max-w-sm flex-1 sm:max-w-xs md:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search orders, products, customers…"
            aria-label="Search workspace"
            className="h-10 w-full rounded-xl border border-ink-200 bg-ink-50/60 pl-10 pr-4 text-sm text-ink-800 outline-none transition-colors placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100"
          />
        </form>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/admin/orders"
            aria-label="Notifications"
            className="flex size-9 items-center justify-center rounded-xl text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            <Bell className="size-4" />
          </Link>
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={toggleTheme}
            className="flex size-9 items-center justify-center rounded-xl text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            {theme === "dark" ? <Sun className="size-4 text-[#C9A24B]" /> : <Moon className="size-4" />}
          </button>
          <ProfileMenu size="sm" />
        </div>
      </div>
    </header>
  );
}
