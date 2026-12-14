"use client";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCheck, Eye, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import api from "@/api/client.js";
import { asArray, useAdminAction, useAdminList, entityName, paginationFor } from "@/features/admin-dashboard/api/adminQuery";
import {
  UNSEEN_COUNT_QUERY_KEY,
  markAllOrdersSeenRequest,
  markOrderSeenRequest,
  useAdminUnseenOrders,
} from "@/features/admin-dashboard/hooks/useAdminUnseenOrders";
import { AdminOrderDetailModal } from "./AdminOrderDetailModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { PageHeading } from "@/components/ui/section-heading";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  canTransitionOrderStatus,
  getAllowedNextOrderStatuses,
  isFulfilmentAllowed,
} from "@/lib/orderStateMachine";
import { cn, formatBDT, formatDateTime, titleCase } from "@/lib/utils";

export default function AdminOrdersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const initialSearch = () => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("search") ?? "");
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState("all");
  const [payment, setPayment] = useState("all");
  const [archivedView, setArchivedView] = useState("exclude");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState("confirmed");
  const [statusNote, setStatusNote] = useState("");
  const { data, isFetching, refetch } = useAdminList(
    ["admin", "orders", archivedView],
    `orders/admin/all?page=1&limit=100&archived=${archivedView}`,
  );
  const { unseenCount } = useAdminUnseenOrders();
  const [markingAll, setMarkingAll] = useState(false);
  const updateStatus = useAdminAction();

  const openOrderDetail = async (order) => {
    setDetail(order);
    try {
      const fullRes = await api.get(`orders/admin/${encodeURIComponent(order._id)}`);
      if (fullRes?.data?.success && fullRes.data.data) {
        setDetail(fullRes.data.data);
      }
    } catch {
      // Keep summary detail if full fetch fails momentarily.
    }
    if (order && !order.isSeen) {
      try {
        const res = await markOrderSeenRequest(order._id);
        queryClient.setQueryData(UNSEEN_COUNT_QUERY_KEY, Number(res?.unseenCount ?? Math.max(0, unseenCount - 1)));
        setDetail((prev) => (prev && prev._id === order._id ? { ...prev, isSeen: true, seenAt: res?.order?.seenAt } : prev));
      } catch {
        // Backend GET orders/admin/:id also marks unseen orders seen; refetch count below.
      }
      void queryClient.invalidateQueries({ queryKey: UNSEEN_COUNT_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    }
  };

  const handleMarkAllSeen = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await markAllOrdersSeenRequest();
      queryClient.setQueryData(UNSEEN_COUNT_QUERY_KEY, 0);
      await queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      toast.success("All orders marked as seen.");
    } catch (err) {
      toast.error(err?.message || "Could not mark all orders as seen.");
    } finally {
      setMarkingAll(false);
    }
  };

  const ordersList = asArray(data?.items);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return ordersList.filter((order) => {
      const matchesTerm =
        !term
        || String(order?.orderNumber ?? "").toLowerCase().includes(term)
        || entityName(order.user).toLowerCase().includes(term)
        || asArray(order?.items).some((item) => String(item?.name ?? "").toLowerCase().includes(term));
      return matchesTerm && (status === "all" || order.orderStatus === status) && (payment === "all" || order.paymentStatus === payment);
    });
  }, [ordersList, search, status, payment]);

  const pagination = paginationFor(filtered.length, page, 10);
  const rows = filtered.slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit);

  const openStatus = (order) => {
    const allowed = getAllowedNextOrderStatuses(order);
    setStatusTarget(order);
    setNextStatus(allowed[0] ?? order.orderStatus);
    setStatusNote("");
    if (order && !order.isSeen) {
      void markOrderSeenRequest(order._id)
        .then((res) => {
          queryClient.setQueryData(UNSEEN_COUNT_QUERY_KEY, Number(res?.unseenCount ?? Math.max(0, unseenCount - 1)));
          void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
        })
        .catch(() => {});
    }
  };

  const onUpdateStatus = () => {
    if (!statusTarget) return;
    const transition = canTransitionOrderStatus(statusTarget.orderStatus, nextStatus, statusTarget);
    if (!transition.allowed) {
      toast.error(transition.reason || "Select a valid next status.");
      return;
    }
    updateStatus.mutate(
      {
        path: `orders/admin/${statusTarget._id}/status`,
        method: "PUT",
        body: {
          status: nextStatus,
          ...(statusNote.trim() ? { note: statusNote.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.success(`Order ${statusTarget.orderNumber} moved to ${ORDER_STATUS_LABELS[nextStatus] || titleCase(nextStatus)}.`);
          void queryClient.invalidateQueries({ queryKey: UNSEEN_COUNT_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
          void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
          setStatusTarget(null);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Orders"
        description="Verify mobile banking TrxIDs, monitor fulfilment and inspect orders."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {unseenCount > 0 && (
              <Button variant="secondary" onClick={() => void handleMarkAllSeen()} loading={markingAll}>
                <CheckCheck className="size-4" /> Mark all as seen ({unseenCount})
              </Button>
            )}
            <Button variant="outline" onClick={() => void refetch()} loading={isFetching}>
              <RefreshCw className="size-4" /> Refresh
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader title="All orders" description={`${filtered.length} order${filtered.length === 1 ? "" : "s"} found`} action={<SlidersHorizontal className="size-4 text-ink-400" />} />
        <CardBody className="border-b border-ink-100">
          <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Order no., customer or product" className="pl-10" aria-label="Search orders" />
            </div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by order status">
              <option value="all">All order statuses</option>
              {ORDER_STATUSES.map((item) => (
                <option key={item} value={item}>{ORDER_STATUS_LABELS[item] || titleCase(item)}</option>
              ))}
            </Select>
            <Select value={payment} onChange={(e) => { setPayment(e.target.value); setPage(1); }} aria-label="Filter by payment status">
              <option value="all">All payment statuses</option>
              {PAYMENT_STATUSES.map((item) => (
                <option key={item} value={item}>{PAYMENT_STATUS_LABELS[item] || titleCase(item)}</option>
              ))}
            </Select>
            <Select value={archivedView} onChange={(e) => { setArchivedView(e.target.value); setPage(1); }} aria-label="Archived filter">
              <option value="exclude">Active orders</option>
              <option value="only">Archived only</option>
              <option value="include">All (incl. archived)</option>
            </Select>
            <Button variant="ghost" onClick={() => { setSearch(""); setStatus("all"); setPayment("all"); setArchivedView("exclude"); setPage(1); }}>
              Reset
            </Button>
          </div>
        </CardBody>

        <DataTable
          columns={[
            { key: "order", label: "Order" },
            { key: "customer", label: "Customer" },
            { key: "date", label: "Placed" },
            { key: "items", label: "Items", align: "center" },
            { key: "total", label: "Total", align: "right" },
            { key: "payment", label: "Payment" },
            { key: "status", label: "Status" },
            { key: "actions", label: "Actions", align: "right" },
          ]}
          rows={rows.map((order) => {
            const isUnseen = order.isSeen === false;
            return {
              _rowKey: order._id,
              _rowClassName: isUnseen ? "bg-[#800000]/[0.055] font-semibold" : undefined,
              order: (
                <button type="button" onClick={() => void openOrderDetail(order)} className="group flex items-start gap-2 text-left">
                  {isUnseen && <span title="Unseen order" aria-label="Unseen order" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#800000] ring-2 ring-[#800000]/20" />}
                  <span>
                    <span className="flex items-center gap-1.5">
                      <span className={cn("group-hover:text-[#800000] font-mono", isUnseen ? "font-extrabold text-ink-900" : "font-semibold text-ink-900")}>
                        {order.orderNumber}
                      </span>
                      {isUnseen && <span className="rounded bg-[#800000] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">New</span>}
                    </span>
                    <span className="block text-[11px] font-normal text-ink-400">
                      {order.paymentMethod === "cod" ? "COD" : titleCase(order.paymentMethod || "")}
                    </span>
                  </span>
                </button>
              ),
              customer: entityName(order.user),
              date: formatDateTime(order.createdAt),
              items: order.items.length,
              total: <span className="font-semibold text-ink-900">{formatBDT(order.pricing.total)}</span>,
              payment: (
                <Badge status={order.paymentStatus}>
                  {PAYMENT_STATUS_LABELS[order.paymentStatus] || titleCase(order.paymentStatus)}
                </Badge>
              ),
              status: (
                <Badge status={order.orderStatus} dot>
                  {ORDER_STATUS_LABELS[order.orderStatus] || titleCase(order.orderStatus)}
                </Badge>
              ),
              actions: (
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" size="icon" onClick={() => void openOrderDetail(order)} aria-label="View order">
                    <Eye className="size-4" />
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openStatus(order)}>
                    Update
                  </Button>
                </div>
              ),
            };
          })}
          empty="No orders match these filters."
        />
        <div className="border-t border-ink-100 p-4">
          <Pagination pagination={pagination} onPage={setPage} />
        </div>
      </Card>

      <Modal
        open={Boolean(statusTarget)}
        onClose={() => !updateStatus.isPending && setStatusTarget(null)}
        title="Update order status"
        description={statusTarget ? `${statusTarget.orderNumber} · ${entityName(statusTarget.user)}` : undefined}
        size="sm"
      >
        {statusTarget &&
          (() => {
            const allowedTransitions = getAllowedNextOrderStatuses(statusTarget);
            const blockedUnverifiedPrepaid = !isFulfilmentAllowed(statusTarget);
            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-ink-100 bg-ink-50/70 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-ink-500">Current status</span>
                  <Badge status={statusTarget.orderStatus} dot>
                    {ORDER_STATUS_LABELS[statusTarget.orderStatus] || titleCase(statusTarget.orderStatus)}
                  </Badge>
                </div>

                {blockedUnverifiedPrepaid && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                    <span>
                      Prepaid payment is <strong>{PAYMENT_STATUS_LABELS[statusTarget.paymentStatus] || statusTarget.paymentStatus}</strong>. Verify payment first via <strong>View order</strong> before confirming or shipping.
                    </span>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold text-ink-700">
                    Move order to <span className="text-brand-600">*</span>
                  </p>
                  {allowedTransitions.length > 0 ? (
                    <div className="grid gap-2">
                      {allowedTransitions.map((item) => {
                        const active = nextStatus === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setNextStatus(item)}
                            className={cn(
                              "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all",
                              active ? "border-[#800000] bg-brand-50/80 ring-2 ring-[#800000]/20" : "border-ink-200 bg-white hover:border-[#800000]/50",
                            )}
                          >
                            <span className="flex items-center gap-2.5">
                              <span className={cn("size-3.5 rounded-full border-2", active ? "border-[#800000] bg-[#800000]" : "border-ink-300")} />
                              <span className="font-semibold text-ink-900">{ORDER_STATUS_LABELS[item] || titleCase(item)}</span>
                            </span>
                            <Badge status={item}>{ORDER_STATUS_LABELS[item] || titleCase(item)}</Badge>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-ink-200 bg-ink-50 p-3.5 text-xs text-ink-600">
                      This order is <strong className="text-ink-900">{ORDER_STATUS_LABELS[statusTarget.orderStatus] || titleCase(statusTarget.orderStatus)}</strong> and has no further status transitions.
                    </div>
                  )}
                </div>

                {allowedTransitions.length > 0 && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-700">Status note (optional)</label>
                    <Input value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="e.g. Dispatched via courier" maxLength={200} />
                  </div>
                )}

                <div className="flex justify-end gap-2 border-t border-ink-100 pt-3">
                  <Button variant="outline" disabled={updateStatus.isPending} onClick={() => setStatusTarget(null)}>Cancel</Button>
                  {allowedTransitions.length > 0 && (
                    <Button onClick={onUpdateStatus} loading={updateStatus.isPending} disabled={!allowedTransitions.includes(nextStatus)}>
                      Save changes
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
      </Modal>

      <AdminOrderDetailModal
        detail={detail}
        setDetail={setDetail}
        userRole={user?.role}
        onRefresh={() => void refetch()}
      />
    </div>
  );
}
