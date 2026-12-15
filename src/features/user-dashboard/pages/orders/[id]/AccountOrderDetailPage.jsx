"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  EyeOff,
  MapPin,
  Package,
  Pencil,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/section-heading";
import { ManualPayModal } from "@/components/store/manual-pay-modal";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { cancelMyOrder, changeOrderPaymentMethod, correctManualTrxId, deleteMyCancelledOrder, getMyOrder, softHideMyOrder } from "@/api/orders.js";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orderStateMachine";
import { formatBDT, formatDateTime, safeImageSrc, titleCase } from "@/lib/utils";

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id ?? "";
  const isPaidReturn = searchParams.get("paid") === "1";
  const isNewlyPlaced = searchParams.get("placed") === "1";
  const shouldAutoOpenPay = searchParams.get("pay") === "1";
  const queryClient = useQueryClient();
  const { refresh: refreshCart } = useCart();
  const handledConfirmation = useRef(false);
  const [cancelling, setCancelling] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [switchingCod, setSwitchingCod] = useState(false);
  const [manualPayOpen, setManualPayOpen] = useState(null);
  const [correctingTrx, setCorrectingTrx] = useState(false);
  const [nextTrxId, setNextTrxId] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  useEffect(() => {
    if ((!isPaidReturn && !isNewlyPlaced) || handledConfirmation.current) return;
    handledConfirmation.current = true;
    void refreshCart();
    if (isPaidReturn) toast.success("Payment verified! Your order is confirmed.");
  }, [isPaidReturn, isNewlyPlaced, refreshCart]);

  const orderQuery = useQuery({
    queryKey: ["account", "order", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const result = await getMyOrder(id);
      if (!result?.success) throw new Error(result?.message ?? "Unable to load this order.");
      return result.data ?? null;
    },
  });

  const order = orderQuery.data;
  const canCancel = Boolean(order && ["awaiting_payment", "pending", "confirmed", "processing"].includes(order.orderStatus));
  const needsPaymentAction = Boolean(
    order
    && ["awaiting_payment", "pending"].includes(order.orderStatus)
    && ["unpaid", "rejected", "failed", "partial", "pending"].includes(order.paymentStatus)
    && (order.paymentMethod !== "cod" || Number(order.codAdvanceRequiredAmount || 0) > 0),
  );
  const canChangeMethod = Boolean(
    order
    && ["awaiting_payment", "pending"].includes(order.orderStatus)
    && ["unpaid", "rejected", "failed", "pending"].includes(order.paymentStatus),
  );
  const canDelete = Boolean(order && ["cancelled", "expired"].includes(order.orderStatus));
  const canHide = Boolean(order && !canDelete
    && ["unpaid", "rejected", "failed"].includes(order.paymentStatus)
    && Number(order.receivedAmount || 0) === 0);
  const latestAttempt = Array.isArray(order?.paymentAttempts) ? order.paymentAttempts[0] : null;
  const canCorrectTrx = Boolean(
    order?.paymentStatus === "awaiting_verification"
    && latestAttempt?.status === "awaiting_verification"
    && (latestAttempt.correctionCount || 0) < 1,
  );

  const payOpen = manualPayOpen !== null ? manualPayOpen : shouldAutoOpenPay && needsPaymentAction;
  const setPayOpen = setManualPayOpen;

  const refreshOrderQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["account", "order", id] }),
      queryClient.invalidateQueries({ queryKey: ["account", "orders"] }),
    ]);
  };

  const cancelOrder = async () => {
    if (!order) return;
    setCancelling(true);
    const response = await cancelMyOrder(order._id, { reason: "Cancelled by customer" });
    setCancelling(false);
    if (!response.success) {
      toast.error(response.message ?? "We couldn't cancel this order.");
      return;
    }
    await refreshOrderQueries();
    toast.success(response.message ?? "Order cancelled");
  };

  const handleSwitchToCod = async () => {
    if (!order || switchingCod) return;
    setSwitchingCod(true);
    const res = await changeOrderPaymentMethod(order._id, "cod");
    setSwitchingCod(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not switch to Cash on Delivery.");
      return;
    }
    await refreshOrderQueries();
    toast.success("Switched to Cash on Delivery.");
  };

  const handleHide = async () => {
    if (!order || hiding) return;
    setHiding(true);
    const res = await softHideMyOrder(order._id);
    setHiding(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not remove order from your list.");
      return;
    }
    toast.success("Order removed from your list.");
    router.push("/account/orders");
  };

  const handleDeleteCancelled = async () => {
    if (!order || hiding) return;
    if (typeof window !== "undefined" && !window.confirm("Permanently delete this cancelled order? It will also disappear from the store admin order list.")) return;
    setHiding(true);
    const res = await deleteMyCancelledOrder(order._id);
    setHiding(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not delete cancelled order.");
      return;
    }
    toast.success("Cancelled order deleted.");
    await refreshOrderQueries();
    router.push("/account/orders");
  };

  const handleCorrectTrx = async (event) => {
    event.preventDefault();
    if (!order || savingCorrection) return;
    const cleaned = nextTrxId.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length < 8) {
      toast.error("Enter a valid Transaction ID (8-20 characters).");
      return;
    }
    setSavingCorrection(true);
    const res = await correctManualTrxId(order._id, cleaned);
    setSavingCorrection(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not correct Transaction ID.");
      return;
    }
    toast.success("Transaction ID updated cleanly.");
    setCorrectingTrx(false);
    setNextTrxId("");
    await refreshOrderQueries();
  };

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (orderQuery.isError) {
    return <ErrorState message={orderQuery.error?.message || "Unable to load this order."} onRetry={() => void orderQuery.refetch()} />;
  }

  if (!order) {
    return (
      <Card>
        <EmptyState
          icon={<Package className="size-6" />}
          title="Order not found"
          description="We couldn't find that order."
          action={<ButtonLink href="/account/orders" size="sm">Back to orders</ButtonLink>}
        />
      </Card>
    );
  }

  const rawTimeline = order.statusHistory?.length ? order.statusHistory : [{ status: order.orderStatus ?? "pending", note: "Order placed", updatedAt: order.createdAt }];
  const timeline = rawTimeline.map((event) => ({
    status: event.status ?? order.orderStatus ?? "pending",
    note: event.note,
    at: event.updatedAt ?? event.at ?? order.createdAt,
  }));

  const items = Array.isArray(order.items) ? order.items : [];
  const shipping = order.shippingAddress ?? {};
  const pricing = order.pricing ?? {};
  const attempts = Array.isArray(order.paymentAttempts) ? order.paymentAttempts : [];

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeading
        title={`Order ${order.orderNumber}`}
        description={`Placed on ${formatDateTime(order.createdAt)}`}
        action={
          <ButtonLink href="/account/orders" variant="outline" size="sm">
            <ArrowLeft className="size-3.5" /> All orders
          </ButtonLink>
        }
      />

      {(isPaidReturn || isNewlyPlaced) && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-bold">{isPaidReturn ? "Payment verified & order confirmed" : "Order placed successfully"}</p>
            <p className="mt-0.5 text-xs text-emerald-800/80">Track live verification and delivery updates right here.</p>
          </div>
        </div>
      )}

      {needsPaymentAction && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-4 text-amber-950">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold">
                {order.paymentStatus === "rejected"
                  ? `Payment rejected${latestAttempt?.rejectionReason ? `: ${latestAttempt.rejectionReason}` : ""}`
                  : order.paymentStatus === "partial"
                    ? `Partial payment verified — Remaining balance due: ${formatBDT(order.balanceDue)}`
                    : "Awaiting your payment"}
              </p>
              <p className="mt-0.5 text-xs opacity-90">
                {order.paymentExpiresAt
                  ? `Complete payment before ${formatDateTime(order.paymentExpiresAt)} or switch to Cash on Delivery.`
                  : "Submit your Transaction ID to confirm this order."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setPayOpen(true)} className="bg-[#800000] text-white hover:bg-[#660000]">
              <CreditCard className="size-3.5" /> {order.paymentStatus === "partial" ? "Pay remaining balance" : "Pay again"}
            </Button>
            {canChangeMethod && order.paymentMethod !== "cod" && (
              <Button size="sm" variant="outline" loading={switchingCod} onClick={() => void handleSwitchToCod()}>
                <RefreshCw className="size-3.5" /> Switch to COD
              </Button>
            )}
          </div>
        </div>
      )}

      {order.paymentStatus === "awaiting_verification" && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-4 text-sky-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">Payment submitted — awaiting team verification</p>
              <p className="mt-0.5 text-xs">
                Submitted {latestAttempt?.provider?.toUpperCase()} TrxID:{" "}
                <strong className="font-mono">{latestAttempt?.trxId}</strong>
              </p>
            </div>
            {canCorrectTrx && !correctingTrx && (
              <Button size="sm" variant="outline" onClick={() => { setNextTrxId(latestAttempt?.trxId || ""); setCorrectingTrx(true); }}>
                <Pencil className="size-3.5" /> Correct TrxID (once)
              </Button>
            )}
          </div>
          {correctingTrx && (
            <form onSubmit={handleCorrectTrx} className="mt-3 flex flex-wrap gap-2">
              <Input
                value={nextTrxId}
                onChange={(e) => setNextTrxId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                placeholder="Corrected TrxID"
                className="max-w-xs bg-white"
              />
              <Button type="submit" size="sm" loading={savingCorrection}>Save correction</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCorrectingTrx(false)}>Cancel</Button>
            </form>
          )}
        </div>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Status</p>
            <Badge status={order.orderStatus ?? "pending"} dot className="mt-1 text-xs">
              {ORDER_STATUS_LABELS[order.orderStatus] || titleCase(order.orderStatus ?? "pending")}
            </Badge>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Payment</p>
            <Badge status={order.paymentStatus ?? "unpaid"} className="mt-1">
              {PAYMENT_STATUS_LABELS[order.paymentStatus] || titleCase(order.paymentStatus ?? "unpaid")}
            </Badge>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Method</p>
            <p className="mt-1 text-sm font-semibold text-ink-800">
              {order.paymentMethod === "cod"
                ? "Cash on Delivery"
                : order.paymentDetails?.paymentMethodLabel || titleCase(order.paymentMethod || "")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCancel && (
            <Button variant="outline" size="sm" loading={cancelling} onClick={() => void cancelOrder()} className="text-red-600 hover:border-red-200 hover:bg-red-50">
              <XCircle className="size-3.5" /> Cancel order
            </Button>
          )}
          {canDelete && (
            <Button variant="ghost" size="sm" loading={hiding} onClick={() => void handleDeleteCancelled()} className="text-red-600 hover:bg-red-50">
              <Trash2 className="size-3.5" /> Delete order
            </Button>
          )}
          {canHide && (
            <Button variant="ghost" size="sm" loading={hiding} onClick={() => void handleHide()}>
              <EyeOff className="size-3.5" /> Remove from list
            </Button>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={`Items (${items.length})`} description="Snapshot at time of checkout" />
            <CardBody className="space-y-4">
              {items.map((item, index) => (
                <div key={`${item._id ?? item.variant ?? index}`} className="flex items-center gap-3 sm:gap-4">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-brand-50 sm:size-20">
                    <Image src={safeImageSrc(item.image)} alt={item.name || "Ordered product"} fill sizes="80px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {item.product ? (
                      <Link href={`/products/${item.slug || item.product}`} className="line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-700">
                        {item.name || "Product"}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-sm font-bold text-ink-900">{item.name || "Product"}</p>
                    )}
                    <p className="mt-1 text-xs text-ink-500">
                      {[item.size, item.color].filter(Boolean).join(" · ") || "Standard"} · Qty {item.quantity ?? 1}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-ink-900">
                    {formatBDT(item.totalPrice ?? Number(item.price ?? 0) * Number(item.quantity ?? 1))}
                  </p>
                </div>
              ))}
            </CardBody>
          </Card>

          {attempts.length > 0 && (
            <Card>
              <CardHeader title="Payment attempts" description="All submissions and verifications for this order" />
              <CardBody className="space-y-3">
                {attempts.map((att) => (
                  <div key={att._id} className="rounded-xl border border-ink-100 bg-ink-50/40 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-ink-900">
                        {String(att.provider || "").toUpperCase()} · {att.trxId || "—"}
                      </span>
                      <Badge status={att.status}>{PAYMENT_STATUS_LABELS[att.status] || titleCase(att.status)}</Badge>
                    </div>
                    <p className="mt-1 text-ink-500">
                      Submitted {formatDateTime(att.submittedAt || att.createdAt)} · Expected {formatBDT(att.expectedAmount)}
                      {att.receivedAmount > 0 ? ` · Received ${formatBDT(att.receivedAmount)}` : ""}
                    </p>
                    {att.rejectionReason && <p className="mt-1 font-medium text-red-700">Reason: {att.rejectionReason}</p>}
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Order timeline" description="Every step, in order" />
            <CardBody>
              <ol className="space-y-0">
                {timeline.map((event, index) => (
                  <li key={`${event.status}-${index}`} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${index === timeline.length - 1 ? "bg-[#800000] text-white" : "bg-brand-50 text-[#800000]"}`}>
                        <Check className="size-4" />
                      </span>
                      {index < timeline.length - 1 && <span className="my-1 w-px flex-1 bg-ink-200" />}
                    </div>
                    <div className={index < timeline.length - 1 ? "pb-6" : ""}>
                      <p className="text-sm font-bold capitalize text-ink-900">{ORDER_STATUS_LABELS[event.status] || titleCase(event.status)}</p>
                      {event.note && <p className="mt-0.5 text-xs text-ink-500">{event.note}</p>}
                      <p className="mt-1 text-[11px] text-ink-400">{formatDateTime(event.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Price summary" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal</span>
                <span>{formatBDT(pricing.subtotal ?? 0)}</span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Shipping {pricing.zoneName ? `(${pricing.zoneName})` : ""}</span>
                <span>{formatBDT(pricing.shippingCharge ?? 0)}</span>
              </div>
              {(pricing.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>−{formatBDT(pricing.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-ink-100 pt-3 text-base font-extrabold text-ink-900">
                <span>Total</span>
                <span className="text-[#800000]">{formatBDT(pricing.total ?? 0)}</span>
              </div>
              {order.receivedAmount > 0 && (
                <div className="flex justify-between text-xs text-emerald-700">
                  <span>Verified received</span>
                  <span>{formatBDT(order.receivedAmount)}</span>
                </div>
              )}
              {order.balanceDue > 0 && (
                <div className="flex justify-between text-xs font-bold text-amber-700">
                  <span>Balance due</span>
                  <span>{formatBDT(order.balanceDue)}</span>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Delivery address" />
            <CardBody className="text-sm leading-6 text-ink-600">
              <p className="flex items-start gap-2 font-semibold text-ink-900">
                <MapPin className="mt-1 size-4 shrink-0 text-[#800000]" /> {shipping.recipientName || "Customer"}
              </p>
              {shipping.addressLine1 && <p className="mt-2">{shipping.addressLine1}</p>}
              {shipping.addressLine2 && <p>{shipping.addressLine2}</p>}
              <p>{[shipping.area, shipping.upazila, shipping.city, shipping.district, shipping.division].filter(Boolean).join(", ") || "—"}</p>
              {shipping.phone && <p className="text-ink-500">{shipping.phone}</p>}
            </CardBody>
          </Card>

          <ButtonLink href="/account/returns" variant="outline" className="w-full">
            Request a return
          </ButtonLink>
        </div>
      </div>

      <ManualPayModal
        open={payOpen}
        order={order}
        onClose={() => {
          setPayOpen(false);
          void refreshOrderQueries();
        }}
      />
    </div>
  );
}
