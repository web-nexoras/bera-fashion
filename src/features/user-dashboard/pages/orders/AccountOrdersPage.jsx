"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CreditCard, EyeOff, Package, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeading } from "@/components/ui/section-heading";
import { Tabs } from "@/components/ui/tabs";
import { ManualPayModal } from "@/components/store/manual-pay-modal";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { deleteMyCancelledOrder, getMyOrders, softHideMyOrder } from "@/api/orders.js";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orderStateMachine";
import { formatBDT, formatDate, safeImageSrc, titleCase } from "@/lib/utils";

const filters = [
  { id: "all", label: "All orders" },
  { id: "awaiting_payment", label: "Awaiting Payment" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "expired", label: "Expired" },
  { id: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const paidReturn = searchParams.get("paid") === "1";
  const { refresh: refreshCart } = useCart();
  const handledPaid = useRef(false);
  const [active, setActive] = useState("all");
  const [payOrder, setPayOrder] = useState(null);
  const [hidingId, setHidingId] = useState("");

  useEffect(() => {
    if (!paidReturn || handledPaid.current) return;
    handledPaid.current = true;
    void refreshCart();
    toast.success("Payment verified! Your order is confirmed.");
  }, [paidReturn, refreshCart]);

  const ordersQuery = useQuery({
    queryKey: ["account", "orders"],
    queryFn: async () => {
      const result = await getMyOrders();
      if (!result?.success) {
        throw new Error(result?.message ?? "Unable to load your orders.");
      }
      return Array.isArray(result.data) ? result.data : [];
    },
  });

  const handleHideOrder = async (orderId) => {
    setHidingId(orderId);
    const res = await softHideMyOrder(orderId);
    setHidingId("");
    if (!res?.success) {
      toast.error(res?.message || "Could not remove order from your list.");
      return;
    }
    toast.success("Order hidden from your list.");
    await queryClient.invalidateQueries({ queryKey: ["account", "orders"] });
  };

  const handleDeleteOrder = async (orderId) => {
    if (typeof window !== "undefined" && !window.confirm("Permanently delete this cancelled order? It will also disappear from the store admin order list.")) return;
    setHidingId(orderId);
    const res = await deleteMyCancelledOrder(orderId);
    setHidingId("");
    if (!res?.success) {
      toast.error(res?.message || "Could not delete cancelled order.");
      return;
    }
    toast.success("Cancelled order deleted.");
    await queryClient.invalidateQueries({ queryKey: ["account", "orders"] });
  };

  const orders = ordersQuery.data ?? [];
  const visible = active === "all" ? orders : orders.filter((order) => order.orderStatus === active);

  const content = ordersQuery.isLoading ? (
    <div className="space-y-4">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-44 rounded-2xl" />
    </div>
  ) : ordersQuery.isError ? (
    <ErrorState message={ordersQuery.error?.message || "Unable to load your orders."} onRetry={() => void ordersQuery.refetch()} />
  ) : visible.length === 0 ? (
    <Card>
      <EmptyState
        icon={<Package className="size-6" />}
        title="No orders here yet"
        description={active === "all" ? "When you place an order, it will show up here." : "Try another status to see your orders."}
        action={<ButtonLink href="/products" size="sm">Explore products</ButtonLink>}
      />
    </Card>
  ) : (
    <div className="space-y-4">
      {visible.map((order) => {
        const items = Array.isArray(order.items) ? order.items : [];
        const canPayAgain =
          ["awaiting_payment", "pending"].includes(order.orderStatus)
          && ["unpaid", "rejected", "failed", "partial", "pending"].includes(order.paymentStatus)
          && (order.paymentMethod !== "cod" || Number(order.codAdvanceRequiredAmount || 0) > 0);
        const canDelete = ["cancelled", "expired"].includes(order.orderStatus);
        const canHide = !canDelete
          && (["unpaid", "rejected", "failed"].includes(order.paymentStatus) && Number(order.receivedAmount || 0) === 0);

        return (
          <Card key={order._id} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 bg-ink-50/50 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Order</p>
                  <Link href={`/account/orders/${order._id}`} className="font-mono text-sm font-bold text-ink-900 hover:text-brand-700">
                    {order.orderNumber}
                  </Link>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Placed</p>
                  <p className="text-xs font-medium text-ink-600">{formatDate(order.createdAt)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Payment</p>
                  <Badge status={order.paymentStatus ?? "unpaid"} className="mt-0.5">
                    {PAYMENT_STATUS_LABELS[order.paymentStatus] || titleCase(order.paymentStatus ?? "unpaid")}
                  </Badge>
                </div>
              </div>
              <Badge status={order.orderStatus ?? "pending"} dot className="text-xs">
                {ORDER_STATUS_LABELS[order.orderStatus] || titleCase(order.orderStatus ?? "pending")}
              </Badge>
            </div>

            <div className="divide-y divide-ink-100">
              {items.map((item, index) => (
                <div key={`${item._id ?? item.variant ?? index}`} className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-brand-50 sm:size-16">
                    <Image src={safeImageSrc(item.image)} alt={item.name || "Ordered product"} fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-900">{item.name || "Product"}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {[item.size, item.color].filter(Boolean).join(" · ") || "Standard"} · Qty {item.quantity ?? 1}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-ink-800">
                    {formatBDT(item.totalPrice ?? Number(item.price ?? 0) * Number(item.quantity ?? 1))}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-4 py-3.5 sm:px-5">
              <div className="text-xs text-ink-500">
                Total: <span className="text-base font-extrabold text-brand-700">{formatBDT(order.pricing?.total ?? 0)}</span>
                {order.balanceDue > 0 && (
                  <span className="ml-2 font-semibold text-amber-700">· Balance due {formatBDT(order.balanceDue)}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canPayAgain && (
                  <Button size="sm" onClick={() => setPayOrder(order)} className="bg-[#800000] text-white hover:bg-[#660000]">
                    <CreditCard className="size-3.5" /> Pay again
                  </Button>
                )}
                {canDelete && (
                  <Button variant="ghost" size="sm" loading={hidingId === order._id} onClick={() => void handleDeleteOrder(order._id)}>
                    <Trash2 className="size-3.5" /> Delete
                  </Button>
                )}
                {canHide && (
                  <Button variant="ghost" size="sm" loading={hidingId === order._id} onClick={() => void handleHideOrder(order._id)}>
                    <EyeOff className="size-3.5" /> Hide
                  </Button>
                )}
                <ButtonLink href={`/account/orders/${order._id}`} variant="outline" size="sm">
                  View details <ArrowRight className="size-3.5" />
                </ButtonLink>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <div className="animate-fade-up">
      <PageHeading title="My orders" description="Follow every order from checkout to delivery." />
      <Tabs
        active={active}
        onChange={setActive}
        items={filters.map((filter) => ({
          id: filter.id,
          label: filter.label,
          count: filter.id === "all" ? orders.length : orders.filter((order) => order.orderStatus === filter.id).length,
          content,
        }))}
      />

      <ManualPayModal
        open={Boolean(payOrder)}
        order={payOrder}
        onClose={() => {
          setPayOrder(null);
          void queryClient.invalidateQueries({ queryKey: ["account", "orders"] });
        }}
      />
    </div>
  );
}
