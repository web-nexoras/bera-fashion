import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Brand wordmark + luxury boutique monogram emblem for BERA FASHION.
 * Supports compact mark mode and light/dark header contexts.
 */
export function Logo({ href = "/", compact = false, light = false, className }) {
  const strokeMain = light ? "#fdf4f6" : "#8c2d4c";
  const strokeAccent = light ? "#e8c888" : "#c6974b";
  const textPrimary = light ? "text-white" : "text-ink-900";
  const textSub = light ? "text-brand-100/80" : "text-brand-700/80";

  const content = (
    <span className={cn("group inline-flex items-center gap-2 select-none sm:gap-3", className)}>
      <span
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ease-out group-hover:scale-105 sm:h-10 sm:w-10",
          light
            ? "bg-white/10 ring-1 ring-white/25 backdrop-blur-sm"
            : "bg-gradient-to-br from-brand-50 via-white to-brand-100/70 ring-1 ring-brand-200/80 shadow-[0_8px_20px_-10px_rgba(140,45,76,0.35)]"
        )}
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="h-5.5 w-5.5 sm:h-7 sm:w-7"
        >
          {/* Outer faceted boutique crest */}
          <path
            d="M20 3.5L33.5 11.25V28.75L20 36.5L6.5 28.75V11.25L20 3.5Z"
            stroke={strokeAccent}
            strokeWidth="1.25"
          />
          {/* Inner delicate arch */}
          <path
            d="M20 7.2L30.2 13.1V26.9L20 32.8L9.8 26.9V13.1L20 7.2Z"
            stroke={strokeMain}
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          {/* Sculpted luxury serif B monogram */}
          <path
            d="M15.2 13.2H21.2C23.6 13.2 25.1 14.4 25.1 16.4C25.1 18 24 19.1 22.3 19.5C24.4 19.9 25.8 21.2 25.8 23.2C25.8 25.5 24 26.9 21.2 26.9H15.2V13.2Z"
            stroke={strokeMain}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M17.4 13.4V26.7M17.4 19.7H21.8"
            stroke={strokeMain}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Crown atelier sparkle */}
          <circle cx="20" cy="10.2" r="1.1" fill={strokeAccent} />
        </svg>
      </span>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display text-base font-semibold tracking-[0.14em] transition-colors sm:text-[1.22rem] sm:tracking-[0.2em]",
              textPrimary
            )}
          >
            BERA
          </span>
          <span
            className={cn(
              "mt-1 hidden text-[9.5px] font-semibold uppercase tracking-[0.32em] sm:block",
              textSub
            )}
          >
            Fashion Atelier
          </span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} aria-label="BERA Fashion Atelier home" className="inline-flex items-center">
      {content}
    </Link>
  );
}
