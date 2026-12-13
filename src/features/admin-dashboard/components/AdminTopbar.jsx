"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { ADMIN_SIDEBAR_TOGGLE } from "./AdminSidebar";
import { Badge } from "@/components/ui/badge";
import { ProfileMenu } from "@/components/shared/profile-menu";
export function AdminTopbar() {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const toggleSidebar = () => window.dispatchEvent(new Event(ADMIN_SIDEBAR_TOGGLE));
    const onSearch = (event) => {
        event.preventDefault();
        const term = search.trim();
        if (!term)
            return;
        router.push(`/admin/orders?search=${encodeURIComponent(term)}`);
        setSearch("");
    };
    return (<header className="sticky top-0 z-30 border-b border-ink-100 bg-white/90 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-900/90">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button aria-label="Toggle navigation" onClick={toggleSidebar} className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-600 transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-200 lg:hidden">
          <Menu className="size-5"/>
        </button>

        <form onSubmit={onSearch} className="relative hidden max-w-md flex-1 sm:block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"/>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search orders, products, customers…" aria-label="Search admin console" className="h-10 w-full rounded-xl border border-ink-200 bg-ink-50/60 pl-10 pr-4 text-sm text-ink-800 outline-none transition-colors placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100"/>
        </form>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Badge tone="brand" dot className="hidden sm:inline-flex">
            Admin
          </Badge>
          <ProfileMenu size="sm" showName />
        </div>
      </div>
    </header>);
}
