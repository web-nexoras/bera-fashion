"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Archive, ArchiveRestore, CheckCircle2, ShieldAlert, Trash2, XCircle } from "lucide-react";
import { adminArchiveOrder, adminRestoreOrder, adminVerifyOrderPayment, ownerDeleteOrder } from "@/api/orders.js";
import { entityName } from "@/features/admin-dashboard/api/adminQuery";
import { UNSEEN_COUNT_QUERY_KEY } from "@/features/admin-dashboard/hooks/useAdminUnseenOrders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { NumberInput, toRequiredNumber } from "@/components/ui/number-input";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/orderStateMachine";
import { cn, formatBDT, formatDateTime, titleCase } from "@/lib/utils";

export function AdminOrderDetailModal({ detail, setDetail, userRole, onRefresh }) {
  const queryClient = useQueryClient();
  const [receivedInput, setReceivedInput] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [archiving, setArchiving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const attempts = Array.isArray(detail?.paymentAttempts) ? detail.paymentAttempts : [];
  const pendingAttempt = attempts.find((a) => a.status === "awaiting_verification" || a.status === "partial") || null;

  const isPermanentDeleteBlocked = Boolean(
    detail
    && (["paid", "overpaid", "cod_collected"].includes(detail.paymentStatus)
      || ["shipped", "delivered", "return_requested", "returned"].includes(detail.orderStatus)
      || Number(detail.receivedAmount || 0) > 0),
  );

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: UNSEEN_COUNT_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
    ]);
    if (onRefresh) onRefresh();
  };

  const handleVerifySubmit = async (action) => {
    if (!detail || verifying) return;
    if (action === "verify") {
      const num = toRequiredNumber(receivedInput);
      if (!Number.isFinite(num) || num <= 0) {
        toast.error("Enter the actual received amount (> 0 BDT) from your wallet app.");
        return;
      }
      const cumulative = Number(detail.receivedAmount || 0) + num;
      if (cumulative > Number(detail.pricing?.total || 0) && adminNote.trim().length < 4) {
        toast.error("Overpaid orders require an admin note explaining refund or adjustment.");
        return;
      }
      setVerifying(true);
      const res = await adminVerifyOrderPayment(detail._id, {
        action: "verify",
        receivedAmount: num,
        ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
      });
      setVerifying(false);
      if (!res?.success) {
        toast.error(res?.message || "Payment verification failed.");
        return;
      }
      toast.success(`Payment verified (${PAYMENT_STATUS_LABELS[res.data?.order?.paymentStatus] || "Updated"}).`);
      setReceivedInput("");
      setAdminNote("");
      setDetail((prev) => (prev ? { ...prev, ...res.data.order, paymentAttempts: [res.data.attempt, ...(prev.paymentAttempts || []).filter((a) => a._id !== res.data.attempt._id)] } : prev));
      await invalidateAll();
      return;
    }

    if (rejectReason.trim().length < 4) {
      toast.error("Enter a rejection reason (at least 4 characters).");
      return;
    }
    setVerifying(true);
    const res = await adminVerifyOrderPayment(detail._id, {
      action: "reject",
      rejectionReason: rejectReason.trim(),
      ...(adminNote.trim() ? { adminNote: adminNote.trim() } : {}),
    });
    setVerifying(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not reject payment.");
      return;
    }
    toast.success("Payment rejected and customer notified.");
    setRejectMode(false);
    setRejectReason("");
    setAdminNote("");
    setDetail((prev) => (prev ? { ...prev, ...res.data.order, paymentAttempts: [res.data.attempt, ...(prev.paymentAttempts || []).filter((a) => a._id !== res.data.attempt._id)] } : prev));
    await invalidateAll();
  };

  const handleToggleArchive = async () => {
    if (!detail || archiving) return;
    setArchiving(true);
    const res = detail.isArchived ? await adminRestoreOrder(detail._id) : await adminArchiveOrder(detail._id);
    setArchiving(false);
    if (!res?.success) {
      toast.error(res?.message || "Archive update failed.");
      return;
    }
    toast.success(detail.isArchived ? "Order restored." : "Order archived.");
    setDetail((prev) => (prev ? { ...prev, isArchived: !prev.isArchived } : prev));
    await invalidateAll();
  };

  const handleOwnerDelete = async (event) => {
    event.preventDefault();
    if (!detail || deleting) return;
    if (deleteReason.trim().length < 5) {
      toast.error("Provide a deletion reason (at least 5 characters).");
      return;
    }
    setDeleting(true);
    const res = await ownerDeleteOrder(detail._id, deleteReason.trim());
    setDeleting(false);
    if (!res?.success) {
      toast.error(res?.message || "Could not permanently delete order.");
      return;
    }
    toast.success(`Order ${detail.orderNumber} permanently deleted.`);
    setDeleteOpen(false);
    setDeleteReason("");
    setDetail(null);
    await invalidateAll();
  };

  return (
    <Modal
      open={Boolean(detail)}
      onClose={() => setDetail(null)}
      title={detail ? `Order ${detail.orderNumber}` : "Order details"}
      description={detail ? `Placed ${formatDateTime(detail.createdAt)}` : undefined}
      size="xl"
    >
      {detail && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Badge status={detail.orderStatus} dot>
                {ORDER_STATUS_LABELS[detail.orderStatus] || titleCase(detail.orderStatus)}
              </Badge>
              <Badge status={detail.paymentStatus}>
                {PAYMENT_STATUS_LABELS[detail.paymentStatus] || titleCase(detail.paymentStatus)}
              </Badge>
              <Badge tone="neutral">
                {detail.paymentMethod === "cod" ? "Cash on Delivery" : titleCase(detail.paymentMethod || "")}
              </Badge>
              {detail.isArchived && <Badge tone="neutral">Archived</Badge>}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" loading={archiving} onClick={() => void handleToggleArchive()}>
                {detail.isArchived ? <><ArchiveRestore className="size-3.5" /> Restore</> : <><Archive className="size-3.5" /> Archive</>}
              </Button>
              {userRole === "admin" && !isPermanentDeleteBlocked && (
                <Button type="button" size="sm" variant="danger" onClick={() => { setDeleteReason(""); setDeleteOpen(true); }}>
                  <Trash2 className="size-3.5" /> Delete permanently
                </Button>
              )}
            </div>
          </div>

          {detail.customerRisk?.isHighRiskCustomer && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-700" />
              <span>
                <strong>High Cancellation Risk:</strong> This customer or phone number has{" "}
                <strong>{detail.customerRisk.cancelledCount}</strong> cancelled or expired prior orders.
              </span>
            </div>
          )}

          {deleteOpen && (
            <form onSubmit={handleOwnerDelete} className="space-y-3 rounded-xl border border-red-300 bg-red-50/70 p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-red-900">
                <ShieldAlert className="size-4" /> Permanent Admin Delete (Never-Paid Orders Only)
              </p>
              <Input
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Mandatory audit reason (min 5 characters)"
                required
              />
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" variant="danger" loading={deleting}>Confirm Permanent Delete</Button>
              </div>
            </form>
          )}

          {pendingAttempt && (
            <div className="space-y-4 rounded-2xl border border-[#800000]/25 bg-[#800000]/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#800000]">Manual Payment Verification Needed</p>
                <Badge tone="warning" dot>{titleCase(pendingAttempt.provider)} · TrxID {pendingAttempt.trxId}</Badge>
              </div>

              <div className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-white p-3 border border-ink-100">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Order Total / Due</p>
                  <p className="mt-1 font-bold text-ink-900">
                    {formatBDT(detail.balanceDue > 0 ? detail.balanceDue : detail.pricing?.total)}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3 border border-ink-100">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Submitted TrxID</p>
                  <p className="mt-1 font-mono font-bold text-ink-900">{pendingAttempt.trxId}</p>
                </div>
                <div className="rounded-xl bg-white p-3 border border-ink-100">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Sender Number</p>
                  <p className="mt-1 font-mono font-semibold text-ink-800">{pendingAttempt.senderNumber}</p>
                </div>
                <div className="rounded-xl bg-white p-3 border border-ink-100">
                  <p className="text-[10px] font-bold uppercase text-ink-400">Receiving Number</p>
                  <p className="mt-1 font-mono font-semibold text-ink-800">{pendingAttempt.receivingNumber || pendingAttempt.receivingNumberMasked}</p>
                </div>
              </div>

              {pendingAttempt.screenshotUrl && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase text-ink-500">Customer Screenshot</p>
                  <a href={pendingAttempt.screenshotUrl} target="_blank" rel="noreferrer" className="inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pendingAttempt.screenshotUrl} alt="Customer payment proof" className="max-h-48 rounded-xl border border-ink-200 object-contain" />
                  </a>
                </div>
              )}

              {!rejectMode ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Amount actually received (from bKash/Nagad/Rocket app)" required>
                    <NumberInput
                      min={1}
                      allowDecimal
                      value={receivedInput}
                      onChange={setReceivedInput}
                      placeholder={String(detail.balanceDue > 0 ? detail.balanceDue : detail.pricing?.total)}
                    />
                  </Field>
                  <Field label="Admin note (required if overpaid)">
                    <Input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="e.g. Verified in bKash app; refund excess if overpaid" />
                  </Field>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button type="button" size="sm" loading={verifying} onClick={() => void handleVerifySubmit("verify")} className="bg-[#800000] text-white hover:bg-[#660000]">
                      <CheckCircle2 className="size-4" /> Confirm Received Amount
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setRejectMode(true)}>
                      <XCircle className="size-4" /> Reject Submission
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <Field label="Rejection reason (emailed to customer)" required>
                    <Textarea rows={2} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. TrxID not found in Merchant account statement" />
                  </Field>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="danger" loading={verifying} onClick={() => void handleVerifySubmit("reject")}>
                      Reject Payment
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setRejectMode(false)}>Back</Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Customer", value: entityName(detail.user) },
              { label: "Recipient", value: detail.shippingAddress.recipientName },
              { label: "Phone", value: detail.shippingAddress.phone },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-ink-100 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">{item.label}</p>
                <p className="mt-1 text-sm font-semibold text-ink-800">{item.value}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">Items</p>
            <div className="divide-y divide-ink-100 rounded-xl border border-ink-100">
              {detail.items.map((item, index) => (
                <div key={item._id ?? item.variant ?? index} className="flex items-center gap-3 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image || "/images/placeholder.svg"} alt={item.name} className="size-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-800">{item.name}</p>
                    <p className="text-[11px] text-ink-500">
                      {item.sku} {item.size ? `· ${item.size}` : ""} {item.color ? `· ${item.color}` : ""} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-ink-900">{formatBDT(item.totalPrice ?? item.price * item.quantity)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-ink-100 p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-500">Pricing & Payments</p>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between text-ink-600"><dt>Subtotal</dt><dd>{formatBDT(detail.pricing.subtotal)}</dd></div>
                <div className="flex justify-between text-ink-600"><dt>Shipping ({detail.pricing.zoneName || "Zone"})</dt><dd>{formatBDT(detail.pricing.shippingCharge)}</dd></div>
                <div className="flex justify-between text-ink-600"><dt>Discount</dt><dd>-{formatBDT(detail.pricing.discountAmount)}</dd></div>
                <div className="flex justify-between border-t border-ink-100 pt-2 font-bold text-ink-900">
                  <dt>Total</dt><dd>{formatBDT(detail.pricing.total)}</dd>
                </div>
                {detail.receivedAmount > 0 && <div className="flex justify-between text-emerald-700"><dt>Received</dt><dd>{formatBDT(detail.receivedAmount)}</dd></div>}
                {detail.balanceDue > 0 && <div className="flex justify-between font-bold text-amber-700"><dt>Balance due</dt><dd>{formatBDT(detail.balanceDue)}</dd></div>}
                {detail.overpaidBy > 0 && <div className="flex justify-between font-bold text-sky-700"><dt>Overpaid by</dt><dd>{formatBDT(detail.overpaidBy)}</dd></div>}
              </dl>
            </div>
            <div className="rounded-xl border border-ink-100 p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-500">Shipping & History</p>
              <p className="text-sm text-ink-700">{detail.shippingAddress.addressLine1}</p>
              <p className="mt-1 text-sm text-ink-600">
                {[detail.shippingAddress.area, detail.shippingAddress.upazila, detail.shippingAddress.city, detail.shippingAddress.district, detail.shippingAddress.division].filter(Boolean).join(", ")}
              </p>
              {(detail.statusHistory ?? []).length > 0 && (
                <div className="mt-4 space-y-2 border-t border-ink-100 pt-3">
                  {detail.statusHistory.map((step, index, arr) => (
                    <div key={`${step.status}-${index}`} className="flex items-start gap-2 text-[11px]">
                      <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", index === arr.length - 1 ? "bg-[#800000]" : "bg-ink-300")} />
                      <div>
                        <span className="font-semibold text-ink-700">{ORDER_STATUS_LABELS[step.status] || titleCase(step.status)}</span>{" "}
                        <span className="text-ink-400">{formatDateTime(step.updatedAt)}</span>
                        {step.note && <p className="text-ink-500">{step.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {attempts.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">All Payment Attempts</p>
              <div className="space-y-2">
                {attempts.map((att) => (
                  <div key={att._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-ink-50/40 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-mono font-bold text-ink-900">{String(att.provider || "").toUpperCase()} · {att.trxId}</span>
                      <span className="ml-2 text-ink-500">Sender: {att.senderNumber} → To: {att.receivingNumber || att.receivingNumberMasked}</span>
                      {att.rejectionReason && <p className="text-red-700">Rejected: {att.rejectionReason}</p>}
                      {att.adminNote && <p className="text-ink-600">Note: {att.adminNote}</p>}
                    </div>
                    <Badge status={att.status}>{PAYMENT_STATUS_LABELS[att.status] || titleCase(att.status)}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {detail.notes && (
            <div className="rounded-xl bg-brand-50 p-3 text-xs text-brand-800">
              <strong>Customer note:</strong> {detail.notes}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
