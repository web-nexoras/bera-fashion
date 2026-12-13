"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Menu, Moon, Search, Sun } from "lucide-react";
import { ProfileMenu } from "@/components/shared/profile-menu";
import { useTheme } from "@/components/shared/theme-provider";
import { ACCOUNT_SIDEBAR_TOGGLE } from "../data/userDashboardNav";

const ACCOUNT_TITLES = {
  "/account": "Overview",
  "/account/profile": "Settings / Profile",
  "/dashboard/settings/profile": "Settings / Profile",
  "/account/addresses": "Addresses",
  "/account/orders": "Orders",
  "/account/returns": "Returns",
  "/account/transactions": "Billing",
  "/account/settings": "Settings",
};

function resolveAccountBreadcrumb(pathname) {
  if (ACCOUNT_TITLES[pathname]) return ACCOUNT_TITLES[pathname];
  if (pathname.startsWith("/account/orders/")) return "Orders / Details";
  return "Account";
}

export function AccountTopbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState("");

  const onSearch = (event) => {
    event.preventDefault();
    const term = search.trim();
    if (!term) return;
    router.push(`/products?search=${encodeURIComponent(term)}`);
    setSearch("");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/90 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-900/90">
      <div className="container-x flex h-16 items-center gap-3">
        <button
          type="button"
          aria-label="Open account navigation"
          onClick={() => window.dispatchEvent(new Event(ACCOUNT_SIDEBAR_TOGGLE))}
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-ink-200 text-ink-600 transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-ink-700 dark:text-ink-200 lg:hidden"
        >
          <Menu className="size-5" />
        </button>

        <p className="hidden truncate text-sm font-semibold text-ink-800 dark:text-ink-100 sm:block">
          {resolveAccountBreadcrumb(pathname)}
        </p>

        <form onSubmit={onSearch} className="relative ml-auto max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products…"
            aria-label="Search store"
            className="h-9 w-full rounded-xl border border-ink-200 bg-ink-50/60 pl-9 pr-3 text-sm text-ink-800 outline-none transition-colors placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100"
          />
        </form>

        <div className="flex items-center gap-1.5">
          <Link
            href="/account/orders"
            aria-label="Notifications"
            className="flex size-9 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            <Bell className="size-4" />
          </Link>
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={toggleTheme}
            className="flex size-9 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            {theme === "dark" ? <Sun className="size-4 text-[#C9A24B]" /> : <Moon className="size-4" />}
          </button>
          <ProfileMenu size="sm" />
        </div>
      </div>
    </header>
  );
}
