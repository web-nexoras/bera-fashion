"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAdminQuery } from "@/features/admin-dashboard/api/adminQuery";
import { useAdminUnseenOrders } from "@/features/admin-dashboard/hooks/useAdminUnseenOrders";

function playNewOrderChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playNote = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    playNote(659.25, now, 0.14);
    playNote(880, now + 0.12, 0.22);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay / AudioContext restrictions cleanly.
  }
}

export function AdminOrderBadgeWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { unseenCount, badgeLabel, isSuccess } = useAdminUnseenOrders();
  const settingsQuery = useAdminQuery(["admin", "settings"], "admin/settings");
  const prevCountRef = useRef(null);

  const soundEnabled = settingsQuery.data?.newOrderSoundEnabled ?? true;

  // Update browser tab title dynamically with unseen order count across route transitions.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = badgeLabel ? `(${badgeLabel}) BERA Admin` : "BERA Admin";
  }, [badgeLabel, pathname]);

  // Announce new incoming orders via toast (+ optional subtle chime) without reload.
  useEffect(() => {
    if (!isSuccess) return;
    const previous = prevCountRef.current;
    prevCountRef.current = unseenCount;
    if (previous === null) return;

    if (unseenCount > previous) {
      const incoming = unseenCount - previous;
      toast.info(
        incoming === 1
          ? "New order received!"
          : `${incoming} new orders received!`,
        {
          action: {
            label: "View orders",
            onClick: () => router.push("/admin/orders"),
          },
        },
      );
      if (soundEnabled) {
        playNewOrderChime();
      }
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    }
  }, [isSuccess, unseenCount, soundEnabled, queryClient, router]);

  return null;
}
