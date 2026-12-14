"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Clock, CreditCard, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { getMyOrder } from "@/api/orders.js";
import { PAYMENT_STATUS_LABELS } from "@/lib/orderStateMachine";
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
  const paymentStatus = order?.paymentStatus || "";
  const isVerifiedPaid = order ? ["paid", "overpaid", "cod_collected"].includes(paymentStatus) : !orderId;
  const isSubmittedPendingVerify = paymentStatus === "awaiting_verification";
  const isCodPending = paymentStatus === "cod_pending";
  const needsRetryPayment = Boolean(
    order && !isVerifiedPaid && !isSubmittedPendingVerify && !isCodPending,
  );
  const detailHref = orderId
    ? `/account/orders/${encodeURIComponent(orderId)}${isVerifiedPaid ? "?placed=1&paid=1" : ""}`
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
        ) : needsRetryPayment ? (
          <>
            <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <AlertCircle className="size-8" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold text-ink-900">
              Payment incomplete
            </h1>
            <p className="mt-2 text-sm text-ink-500">
              Your order is open, but payment has not been submitted or verified yet.
            </p>
            {resolvedOrderNumber && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-900">
                Order #{resolvedOrderNumber}
              </div>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <ButtonLink href={`${detailHref}?pay=1`} size="lg" className="bg-[#800000] text-white hover:bg-[#660000]">
                <CreditCard className="size-4" /> Pay again
              </ButtonLink>
              <ButtonLink href="/account/orders" variant="outline" size="lg">
                View my orders
              </ButtonLink>
            </div>
          </>
        ) : (
          <>
            <span
              className={`mx-auto flex size-16 items-center justify-center rounded-2xl ${
                isSubmittedPendingVerify
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              {isSubmittedPendingVerify ? <Clock className="size-8" /> : <CheckCircle2 className="size-8" />}
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold text-ink-900">
              {isSubmittedPendingVerify
                ? "Payment submitted — awaiting verification"
                : isCodPending
                  ? "Order placed (Cash on Delivery)"
                  : "Order confirmed"}
            </h1>
            <p className="mt-2 text-sm text-ink-500">
              {isSubmittedPendingVerify
                ? "Our team will verify your Transaction ID before shipping. Never share your PIN or OTP with anyone."
                : isCodPending
                  ? "Thank you for shopping with BERA FASHION. Pay cash upon delivery."
                  : "Thank you for shopping with BERA FASHION. Your payment is verified and your order is confirmed."}
            </p>

            {(resolvedOrderNumber || order) && (
              <div className="mt-6 space-y-2 rounded-2xl border border-ink-100 bg-ink-50/70 p-4 text-left text-xs dark:border-ink-700 dark:bg-ink-800/40">
                {resolvedOrderNumber && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Order number</span>
                    <span className="font-mono font-bold text-ink-900">{resolvedOrderNumber}</span>
                  </div>
                )}
                {order?.pricing?.total != null && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Order total</span>
                    <span className="font-bold text-[#800000]">{formatBDT(order.pricing.total)}</span>
                  </div>
                )}
                {order?.paymentMethod && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Payment method</span>
                    <span className="font-semibold text-ink-800">
                      {order.paymentMethod === "cod"
                        ? "Cash on Delivery"
                        : order.paymentDetails?.paymentMethodLabel || titleCase(order.paymentMethod)}
                    </span>
                  </div>
                )}
                {order?.paymentAttempts?.[0]?.trxId && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Submitted TrxID</span>
                    <span className="font-mono font-semibold text-ink-900">{order.paymentAttempts[0].trxId}</span>
                  </div>
                )}
                {order?.paymentStatus && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-500">Payment status</span>
                    <Badge status={order.paymentStatus}>
                      {PAYMENT_STATUS_LABELS[order.paymentStatus] || titleCase(order.paymentStatus)}
                    </Badge>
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
