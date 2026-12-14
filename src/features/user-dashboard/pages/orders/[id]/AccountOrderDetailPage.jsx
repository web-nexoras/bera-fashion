"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Check, CheckCircle2, CreditCard, MapPin, Package, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeading } from "@/components/ui/section-heading";
import { SSLCommerzPayModal } from "@/components/store/sslcommerz-pay-modal";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { cancelMyOrder, getMyOrder } from "@/api/orders.js";
import { formatBDT, formatDateTime, safeImageSrc, titleCase } from "@/lib/utils";

export default function OrderDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params?.id ?? "";
  const isPaidReturn = searchParams.get("paid") === "1";
  const isNewlyPlaced = searchParams.get("placed") === "1";
  const shouldAutoOpenPay = searchParams.get("pay") === "1";
  const queryClient = useQueryClient();
  const { refresh: refreshCart } = useCart();
  const handledConfirmation = useRef(false);
  const [cancelling, setCancelling] = useState(false);
  const [manualPayOpen, setManualPayOpen] = useState(null);

  useEffect(() => {
    if ((!isPaidReturn && !isNewlyPlaced) || handledConfirmation.current) return;
    handledConfirmation.current = true;
    void refreshCart();
    if (isPaidReturn) {
      toast.success("Payment verified! Your order has been confirmed.");
    }
  }, [isPaidReturn, isNewlyPlaced, refreshCart]);

  const orderQuery = useQuery({
    queryKey: ["account", "order", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const result = await getMyOrder(id);
      if (!result?.success) {
        throw new Error(result?.message ?? "Unable to load this order.");
      }
      return result.data ?? null;
    },
  });

  const order = orderQuery.data;
  const canCancel = Boolean(order && ["pending", "confirmed", "processing"].includes(order.orderStatus));
  const needsOnlinePayment = Boolean(
    order &&
      order.paymentMethod === "sslcommerz" &&
      order.orderStatus === "pending" &&
      ["pending", "failed"].includes(order.paymentStatus)
  );
  const payOpen = manualPayOpen !== null ? manualPayOpen : shouldAutoOpenPay && needsOnlinePayment;
  const setPayOpen = setManualPayOpen;

  const cancelOrder = async () => {
    if (!order) return;
    setCancelling(true);
    const response = await cancelMyOrder(order._id, { reason: "Cancelled by customer" });
    setCancelling(false);
    if (!response.success) {
      toast.error(response.message ?? "We couldn't cancel this order.");
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["account", "order", id] }),
      queryClient.invalidateQueries({ queryKey: ["account", "orders"] }),
    ]);
    toast.success(response.message ?? "Order cancelled");
  };

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (orderQuery.isError) {
    return (
      <ErrorState
        message={orderQuery.error?.message || "Unable to load this order."}
        onRetry={() => void orderQuery.refetch()}
      />
    );
  }

  if (!order) {
    return (
      <Card>
        <EmptyState
          icon={<Package className="size-6" />}
          title="Order not found"
          description="We couldn't find that order. It may have been removed."
          action={
            <ButtonLink href="/account/orders" size="sm">
              Back to orders
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const rawTimeline = order.statusHistory?.length
    ? order.statusHistory
    : order.timeline?.length
      ? order.timeline
      : [{ status: order.orderStatus ?? "pending", note: "Order placed", updatedAt: order.createdAt }];

  const timeline = rawTimeline.map((event) => ({
    status: event.status ?? order.orderStatus ?? "pending",
    note: event.note,
    at: event.updatedAt ?? event.at ?? order.createdAt,
  }));

  const items = Array.isArray(order.items) ? order.items : [];
  const shipping = order.shippingAddress ?? {};
  const pricing = order.pricing ?? {};

  return (
    <div className="animate-fade-up">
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
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-bold">
              {isPaidReturn ? "Payment verified & order confirmed" : "Order placed successfully"}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800/80">
              {isPaidReturn
                ? "Your online payment succeeded. You can track live fulfilment updates right here."
                : "Thank you for shopping with BERA. Track all order updates from your dashboard."}
            </p>
          </div>
        </div>
      )}

      {needsOnlinePayment && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-bold">
                {order.paymentStatus === "failed"
                  ? "Online payment was not completed"
                  : "Awaiting SSLCommerz payment"}
              </p>
              <p className="mt-0.5 text-xs opacity-85">
                Complete your SSLCommerz payment ({formatBDT(pricing.total ?? 0)}) to confirm this order.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => setPayOpen(true)} className="bg-[#800000] text-white hover:bg-[#660000]">
            <CreditCard className="size-3.5" /> Pay again
          </Button>
        </div>
      )}

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Status</p>
            <Badge status={order.orderStatus ?? "pending"} dot className="mt-1 text-xs">
              {titleCase(order.orderStatus ?? "pending")}
            </Badge>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Payment</p>
            <Badge status={order.paymentStatus ?? "pending"} className="mt-1">
              {titleCase(order.paymentStatus ?? "pending")}
            </Badge>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Method</p>
            <p className="mt-1 text-sm font-semibold text-ink-800">
              {order.paymentDetails?.paymentMethodLabel ||
                (order.paymentMethod === "cod" ? "Cash on delivery" : "SSLCommerz")}
              {order.paymentDetails?.maskedCard?.last4
                ? ` · •••• ${order.paymentDetails.maskedCard.last4}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {needsOnlinePayment && (
            <Button size="sm" onClick={() => setPayOpen(true)} className="bg-[#800000] text-white hover:bg-[#660000]">
              <CreditCard className="size-3.5" /> Pay again
            </Button>
          )}
          {canCancel && (
            <Button
              variant="outline"
              size="sm"
              loading={cancelling}
              onClick={() => void cancelOrder()}
              className="text-red-600 hover:border-red-200 hover:bg-red-50"
            >
              <XCircle className="size-3.5" /> Cancel order
            </Button>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={`Items (${items.length})`} description="What's in this order" />
            <CardBody className="space-y-4">
              {items.map((item, index) => {
                const productHref = item.slug || item.product ? `/products/${item.slug || item.product}` : null;
                return (
                  <div
                    key={`${item._id ?? item.variant ?? item.variantId ?? index}`}
                    className="flex items-center gap-3 sm:gap-4"
                  >
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-brand-50 sm:size-20">
                      <Image
                        src={safeImageSrc(item.image)}
                        alt={item.name || "Ordered product"}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      {productHref ? (
                        <Link
                          href={productHref}
                          className="line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-700"
                        >
                          {item.name || "Product"}
                        </Link>
                      ) : (
                        <p className="line-clamp-2 text-sm font-bold text-ink-900">{item.name || "Product"}</p>
                      )}
                      <p className="mt-1 text-xs text-ink-500">
                        {[item.size, item.color].filter(Boolean).join(" · ") || "Standard"} · Qty{" "}
                        {item.quantity ?? 1}
                      </p>
                      {item.sku && <p className="mt-1 text-[11px] text-ink-400">SKU: {item.sku}</p>}
                    </div>
                    <p className="shrink-0 text-sm font-bold text-ink-900">
                      {formatBDT(
                        item.totalPrice ?? item.subtotal ?? Number(item.price ?? 0) * Number(item.quantity ?? 1)
                      )}
                    </p>
                  </div>
                );
              })}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Order timeline" description="Every step, in order" />
            <CardBody>
              <ol className="space-y-0">
                {timeline.map((event, index) => (
                  <li key={`${event.status}-${index}`} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                          index === timeline.length - 1
                            ? "bg-brand-700 text-white"
                            : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        <Check className="size-4" />
                      </span>
                      {index < timeline.length - 1 && <span className="my-1 w-px flex-1 bg-ink-200" />}
                    </div>
                    <div className={index < timeline.length - 1 ? "pb-6" : ""}>
                      <p className="text-sm font-bold capitalize text-ink-900">{titleCase(event.status)}</p>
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
                <span>Shipping</span>
                <span>{formatBDT(pricing.shippingCharge ?? 0)}</span>
              </div>
              {(pricing.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount {pricing.couponCode || order.couponCode ? `(${pricing.couponCode || order.couponCode})` : ""}</span>
                  <span>−{formatBDT(pricing.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-ink-100 pt-3 text-base font-extrabold text-ink-900">
                <span>Total</span>
                <span className="text-brand-700">{formatBDT(pricing.total ?? 0)}</span>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Delivery address" />
            <CardBody className="text-sm leading-6 text-ink-600">
              <p className="flex items-start gap-2 font-semibold text-ink-900">
                <MapPin className="mt-1 size-4 shrink-0 text-brand-700" />{" "}
                {shipping.recipientName || "Customer"}
              </p>
              {shipping.addressLine1 && <p className="mt-2">{shipping.addressLine1}</p>}
              {shipping.addressLine2 && <p>{shipping.addressLine2}</p>}
              <p>
                {[shipping.city, shipping.district, shipping.division].filter(Boolean).join(", ") || "—"}
              </p>
              {shipping.phone && <p className="text-ink-500">{shipping.phone}</p>}
            </CardBody>
          </Card>

          {order.notes && (
            <Card>
              <CardHeader title="Your note" />
              <CardBody className="text-sm leading-6 text-ink-600">{order.notes}</CardBody>
            </Card>
          )}

          <ButtonLink href="/account/returns" variant="outline" className="w-full">
            Request a return
          </ButtonLink>
        </div>
      </div>

      <SSLCommerzPayModal
        open={payOpen}
        order={order}
        onClose={() => setPayOpen(false)}
      />
    </div>
  );
}
