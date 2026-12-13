"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { initiateOrderPayment } from "@/api/orders.js";
import { formatBDT } from "@/lib/utils";

const PAYMENT_CHANNELS = [
  "bKash",
  "Nagad",
  "Rocket",
  "Visa",
  "Mastercard",
  "DBBL Nexus",
];

function SSLCommerzPayModalBody({
  onClose,
  order,
  initialError = "",
  secondaryAction = null,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [gatewayUrl, setGatewayUrl] = useState("");

  const amountDue = Number(order.pricing?.total ?? 0);
  const itemCount = Array.isArray(order.items) ? order.items.length : 0;

  const startGatewayPayment = async () => {
    if (submitting || !order._id) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      const envelope = await initiateOrderPayment(order._id);
      const nextUrl = envelope?.data?.gatewayUrl;
      if (!envelope?.success || !nextUrl) {
        const msg =
          envelope?.message ||
          "Unable to connect to SSLCommerz payment gateway right now. Please try again.";
        setErrorMessage(msg);
        toast.error(msg);
        setSubmitting(false);
        return;
      }
      setGatewayUrl(nextUrl);
      toast.info("Redirecting to SSLCommerz payment gateway...");
      window.location.assign(nextUrl);
    } catch {
      const msg = "Could not reach payment service. Please try again.";
      setErrorMessage(msg);
      toast.error(msg);
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={() => {
        if (!submitting || gatewayUrl) onClose();
      }}
      title="Complete SSLCommerz Payment"
      description={`Order ${order.orderNumber || ""} — Pay securely via cards or mobile wallets.`}
      size="md"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-brand-200/70 bg-gradient-to-br from-brand-50/80 via-white to-amber-50/40 p-4 dark:border-brand-800/40 dark:from-brand-950/40 dark:via-ink-900 dark:to-ink-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                Order Reference
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink-900">
                {order.orderNumber || order._id}
              </p>
            </div>
            <Badge tone="brand" className="gap-1">
              <ShieldCheck className="size-3.5" /> SSLCommerz Verified
            </Badge>
          </div>

          <div className="mt-4 flex items-baseline justify-between border-t border-brand-200/60 pt-3 dark:border-ink-700">
            <span className="text-xs font-semibold text-ink-600">
              {itemCount > 0 ? `${itemCount} item${itemCount > 1 ? "s" : ""} · Total payable` : "Total payable"}
            </span>
            <span className="font-display text-2xl font-bold text-brand-700">
              {formatBDT(amountDue)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-3.5 dark:border-ink-700 dark:bg-ink-800/50">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-800">
            <CreditCard className="size-4 text-brand-700" />
            <span>Accepted payment channels</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {PAYMENT_CHANNELS.map((channel) => (
              <span
                key={channel}
                className="rounded-md border border-ink-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-700 dark:border-ink-600 dark:bg-ink-900 dark:text-ink-200"
              >
                {channel}
              </span>
            ))}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">Gateway connection could not be completed</p>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {gatewayUrl ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold">Payment session ready — redirecting…</p>
                <p className="mt-1 text-xs opacity-90">
                  If you are not redirected automatically within a few seconds, open the gateway directly below.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <a
                href={gatewayUrl}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-brand-800"
              >
                Open SSLCommerz Gateway <ExternalLink className="size-4" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 border-t border-ink-100 pt-4 dark:border-ink-800 sm:flex-row sm:items-center sm:justify-between">
            <div>{secondaryAction}</div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={onClose}
              >
                Close
              </Button>
              <Button
                type="button"
                size="lg"
                loading={submitting}
                onClick={() => void startGatewayPayment()}
              >
                {errorMessage ? (
                  <RefreshCw className="size-4" />
                ) : (
                  <Lock className="size-4" />
                )}
                {submitting
                  ? "Connecting to SSLCommerz…"
                  : errorMessage
                    ? `Retry SSLCommerz · ${formatBDT(amountDue)}`
                    : `Pay Now · ${formatBDT(amountDue)}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/**
 * Interactive SSLCommerz payment popup for pending/failed online orders.
 */
export function SSLCommerzPayModal({
  open,
  onClose,
  order,
  initialError = "",
  secondaryAction = null,
}) {
  if (!open || !order) return null;
  return (
    <SSLCommerzPayModalBody
      key={`${order._id || order.orderNumber || "order"}-${initialError}`}
      onClose={onClose}
      order={order}
      initialError={initialError}
      secondaryAction={secondaryAction}
    />
  );
}
