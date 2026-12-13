"use client";

import { useState } from "react";
import { cn, initials } from "@/lib/utils";

const sizeMap = {
  sm: {
    box: "size-8 text-xs",
    dot: "size-2.5 right-0 bottom-0 border-2",
  },
  md: {
    box: "size-10 text-sm",
    dot: "size-3 -right-0.5 -bottom-0.5 border-2",
  },
  lg: {
    box: "size-16 text-lg",
    dot: "size-3.5 right-0.5 bottom-0.5 border-2",
  },
  xl: {
    box: "size-24 text-2xl",
    dot: "size-4 right-1 bottom-1 border-2",
  },
};

export function UserAvatar({
  src,
  name = "User",
  size = "md",
  online = true,
  showStatus = true,
  className,
  alt,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [trackedSrc, setTrackedSrc] = useState(src);
  if (trackedSrc !== src) {
    setTrackedSrc(src);
    setImgFailed(false);
  }

  const sizing = sizeMap[size] ?? sizeMap.md;
  const hasImage = Boolean(src) && !imgFailed;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none transition-shadow duration-200",
        "ring-2 ring-[#800000] hover:shadow-[0_0_14px_rgba(201,162,75,0.65)]",
        sizing.box,
        className,
      )}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary avatar data URLs & Cloudinary uploads
        <img
          src={src}
          alt={alt ?? name}
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <span
          aria-label={name}
          className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-[#800000] via-[#6b0000] to-[#4a0000] font-bold tracking-wide text-white"
        >
          {initials(name)}
        </span>
      )}
      {showStatus && (
        <span
          aria-label={online ? "Online" : "Offline"}
          className={cn(
            "absolute rounded-full border-white dark:border-ink-900",
            online ? "bg-emerald-500" : "bg-ink-300",
            sizing.dot,
          )}
        />
      )}
    </span>
  );
}
