"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, CreditCard, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { getMyOrder } from "@/api/orders.js";
import { formatBDT, titleCase } from "@/lib/utils";

export function OrderSuccessResult({ orderId = "", orderNumber = "" }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { refresh: refreshCart } = useCart();
  const [fetched, setFetched] = useState({ id: "", data: null });

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    if (!orderId || authLoading || !isAuthenticated) {
      return undefined;
    }
    let cancelled = false;
    void getMyOrder(orderId).then((res) => {
      if (cancelled) return;
      setFetched({ id: orderId, data: res?.success ? res.data : null });
    });
    return () => {
      cancelled = true;
    };
  }, [orderId, authLoading, isAuthenticated]);

  const loading = Boolean(
    orderId && (authLoading || (isAuthenticated && fetched.id !== orderId)),
  );
  const order = fetched.id === orderId ? fetched.data : null;

  const resolvedOrderNumber = order?.orderNumber || orderNumber;
  const isVerifiedPaid = order ? order.paymentStatus === "paid" : !orderId;
  const awaitingVerification = Boolean(order && order.paymentStatus !== "paid");
  const detailHref = orderId
    ? `/account/orders/${encodeURIComponent(orderId)}${isVerifiedPaid ? "?placed=1&paid=1" : "?pay=1"}`
    : "/account/orders";

  return (
    <div className="container-x py-14 sm:py-20">
      <Card className="mx-auto max-w-lg p-8 text-center">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="mx-auto size-16 rounded-2xl" />
            <Skeleton className="mx-auto h-8 w-56" />
            <Skeleton className="mx-auto h-4 w-72" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : awaitingVerification ? (
          <>
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <AlertCircle className="size-8" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold text-ink-900">
              Payment awaiting verification
            </h1>
            <p className="mt-2 text-sm text-ink-500">
              We have not received final gateway confirmation for this order yet. You can complete or retry payment below.
            </p>
            {resolvedOrderNumber && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-900">
                Order #{resolvedOrderNumber}
              </div>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <ButtonLink href={detailHref} size="lg" className="bg-[#800000] text-white hover:bg-[#660000]">
                <CreditCard className="size-4" /> Pay again
              </ButtonLink>
              <ButtonLink href="/account/orders" variant="outline" size="lg">
                View my orders
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="size-8" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold text-ink-900">
              Order confirmed
            </h1>
            <p className="mt-2 text-sm text-ink-500">
              Thank you for shopping with BERA FASHION. Your payment has been verified and your order is confirmed.
            </p>

            {(resolvedOrderNumber || order) && (
              <div className="mt-6 space-y-2 rounded-2xl border border-ink-100 bg-ink-50/70 p-4 text-left text-xs dark:border-ink-700 dark:bg-ink-800/40">
                {resolvedOrderNumber && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Order number</span>
                    <span className="font-bold text-ink-900">{resolvedOrderNumber}</span>
                  </div>
                )}
                {order?.pricing?.total != null && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Amount paid</span>
                    <span className="font-bold text-[#800000]">{formatBDT(order.pricing.total)}</span>
                  </div>
                )}
                {order?.paymentDetails?.paymentMethodLabel && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Payment method</span>
                    <span className="font-semibold text-ink-800">
                      {order.paymentDetails.paymentMethodLabel}
                      {order.paymentDetails.maskedCard?.last4
                        ? ` · •••• ${order.paymentDetails.maskedCard.last4}`
                        : ""}
                    </span>
                  </div>
                )}
                {order?.paymentStatus && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-ink-500">Payment status</span>
                    <Badge status={order.paymentStatus}>{titleCase(order.paymentStatus)}</Badge>
                  </div>
                )}
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <ButtonLink href={detailHref} size="lg" className="bg-[#800000] text-white hover:bg-[#660000]">
                View order details <ArrowRight className="size-4" />
              </ButtonLink>
              <ButtonLink href="/products" variant="outline" size="lg">
                <ShoppingBag className="size-4" /> Continue shopping
              </ButtonLink>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
