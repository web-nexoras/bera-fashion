"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  Banknote,
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
} from "lucide-react";
import {
  changeOrderPaymentMethod,
  getPaymentConfig,
  sendCodOtp,
  submitManualPayment,
  verifyCodOtp,
} from "@/api/orders.js";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn, formatBDT } from "@/lib/utils";
import { sanitizePhoneInput } from "@/lib/validation";

const METHOD_BADGES = {
  bkash: { bg: "bg-[#E2136E] text-white", short: "bK", label: "bKash" },
  nagad: { bg: "bg-[#F7941D] text-white", short: "NG", label: "Nagad" },
  rocket: { bg: "bg-[#8C3494] text-white", short: "RK", label: "Rocket" },
};

const TRX_FORMATS = {
  bkash: /^[A-Z0-9]{8,14}$/,
  nagad: /^[A-Z0-9]{8,20}$/,
  rocket: /^[A-Z0-9]{8,20}$/,
};

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `bera-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function CopyButton({ value, label = "Copy" }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value || ""));
      setCopied(true);
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy automatically.");
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={`Copy ${label}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:border-[#800000] hover:text-[#800000]"
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function ManualPayModalBody({
  onClose,
  order = null,
  checkoutSummary = null,
  onCheckoutSubmit = null,
  initialMethod = "",
  initialError = "",
}) {
  const router = useRouter();
  const [config, setConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState("");
  const [selectedMethod, setSelectedMethod] = useState(initialMethod);

  const [trxId, setTrxId] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  // First-time COD OTP verification state
  const [codOtpRequired, setCodOtpRequired] = useState(false);
  const [codOtpSent, setCodOtpSent] = useState(false);
  const [codOtpCode, setCodOtpCode] = useState("");
  const [codOtpBusy, setCodOtpBusy] = useState(false);

  const [createdOrder, setCreatedOrder] = useState(order);
  const idempotencyRef = useRef(null);
  const trxInputId = useId();
  const senderInputId = useId();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setConfigLoading(true);
      setConfigError("");
      const res = await getPaymentConfig();
      if (cancelled) return;
      if (!res?.success || !res?.data) {
        setConfigError(res?.message || "Unable to load active payment methods.");
        setConfigLoading(false);
        return;
      }
      setConfig(res.data);
      const manualList = Array.isArray(res.data.manualMethods) ? res.data.manualMethods : [];
      setSelectedMethod((prev) => {
        if (prev === "cod" && res.data.codEnabled) return "cod";
        if (manualList.some((m) => m.id === prev)) return prev;
        if (manualList.length > 0) return manualList[0].id;
        return res.data.codEnabled ? "cod" : "";
      });
      setConfigLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const targetOrder = createdOrder || order;
  const manualMethods = Array.isArray(config?.manualMethods) ? config.manualMethods : [];
  const activeManual = manualMethods.find((m) => m.id === selectedMethod) || null;
  const isCod = selectedMethod === "cod";

  const amountDue = Number(
    targetOrder?.balanceDue > 0
      ? targetOrder.balanceDue
      : targetOrder?.pricing?.total ?? checkoutSummary?.total ?? 0,
  );
  const subtotal = Number(targetOrder?.pricing?.subtotal ?? checkoutSummary?.subtotal ?? amountDue);
  const shippingCharge = Number(targetOrder?.pricing?.shippingCharge ?? checkoutSummary?.shippingCharge ?? 0);
  const discountAmount = Number(targetOrder?.pricing?.discountAmount ?? checkoutSummary?.discountAmount ?? 0);
  const recipientPhone = targetOrder?.shippingAddress?.phone || checkoutSummary?.phone || "";
  const displayOrderRef = targetOrder?.orderNumber || "Assigned upon submission";

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Screenshot must not exceed 2 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, or WebP screenshots are allowed.");
      return;
    }
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleRequestCodOtp = async () => {
    if (!recipientPhone || codOtpBusy) return;
    setCodOtpBusy(true);
    try {
      const res = await sendCodOtp(recipientPhone);
      if (!res?.success) {
        toast.error(res?.message || "Could not send verification OTP.");
        return;
      }
      setCodOtpSent(true);
      toast.success("6-digit verification code sent to your mobile number.");
    } finally {
      setCodOtpBusy(false);
    }
  };

  const handleVerifyCodOtp = async () => {
    if (!recipientPhone || codOtpCode.length !== 6 || codOtpBusy) return;
    setCodOtpBusy(true);
    try {
      const res = await verifyCodOtp(recipientPhone, codOtpCode);
      if (!res?.success) {
        toast.error(res?.message || "Invalid verification code.");
        return;
      }
      setCodOtpRequired(false);
      toast.success("Phone verified! Confirm Cash on Delivery now.");
    } finally {
      setCodOtpBusy(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (submitting || !selectedMethod) return;
    setErrorMessage("");
    setFieldErrors({});

    if (!isCod) {
      const cleanTrx = trxId.trim().toUpperCase().replace(/\s+/g, "");
      const cleanSender = senderNumber.replace(/\D/g, "");
      const errs = {};
      if (!TRX_FORMATS[selectedMethod]?.test(cleanTrx)) {
        errs.trxId = "Enter a valid 8-20 character Transaction ID (TrxID).";
      }
      if (!/^01[3-9]\d{8}$/.test(cleanSender)) {
        errs.senderNumber = "Enter a valid 11-digit BD mobile number (01[3-9]XXXXXXXX).";
      }
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    }

    setSubmitting(true);
    if (!idempotencyRef.current) {
      idempotencyRef.current = createIdempotencyKey();
    }

    try {
      let activeOrderDoc = targetOrder;

      // Step 1: Create order on checkout or switch payment method on existing unpaid order
      if (!activeOrderDoc?._id) {
        if (typeof onCheckoutSubmit !== "function") {
          setSubmitting(false);
          return;
        }
        const outcome = await onCheckoutSubmit({
          paymentMethod: selectedMethod,
          paymentChannel: isCod ? "cod" : "mobile_banking",
          paymentMethodLabel: isCod ? "Cash on Delivery" : activeManual?.name || selectedMethod,
          idempotencyKey: idempotencyRef.current,
        });
        if (!outcome?.ok && !outcome?.createdOrder) {
          if (outcome?.code === "COD_OTP_REQUIRED") {
            setCodOtpRequired(true);
          }
          setErrorMessage(outcome?.error || "Could not place order.");
          setSubmitting(false);
          return;
        }
        activeOrderDoc = outcome.order || outcome.createdOrder;
        setCreatedOrder(activeOrderDoc);
      } else if (activeOrderDoc.paymentMethod !== selectedMethod) {
        const switchRes = await changeOrderPaymentMethod(activeOrderDoc._id, selectedMethod);
        if (!switchRes?.success) {
          if (switchRes?.code === "COD_OTP_REQUIRED") setCodOtpRequired(true);
          setErrorMessage(switchRes?.message || "Could not switch payment method.");
          setSubmitting(false);
          return;
        }
        activeOrderDoc = switchRes.data;
        setCreatedOrder(activeOrderDoc);
      }

      if (isCod) {
        if (config?.codRequireAdvanceShipping && manualMethods.length > 0) {
          toast.info("COD order created. Please pay the delivery charge to complete dispatch setup.");
          setSelectedMethod(manualMethods[0].id);
          setSubmitting(false);
          return;
        }
        onClose(activeOrderDoc, true);
        router.push(`/account/orders/${activeOrderDoc._id}?placed=1`);
        return;
      }

      // Step 2: Submit manual Send Money TrxID & optional screenshot
      const fd = new FormData();
      fd.append("orderId", activeOrderDoc._id);
      fd.append("provider", selectedMethod);
      fd.append("trxId", trxId.trim().toUpperCase().replace(/\s+/g, ""));
      fd.append("senderNumber", senderNumber.replace(/\D/g, ""));
      if (screenshotFile) {
        fd.append("screenshot", screenshotFile);
      }

      const submitRes = await submitManualPayment(fd);
      if (!submitRes?.success) {
        setErrorMessage(submitRes?.message || "Could not submit payment details.");
        toast.error(submitRes?.message || "Payment submission failed.");
        setSubmitting(false);
        return;
      }

      toast.success("Payment submitted! Our team will verify before shipping.");
      onClose(submitRes.data?.order || activeOrderDoc, true);
      router.push(
        `/order/success?orderId=${encodeURIComponent(activeOrderDoc._id)}&orderNumber=${encodeURIComponent(activeOrderDoc.orderNumber)}&submitted=1`,
      );
    } catch {
      setErrorMessage("Could not reach payment service. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={() => !submitting && onClose(targetOrder, false)}
      title="Complete Payment"
      description={
        targetOrder?.orderNumber
          ? `Order ${targetOrder.orderNumber} — Choose a payment option`
          : "Choose how you'd like to pay"
      }
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#800000]/20 bg-[#800000]/[0.03] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Order reference</p>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="font-mono text-sm font-bold text-ink-900">{displayOrderRef}</p>
                {targetOrder?.orderNumber && <CopyButton value={targetOrder.orderNumber} label="Order No." />}
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                {targetOrder?.balanceDue > 0 ? "Balance due" : "Exact total payable"}
              </p>
              <div className="mt-0.5 flex items-center justify-end gap-2">
                <span className="font-display text-2xl font-bold text-[#800000]" data-testid="payment-readonly-amount">
                  {formatBDT(amountDue)}
                </span>
                <CopyButton value={amountDue} label="Amount" />
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1 border-t border-[#800000]/10 pt-2.5 text-xs text-ink-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery charge</span>
              <span>{shippingCharge === 0 ? "Complimentary" : formatBDT(shippingCharge)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>−{formatBDT(discountAmount)}</span>
              </div>
            )}
          </div>
        </div>

        {configLoading ? (
          <div className="rounded-xl border border-ink-100 bg-ink-50 p-5 text-center text-xs text-ink-500">
            Loading enabled payment methods…
          </div>
        ) : configError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">{configError}</div>
        ) : !config?.codEnabled && manualMethods.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            No payment methods are currently enabled by the store owner. Please try again later.
          </div>
        ) : (
          <>
            <div role="radiogroup" aria-label="Payment method" className="grid gap-2.5 sm:grid-cols-2">
              {manualMethods.map((method) => {
                const badge = METHOD_BADGES[method.id] || { bg: "bg-[#800000] text-white", short: "MB", label: method.name };
                const active = selectedMethod === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedMethod(method.id);
                      setErrorMessage("");
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                      active
                        ? "border-[#800000] bg-[#800000]/[0.05] ring-2 ring-[#800000]/20"
                        : "border-ink-200 bg-white hover:border-[#800000]/50",
                    )}
                  >
                    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-xs", badge.bg)}>
                      {badge.short}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink-900">{method.name}</span>
                      <span className="block truncate text-[11px] text-ink-500">{method.accountType} · Send Money</span>
                    </span>
                  </button>
                );
              })}

              {config?.codEnabled && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCod}
                  onClick={() => {
                    setSelectedMethod("cod");
                    setErrorMessage("");
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                    isCod
                      ? "border-[#800000] bg-[#800000]/[0.05] ring-2 ring-[#800000]/20"
                      : "border-ink-200 bg-white hover:border-[#800000]/50",
                  )}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink-800 text-white">
                    <Banknote className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">Cash on Delivery</span>
                    <span className="block truncate text-[11px] text-ink-500">Pay cash upon delivery</span>
                  </span>
                </button>
              )}
            </div>

            {activeManual && (
              <div className="space-y-4 rounded-2xl border border-ink-200 bg-ink-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#800000]/20 bg-white p-3.5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                      Send Money to {activeManual.name} ({activeManual.accountType})
                    </p>
                    <p className="mt-1 font-mono text-lg font-extrabold text-[#800000]" data-testid="manual-receiving-number">
                      {activeManual.formattedNumber || activeManual.number}
                    </p>
                  </div>
                  <CopyButton value={activeManual.number} label={`${activeManual.name} number`} />
                </div>

                {activeManual.qrImageUrl && (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-ink-100 bg-white p-3 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">Or scan Bangla QR</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeManual.qrImageUrl}
                      alt={`${activeManual.name} Bangla QR`}
                      className="size-36 rounded-lg border border-ink-100 object-contain"
                    />
                  </div>
                )}

                <div className="space-y-1.5 rounded-xl bg-white p-3.5 text-xs leading-5 text-ink-700">
                  <p className="font-bold text-ink-900">Step-by-step instructions:</p>
                  <ol className="list-decimal space-y-1 pl-4">
                    <li>Open your {activeManual.name} app and choose <strong>Send Money</strong> (or scan QR).</li>
                    <li>
                      Enter number <strong>{activeManual.number}</strong> and send exact amount <strong>{formatBDT(amountDue)}</strong>.
                    </li>
                    <li>Enter your Order Reference in Reference if prompted, then copy your Transaction ID below.</li>
                  </ol>
                  <p className="pt-1 text-ink-600">
                    বাংলায়: আপনার {activeManual.name} অ্যাপ থেকে <strong>Send Money</strong> অপশনে গিয়ে{" "}
                    <strong>{activeManual.number}</strong> নম্বরে ঠিক <strong>{formatBDT(amountDue)}</strong> পাঠান এবং নিচে Transaction ID (TrxID) লিখুন।
                  </p>
                  {activeManual.instructionsEn && <p className="pt-1 text-ink-600">{activeManual.instructionsEn}</p>}
                  {activeManual.instructionsBn && <p className="text-ink-600">{activeManual.instructionsBn}</p>}
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-4 text-amber-950">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700" />
                  <span>
                    Your payment is verified by our team before shipping. Never share your PIN or OTP with anyone. Sending a different amount delays your order.
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Transaction ID (TrxID)" htmlFor={trxInputId} required error={fieldErrors.trxId}>
                    <Input
                      id={trxInputId}
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      placeholder="e.g. BKA94X72LM"
                      maxLength={20}
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="Sender mobile number" htmlFor={senderInputId} required error={fieldErrors.senderNumber}>
                    <Input
                      id={senderInputId}
                      type="tel"
                      inputMode="tel"
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(sanitizePhoneInput(e.target.value))}
                      placeholder="e.g. 01712345678"
                      maxLength={14}
                      autoComplete="tel"
                    />
                  </Field>
                </div>

                <div className="rounded-xl border border-ink-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-700">Payment screenshot (optional, max 2 MB)</span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-[#800000]">
                      <Upload className="size-3.5" /> Attach screenshot
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="sr-only" />
                    </label>
                  </div>
                  {screenshotPreview && (
                    <div className="mt-2 flex items-center justify-between gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={screenshotPreview} alt="Payment proof preview" className="h-16 rounded-lg border border-ink-100 object-cover" />
                      <Button type="button" size="sm" variant="ghost" onClick={() => { setScreenshotFile(null); setScreenshotPreview(""); }}>
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {isCod && (
              <div className="space-y-3 rounded-2xl border border-ink-200 bg-ink-50/50 p-4 text-xs text-ink-700">
                <p className="font-semibold text-ink-900">Cash on Delivery selected</p>
                <p>Pay in cash when your parcel arrives. No online gateway fee applies.</p>

                {codOtpRequired && (
                  <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
                    <p className="flex items-center gap-1.5 font-bold">
                      <KeyRound className="size-4" /> First-time COD phone verification required
                    </p>
                    {!codOtpSent ? (
                      <Button type="button" size="sm" onClick={() => void handleRequestCodOtp()} loading={codOtpBusy}>
                        Send OTP to {recipientPhone}
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Input
                          value={codOtpCode}
                          onChange={(e) => setCodOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="6-digit OTP"
                          maxLength={6}
                        />
                        <Button type="button" size="sm" onClick={() => void handleVerifyCodOtp()} loading={codOtpBusy}>
                          Verify OTP
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {errorMessage && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-ink-100 pt-3">
          <Button type="button" variant="outline" onClick={() => onClose(targetOrder, false)} disabled={submitting}>
            Close
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmitPayment()}
            loading={submitting}
            disabled={configLoading || !selectedMethod || submitting}
            className="bg-[#800000] text-white hover:bg-[#660000]"
          >
            {submitting ? (
              "Submitting…"
            ) : isCod ? (
              <>
                <Banknote className="size-4" /> Confirm Cash on Delivery · {formatBDT(amountDue)}
              </>
            ) : (
              <>
                {errorMessage ? <RefreshCw className="size-4" /> : <Smartphone className="size-4" />}
                Submit {activeManual?.name || "Payment"} TrxID · {formatBDT(amountDue)}
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ManualPayModal({ open, ...props }) {
  if (!open) return null;
  return <ManualPayModalBody {...props} />;
}
