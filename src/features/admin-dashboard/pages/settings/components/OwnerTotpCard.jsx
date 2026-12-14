"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import api from "@/api/client.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function OwnerTotpCard({ role, totpEnabled, onStatusChanged }) {
  const queryClient = useQueryClient();
  const [setupOpen, setSetupOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");

  if (role !== "admin") return null;

  const startSetup = async () => {
    setLoadingSetup(true);
    try {
      const res = await api.post("auth/2fa/setup");
      if (!res?.data?.success) {
        toast.error(res?.data?.message || "Could not initialize 2-step verification.");
        return;
      }
      setSetupData(res.data.data);
      setCode("");
      setCurrentPassword("");
      setSetupOpen(true);
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleEnable = async (event) => {
    event.preventDefault();
    if (!setupData?.secretBase32 || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post("auth/2fa/enable", {
        secret: setupData.secretBase32,
        code: code.trim(),
        currentPassword,
      });
      if (!res?.data?.success) {
        toast.error(res?.data?.message || "Could not enable 2-step verification.");
        return;
      }
      toast.success("Admin 2-step verification (TOTP) enabled.");
      setSetupOpen(false);
      setSetupData(null);
      setCode("");
      setCurrentPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      if (onStatusChanged) onStatusChanged();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisable = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post("auth/2fa/disable", {
        code: code.trim(),
        currentPassword,
      });
      if (!res?.data?.success) {
        toast.error(res?.data?.message || "Could not disable 2-step verification.");
        return;
      }
      toast.success("2-step verification disabled.");
      setDisableOpen(false);
      setCode("");
      setCurrentPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      if (onStatusChanged) onStatusChanged();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {!totpEnabled && (
        <div
          role="alert"
          data-testid="owner-totp-warning"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold">Enable 2-Step Verification (TOTP) on your Admin account</p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                Your Admin account controls store payment receiving numbers and order deletions. Protect it with an authenticator app.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => void startSetup()} loading={loadingSetup}>
            <KeyRound className="size-4" /> Set up 2FA now
          </Button>
        </div>
      )}

      <Card>
        <CardHeader
          title="Admin 2-Step Verification (TOTP)"
          description="Authenticator app protection recommended for all Admin accounts"
          action={
            totpEnabled ? (
              <Badge tone="success" dot>
                Enabled
              </Badge>
            ) : (
              <Badge tone="warning" dot>
                Recommended
              </Badge>
            )
          }
        />
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-ink-600">
            {totpEnabled ? (
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="size-5 shrink-0 text-amber-600" />
            )}
            <span>
              {totpEnabled
                ? "Authenticator app TOTP protection is active for your Admin account."
                : "2-step verification is not enabled yet."}
            </span>
          </div>
          {totpEnabled ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCode("");
                setCurrentPassword("");
                setDisableOpen(true);
              }}
            >
              Disable 2FA
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={() => void startSetup()} loading={loadingSetup}>
              <ShieldCheck className="size-4" /> Enable TOTP 2FA
            </Button>
          )}
        </CardBody>
      </Card>

      <Modal open={setupOpen} onClose={() => !submitting && setSetupOpen(false)} title="Enable Admin 2-Step Verification" size="sm">
        <form onSubmit={handleEnable} className="space-y-4">
          <p className="text-xs leading-5 text-ink-600">
            Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code and your current password.
          </p>
          {setupData?.qrDataUrl && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-ink-100 bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setupData.qrDataUrl} alt="TOTP setup QR code" className="size-44 rounded-lg" />
              <p className="break-all text-center font-mono text-[11px] text-ink-500">
                Secret: {setupData.secretBase32}
              </p>
            </div>
          )}
          <Field label="6-digit authenticator code" required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              inputMode="numeric"
              maxLength={6}
              required
            />
          </Field>
          <Field label="Current Admin password" required>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Re-enter password"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSetupOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Verify & Enable
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={disableOpen} onClose={() => !submitting && setDisableOpen(false)} title="Disable 2-Step Verification" size="sm">
        <form onSubmit={handleDisable} className="space-y-4">
          <Field label="6-digit authenticator code" required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              inputMode="numeric"
              maxLength={6}
              required
            />
          </Field>
          <Field label="Current Admin password" required>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Re-enter password"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDisableOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={submitting}>
              Disable 2FA
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
