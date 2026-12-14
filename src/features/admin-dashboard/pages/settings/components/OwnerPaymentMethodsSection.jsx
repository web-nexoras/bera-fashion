"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Clock,
  Lock,
  Pencil,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
} from "lucide-react";
import api from "@/api/client.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatDateTime } from "@/lib/utils";

const METHODS = [
  { id: "bkash", name: "bKash", hint: "11-digit BD number (01[3-9]XXXXXXXX)" },
  { id: "nagad", name: "Nagad", hint: "11-digit BD number (01[3-9]XXXXXXXX)" },
  { id: "rocket", name: "Rocket", hint: "11-digit mobile OR 12-digit Rocket account number" },
];

export function OwnerPaymentMethodsSection({
  userRole,
  manualPaymentMethods = {},
  paymentSettingsMeta = {},
  pendingPaymentChanges = [],
  recentPaymentAuditLogs = [],
}) {
  const queryClient = useQueryClient();
  const isAdmin = userRole === "admin";
  const [editTarget, setEditTarget] = useState(null);
  const [numberInput, setNumberInput] = useState("");
  const [accountType, setAccountType] = useState("Personal");
  const [instructionsEn, setInstructionsEn] = useState("");
  const [instructionsBn, setInstructionsBn] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [removeQr, setRemoveQr] = useState(false);
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tokenOutcome, setTokenOutcome] = useState(null);
  const handledTokenRef = useRef("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const confirmToken = params.get("confirmPaymentChange");
    const revokeToken = params.get("revokePaymentChange");
    const tokenKey = confirmToken ? `c:${confirmToken}` : revokeToken ? `r:${revokeToken}` : "";
    if (!tokenKey || handledTokenRef.current === tokenKey) return;
    handledTokenRef.current = tokenKey;

    void (async () => {
      const endpoint = confirmToken
        ? "admin/payment-settings/confirm"
        : "admin/payment-settings/revoke";
      const res = await api.post(endpoint, { token: confirmToken || revokeToken });
      setTokenOutcome({
        kind: confirmToken ? "confirm" : "revoke",
        ok: Boolean(res?.data?.success),
        message: res?.data?.message || (res?.data?.success ? "Updated." : "Action failed."),
      });
      if (res?.data?.success) {
        toast.success(res.data.message);
        await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      } else {
        toast.error(res?.data?.message || "Payment confirmation link is invalid or expired.");
      }
    })();
  }, [queryClient]);

  const openEditor = (methodMeta) => {
    const existing = manualPaymentMethods?.[methodMeta.id] || {};
    setEditTarget(methodMeta);
    setNumberInput(existing.number || "");
    setAccountType(existing.accountType || "Personal");
    setInstructionsEn(existing.instructionsEn || "");
    setInstructionsBn(existing.instructionsBn || "");
    setEnabled(existing.hasNumber ? Boolean(existing.enabled) : true);
    setRemoveQr(false);
    setQrFile(null);
    setQrPreview(existing.qrImageUrl || "");
    setCurrentPassword("");
  };

  const onFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("QR image must not exceed 2 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, or WebP QR images are allowed (SVG is blocked).");
      return;
    }
    setQrFile(file);
    setRemoveQr(false);
    setQrPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!editTarget || submitting) return;
    const digits = numberInput.replace(/\D/g, "");
    if (enabled && !digits) {
      toast.error(`Enter a valid ${editTarget.name} receiving number before enabling.`);
      return;
    }
    if (!currentPassword) {
      toast.error("Re-enter your Admin password to confirm.");
      return;
    }

    const fd = new FormData();
    fd.append("number", digits);
    fd.append("accountType", accountType);
    fd.append("instructionsEn", instructionsEn);
    fd.append("instructionsBn", instructionsBn);
    fd.append("enabled", String(Boolean(enabled)));
    fd.append("removeQr", String(Boolean(removeQr)));
    fd.append("currentPassword", currentPassword);
    if (qrFile) {
      fd.append("qrImage", qrFile);
    }

    setSubmitting(true);
    try {
      const res = await api.post(`admin/payment-settings/${editTarget.id}`, fd);
      if (!res?.data?.success) {
        toast.error(res?.data?.message || "Could not submit payment setting update.");
        return;
      }
      toast.success(res.data.message || "Confirmation email sent to Admin.");
      setEditTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Manual Mobile Banking Payments (Admin Only)"
        description="bKash, Nagad and Rocket Send Money / Bangla QR settings. Changes require Admin password re-entry + 30-minute email confirmation link."
        action={
          paymentSettingsMeta?.locked ? (
            <Badge tone="danger" dot>
              Locked
            </Badge>
          ) : isAdmin ? (
            <Badge tone="brand" dot>
              Admin Control
            </Badge>
          ) : (
            <Badge tone="neutral">Masked View Only</Badge>
          )
        }
      />
      <CardBody className="space-y-5">
        {tokenOutcome && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              tokenOutcome.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            {tokenOutcome.message}
          </div>
        )}

        {paymentSettingsMeta?.locked && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red-700" />
            <div>
              <p className="font-bold">Payment settings are locked</p>
              <p className="mt-0.5">
                An Admin triggered the &ldquo;This wasn&apos;t me&rdquo; security lock. Existing active payment numbers remain safe; edits are blocked until unlocked by system administration.
              </p>
            </div>
          </div>
        )}

        {!isAdmin && (
          <div className="flex items-center gap-2.5 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-600">
            <Lock className="size-4 shrink-0 text-ink-500" />
            <span>
              Viewing masked numbers only. Only an <strong>Admin</strong> can add or edit mobile banking receiving numbers or QR codes.
            </span>
          </div>
        )}

        {paymentSettingsMeta?.lastChangedAt && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <ShieldCheck className="size-4 text-[#800000]" />
            <span>
              Last changed by{" "}
              <strong className="text-ink-900">
                {paymentSettingsMeta.lastChangedByName || paymentSettingsMeta.lastChangedByEmail || "Admin"}
              </strong>{" "}
              on <strong className="text-ink-900">{formatDateTime(paymentSettingsMeta.lastChangedAt)}</strong>
            </span>
          </div>
        )}

        {isAdmin && pendingPaymentChanges.length > 0 && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <Clock className="size-3.5" /> Pending Email Confirmations ({pendingPaymentChanges.length})
            </p>
            {pendingPaymentChanges.map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                <span>
                  <strong className="uppercase">{item.method}</strong>:{" "}
                  {item.oldValueMasked?.number || "Not set"} → {item.newValueMasked?.number || "Not set"} (expires{" "}
                  {formatDateTime(item.expiresAt)})
                </span>
                <Badge tone="warning">Old value still active for customers</Badge>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {METHODS.map((meta) => {
            const cfg = manualPaymentMethods?.[meta.id] || {};
            const configured = Boolean(cfg.hasNumber);
            return (
              <div
                key={meta.id}
                className="flex flex-col justify-between rounded-2xl border border-ink-200 bg-white p-4 shadow-soft"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display text-base font-bold text-ink-900">
                      <Smartphone className="size-4 text-[#800000]" />
                      {meta.name}
                    </span>
                    <Badge tone={configured && cfg.enabled ? "success" : "neutral"} dot>
                      {configured && cfg.enabled ? "Active" : configured ? "Paused" : "Unconfigured"}
                    </Badge>
                  </div>

                  {configured ? (
                    <div className="space-y-1.5 text-xs">
                      <p className="font-mono text-sm font-bold text-ink-900">{cfg.formattedNumber || cfg.number}</p>
                      <p className="text-ink-500">Account type: {cfg.accountType || "Personal"}</p>
                      {cfg.qrImageUrl && (
                        <div className="flex items-center gap-2 pt-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cfg.qrImageUrl}
                            alt={`${meta.name} Bangla QR`}
                            className="size-12 rounded-lg border border-ink-100 object-cover"
                          />
                          <span className="text-[11px] text-ink-500">QR uploaded</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/70 px-3 py-4 text-center text-xs text-ink-500">
                      No receiving number configured yet. Hidden from customers.
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="mt-4 pt-3 border-t border-ink-100">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={paymentSettingsMeta?.locked}
                      onClick={() => openEditor(meta)}
                    >
                      <Pencil className="size-3.5" /> {configured ? `Edit ${meta.name}` : `Configure ${meta.name}`}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isAdmin && recentPaymentAuditLogs.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-500">Recent Payment Security Audit Log</p>
            <div className="max-h-52 overflow-y-auto rounded-xl border border-ink-100">
              <table className="w-full text-left text-xs">
                <thead className="bg-ink-50 text-[11px] font-semibold text-ink-600">
                  <tr>
                    <th className="px-3 py-2">When</th>
                    <th className="px-3 py-2">Actor</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">IP</th>
                    <th className="px-3 py-2">Masked Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {recentPaymentAuditLogs.map((log) => (
                    <tr key={log._id}>
                      <td className="whitespace-nowrap px-3 py-2 text-ink-500">{formatDateTime(log.createdAt)}</td>
                      <td className="px-3 py-2 font-medium text-ink-800">{log.actorEmail || "system"}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-ink-700">{log.action}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-ink-500">{log.ip || "—"}</td>
                      <td className="px-3 py-2 text-ink-600">
                        {log.oldValueMasked?.number || "none"} → {log.newValueMasked?.number || "none"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardBody>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => !submitting && setEditTarget(null)}
        title={editTarget ? `Configure ${editTarget.name}` : "Configure Payment Method"}
        description="Pending changes are sent to your Admin email and go live only after clicking the 30-minute confirmation link."
        size="md"
      >
        {editTarget && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`${editTarget.name} receiving number`} hint={editTarget.hint}>
                <Input
                  value={numberInput}
                  onChange={(e) => setNumberInput(e.target.value.replace(/\D/g, "").slice(0, editTarget.id === "rocket" ? 12 : 11))}
                  placeholder={editTarget.id === "rocket" ? "017123456789" : "01712345678"}
                  inputMode="numeric"
                />
              </Field>
              <Field label="Account type">
                <Select value={accountType} onChange={(e) => setAccountType(e.target.value)}>
                  <option value="Personal">Personal</option>
                  <option value="PRA">PRA</option>
                  <option value="Merchant">Merchant</option>
                </Select>
              </Field>
            </div>

            <Field label="Instructions (English, optional)">
              <Textarea
                rows={2}
                value={instructionsEn}
                onChange={(e) => setInstructionsEn(e.target.value)}
                placeholder="Open app, choose Send Money, enter number & exact total, use order no. as reference."
                maxLength={600}
              />
            </Field>
            <Field label="Additional payment instructions (optional)">
              <Textarea
                rows={2}
                value={instructionsBn}
                onChange={(e) => setInstructionsBn(e.target.value)}
                placeholder="Send the exact amount and include your order number as the payment reference."
                maxLength={600}
              />
            </Field>

            <div className="space-y-2 rounded-xl border border-ink-200 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-ink-800">
                  <QrCode className="size-4 text-[#800000]" /> Bangla QR Image (JPG/PNG/WebP, max 2 MB)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-[#800000]">
                  <Upload className="size-3.5" /> Choose QR
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFileSelect} className="sr-only" />
                </label>
              </div>
              {qrPreview && !removeQr && (
                <div className="flex items-center justify-between gap-3 pt-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrPreview} alt="QR preview" className="size-20 rounded-lg border border-ink-100 object-cover" />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setQrFile(null);
                      setQrPreview("");
                      setRemoveQr(true);
                    }}
                  >
                    Remove QR
                  </Button>
                </div>
              )}
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-ink-200 px-3.5 py-2.5 text-xs font-semibold text-ink-800">
              <span>Enable {editTarget.name} for customers</span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="size-4 accent-[#800000]"
              />
            </label>

            <Field label="Re-enter Admin password" required>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required for all payment setting changes"
                required
              />
            </Field>
            <p className="-mt-3 text-xs leading-5 text-ink-500">
              Signed in with Google and don&apos;t have a password yet?{" "}
              <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
                Set one using password recovery
              </Link>
              , then return here to confirm this change.
            </p>

            <div className="flex justify-end gap-2 border-t border-ink-100 pt-3">
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Send Confirmation Email
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Card>
  );
}
