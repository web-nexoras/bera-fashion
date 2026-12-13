"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { useTheme } from "@/components/shared/theme-provider";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";

export function ProfileMenu({
  size = "sm",
  showName = false,
  align = "right",
  className,
}) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const items = Array.from(
          containerRef.current?.querySelectorAll('[role="menuitem"]') ?? [],
        );
        if (!items.length) return;
        event.preventDefault();
        const currentIndex = items.indexOf(document.activeElement);
        const nextIndex =
          event.key === "ArrowDown"
            ? (currentIndex + 1) % items.length
            : (currentIndex - 1 + items.length) % items.length;
        items[nextIndex]?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const isAdmin = user.role === "admin";
  const handleLogout = async () => {
    setOpen(false);
    await logout();
    toast.success("You've been signed out");
    router.replace("/");
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Open profile menu"
        onClick={() => setOpen((current) => !current)}
        className="group inline-flex items-center gap-2 rounded-full p-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]"
      >
        <UserAvatar src={user.avatar} name={user.name} size={size} online />
        {showName && (
          <span className="hidden items-center gap-1.5 text-left sm:inline-flex">
            <span className="max-w-[120px] truncate text-xs font-semibold text-ink-800 dark:text-ink-100">
              {user.name}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 text-ink-400 transition-transform duration-200",
                open && "rotate-180 text-[#800000]",
              )}
            />
          </span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account menu"
          className={cn(
            "absolute top-full z-50 mt-2.5 w-[min(19rem,calc(100vw-1.5rem))] origin-top-right overflow-hidden rounded-2xl border border-ink-200/80 bg-white shadow-lift transition-all duration-150 animate-fade-up dark:border-ink-700 dark:bg-ink-900",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          <div className="flex items-center gap-3.5 border-b border-ink-100 bg-gradient-to-br from-brand-50/70 via-white to-gold-100/30 p-4 dark:border-ink-800 dark:from-brand-950/50 dark:via-ink-900 dark:to-ink-900">
            <UserAvatar src={user.avatar} name={user.name} size="lg" online />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink-900 dark:text-white">
                {user.name}
              </p>
              <p className="truncate text-xs text-ink-500 dark:text-ink-300">
                {user.email}
              </p>
              <span className="mt-1.5 inline-flex items-center rounded-full border border-[#C9A24B]/40 bg-[#800000]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#800000] dark:bg-[#800000]/30 dark:text-gold-300">
                {isAdmin ? "Admin" : "Member"}
              </span>
            </div>
          </div>

          <div className="p-1.5 text-sm">
            {isAdmin && (
              <Link
                href="/admin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
              >
                <LayoutDashboard className="size-4 text-[#800000] dark:text-gold-300" />
                Admin Console
              </Link>
            )}
            <Link
              href="/account/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
            >
              <UserIcon className="size-4 text-ink-400" />
              My Profile
            </Link>
            <Link
              href="/account/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
            >
              <Settings className="size-4 text-ink-400" />
              Account Settings
            </Link>
            <Link
              href="/account/transactions"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
            >
              <CreditCard className="size-4 text-ink-400" />
              Billing
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={toggleTheme}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
            >
              <span className="flex items-center gap-2.5">
                {theme === "dark" ? (
                  <Sun className="size-4 text-[#C9A24B]" />
                ) : (
                  <Moon className="size-4 text-ink-400" />
                )}
                Theme
              </span>
              <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-ink-600 dark:bg-ink-800 dark:text-ink-200">
                {theme}
              </span>
            </button>
            <Link
              href="/contact"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-ink-700 transition-colors hover:bg-brand-50 hover:text-[#800000] focus:bg-brand-50 focus:outline-none dark:text-ink-200 dark:hover:bg-ink-800"
            >
              <HelpCircle className="size-4 text-ink-400" />
              Help
            </Link>

            <div className="my-1.5 border-t border-ink-100 dark:border-ink-800" />

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-red-600 transition-colors hover:bg-red-50 focus:bg-red-50 focus:outline-none dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="size-4" />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
