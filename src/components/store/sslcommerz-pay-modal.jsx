"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/feedback";
import { getPaymentConfig, initiateOrderPayment } from "@/api/orders.js";
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiryInput,
  validateCardPreview,
} from "@/lib/cardValidation";
import { cn, formatBDT } from "@/lib/utils";

const MOBILE_PROVIDER_STYLES = {
  bkash: { badgeBg: "bg-[#E2136E] text-white", short: "bK" },
  nagad: { badgeBg: "bg-[#F26522] text-white", short: "NG" },
  rocket: { badgeBg: "bg-[#8C3494] text-white", short: "RK" },
  upay: { badgeBg: "bg-[#0072BC] text-[#FFD200]", short: "UP" },
};

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `pay-${crypto.randomUUID()}`;
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function CardBrandBadge({ brandId }) {
  if (brandId === "visa") {
    return (
      <span className="inline-flex items-center rounded bg-[#1A1F71] px-2 py-0.5 text-[10px] font-black tracking-wider text-white">
        VISA
      </span>
    );
  }
  if (brandId === "mastercard") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
        <span className="inline-flex items-center -space-x-1.5">
          <span className="size-3 rounded-full bg-[#EB001B]" />
          <span className="size-3 rounded-full bg-[#F79E1B]/90" />
        </span>
        MC
      </span>
    );
  }
  if (brandId === "amex") {
    return (
      <span className="inline-flex items-center rounded bg-[#006FCF] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white">
        AMEX
      </span>
    );
  }
  return <CreditCard className="size-4 text-white/80" />;
}

function InputBrandIcon({ brandId }) {
  if (brandId === "visa" || brandId === "mastercard" || brandId === "amex") {
    return (
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
        <CardBrandBadge brandId={brandId} />
      </span>
    );
  }
  return (
    <CreditCard
      aria-hidden="true"
      className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"
    />
  );
}

function SSLCommerzPayModalBody({
  onClose,
  order = null,
  checkoutSummary = null,
  onCheckoutSubmit = null,
  allowCod = false,
  initialChannel = "mobile_banking",
  initialError = "",
  secondaryAction = null,
}) {
  const [config, setConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState("");

  const [channel, setChannel] = useState(initialChannel);
  const [selectedProviderId, setSelectedProviderId] = useState("");

  // Local card preview state — strictly validated in browser and NEVER sent to our server.
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [cardErrors, setCardErrors] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [gatewayUrl, setGatewayUrl] = useState("");
  const [activeOrder, setActiveOrder] = useState(order);

  const idempotencyRef = useRef(null);

  const cardNumberId = useId();
  const cardNameId = useId();
  const cardExpiryId = useId();
  const cardCvcId = useId();

  useEffect(() => {
    let cancelled = false;
    async function loadConfig() {
      setConfigLoading(true);
      setConfigError("");
      const res = await getPaymentConfig();
      if (cancelled) return;
      if (!res?.success || !res?.data) {
        setConfigError(res?.message || "Could not load payment provider settings.");
        setConfigLoading(false);
        return;
      }
      setConfig(res.data);
      const enabledMobile = (res.data.mobileBankingProviders || []).filter((p) => p.enabled);
      if (enabledMobile.length > 0) {
        setSelectedProviderId((prev) => prev || enabledMobile[0].id);
      }
      setConfigLoading(false);
    }
    void loadConfig();
    return () => {
      cancelled = true;
    };
  }, []);

  const targetOrder = activeOrder || order;
  const amountDue = Number(
    targetOrder?.pricing?.total ?? checkoutSummary?.total ?? 0,
  );
  const subtotal = Number(
    targetOrder?.pricing?.subtotal ?? checkoutSummary?.subtotal ?? amountDue,
  );
  const shippingCharge = Number(
    targetOrder?.pricing?.shippingCharge ?? checkoutSummary?.shippingCharge ?? 0,
  );
  const discountAmount = Number(
    targetOrder?.pricing?.discountAmount ?? checkoutSummary?.discountAmount ?? 0,
  );
  const itemCount = Array.isArray(targetOrder?.items)
    ? targetOrder.items.length
    : Number(checkoutSummary?.itemCount ?? 0);
  const recipientSummary =
    targetOrder?.shippingAddress?.recipientName || checkoutSummary?.recipientName || "";

  const mobileProviders = (config?.mobileBankingProviders || []).filter((p) => p.enabled);
  const selectedProvider =
    mobileProviders.find((p) => p.id === selectedProviderId) || mobileProviders[0] || null;
  const codAllowed = Boolean(allowCod && !targetOrder && (config?.codEnabled ?? true));

  const detectedBrand = detectCardBrand(cardNumber);

  const clearCardMemory = () => {
    setCardNumber("");
    setCardName("");
    setCardExpiry("");
    setCardCvc("");
    setCardErrors({});
  };

  const handlePaySubmit = async () => {
    if (submitting) return;
    setErrorMessage("");

    if (channel === "mobile_banking") {
      if (!selectedProvider) {
        setErrorMessage("Please select a mobile banking wallet provider.");
        return;
      }
    } else if (channel === "card") {
      const check = validateCardPreview({
        number: cardNumber,
        name: cardName,
        expiry: cardExpiry,
        cvc: cardCvc,
      });
      if (!check.valid) {
        setCardErrors(check.errors);
        return;
      }
      setCardErrors({});
    }

    setSubmitting(true);

    if (!idempotencyRef.current) {
      idempotencyRef.current = createIdempotencyKey();
    }
    const idempotencyKey = idempotencyRef.current;

    const isCod = channel === "cod";
    const metaPayload = isCod
      ? {
          paymentMethod: "cod",
          paymentChannel: "cod",
          paymentMethodLabel: "Cash on Delivery",
          idempotencyKey,
        }
      : channel === "mobile_banking"
        ? {
            paymentMethod: "sslcommerz",
            paymentChannel: "mobile_banking",
            providerCode: selectedProvider.gatewayCode,
            paymentMethodLabel: selectedProvider.name,
            idempotencyKey,
          }
        : {
            paymentMethod: "sslcommerz",
            paymentChannel: "card",
            providerCode: detectedBrand.id,
            paymentMethodLabel: `${detectedBrand.label} Card`,
            idempotencyKey,
          };

    // Never transmit raw card number, expiry, or CVC — wipe local memory immediately before calling API.
    if (channel === "card") {
      clearCardMemory();
    }

    try {
      // Case 1: Order already exists (retry / "Pay again" flow)
      if (targetOrder?._id) {
        const envelope = await initiateOrderPayment(targetOrder._id, metaPayload);
        const nextUrl = envelope?.data?.gatewayUrl;
        if (!envelope?.success || !nextUrl) {
          const msg =
            envelope?.message ||
            "Unable to connect to SSLCommerz payment gateway right now. Please try again.";
          setErrorMessage(msg);
          toast.error(msg);
          setSubmitting(false);
          return;
        }
        setGatewayUrl(nextUrl);
        toast.info("Redirecting to SSLCommerz secure gateway...");
        window.location.assign(nextUrl);
        return;
      }

      // Case 2: Checkout creation + gateway initialization
      if (typeof onCheckoutSubmit !== "function") {
        setSubmitting(false);
        return;
      }
      const outcome = await onCheckoutSubmit(metaPayload);
      if (!outcome?.ok) {
        if (outcome?.createdOrder) {
          setActiveOrder(outcome.createdOrder);
        }
        if (outcome?.error) {
          setErrorMessage(outcome.error);
        }
        setSubmitting(false);
        return;
      }

      if (outcome.paymentUrl) {
        setGatewayUrl(outcome.paymentUrl);
        toast.info("Redirecting to SSLCommerz secure gateway...");
        window.location.assign(outcome.paymentUrl);
      }
    } catch {
      const msg = "Could not reach payment service. Please try again.";
      setErrorMessage(msg);
      toast.error(msg);
      setSubmitting(false);
    }
  };

  const buttonLabel = submitting
    ? "Connecting to gateway…"
    : channel === "cod"
      ? `Confirm Cash on Delivery · ${formatBDT(amountDue)}`
      : channel === "mobile_banking" && selectedProvider
        ? errorMessage
          ? `Retry ${selectedProvider.name} · ${formatBDT(amountDue)}`
          : `Pay ${formatBDT(amountDue)} with ${selectedProvider.name}`
        : errorMessage
          ? `Retry Card Payment · ${formatBDT(amountDue)}`
          : `Proceed to Card Gateway · ${formatBDT(amountDue)}`;

  return (
    <Modal
      open={true}
      onClose={() => {
        if (!submitting || gatewayUrl) {
          clearCardMemory();
          onClose(targetOrder);
        }
      }}
      title="Secure Payment"
      description={
        targetOrder?.orderNumber
          ? `Order ${targetOrder.orderNumber} — Select how you'd like to pay.`
          : "Choose your preferred payment method to complete your order."
      }
      size="md"
    >
      <div className="space-y-5">
        {/* Order Summary Strip */}
        <div className="rounded-2xl border border-[#800000]/20 bg-gradient-to-br from-[#800000]/6 via-white to-[#C9A24B]/10 p-4 dark:border-[#800000]/40 dark:from-[#800000]/20 dark:via-ink-900 dark:to-ink-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                {targetOrder?.orderNumber ? "Order Reference" : "Order Summary"}
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink-900">
                {targetOrder?.orderNumber || recipientSummary || "BERA FASHION"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {config?.sandboxMode && (
                <Badge tone="warning" className="text-[10px]">
                  Sandbox
                </Badge>
              )}
              <Badge tone="brand" className="gap-1">
                <ShieldCheck className="size-3.5" /> SSLCommerz Secured
              </Badge>
            </div>
          </div>

          <div className="mt-3 space-y-1 border-t border-[#800000]/15 pt-3 text-xs text-ink-600 dark:border-ink-700">
            <div className="flex justify-between">
              <span>
                Subtotal {itemCount > 0 ? `(${itemCount} item${itemCount > 1 ? "s" : ""})` : ""}
              </span>
              <span>{formatBDT(subtotal)}</span>
            </div>
            {shippingCharge > 0 && (
              <div className="flex justify-between">
                <span>Delivery charge</span>
                <span>{formatBDT(shippingCharge)}</span>
              </div>
            )}
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Discount</span>
                <span>− {formatBDT(discountAmount)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-[#800000]/15 pt-2.5 dark:border-ink-700">
              <span className="text-sm font-bold text-ink-900">Total payable</span>
              <span className="font-display text-2xl font-bold text-[#800000]">
                {formatBDT(amountDue)}
              </span>
            </div>
          </div>
        </div>

        {/* Selectable Method Cards */}
        <div
          role="radiogroup"
          aria-label="Payment method"
          className={cn("grid gap-2.5", codAllowed ? "sm:grid-cols-3" : "sm:grid-cols-2")}
        >
          <button
            type="button"
            role="radio"
            aria-checked={channel === "mobile_banking"}
            onClick={() => {
              setChannel("mobile_banking");
              setCardErrors({});
            }}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800000]",
              channel === "mobile_banking"
                ? "border-[#800000] bg-[#800000]/6 ring-2 ring-[#800000]/20 dark:bg-[#800000]/20"
                : "border-ink-200 bg-white hover:border-[#800000]/50 dark:border-ink-700 dark:bg-ink-900",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#800000] text-white">
              <Smartphone className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink-900">Mobile Banking</span>
              <span className="mt-0.5 block text-[11px] text-ink-500">
                bKash, Nagad, Rocket &amp; Upay
              </span>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={channel === "card"}
            onClick={() => setChannel("card")}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800000]",
              channel === "card"
                ? "border-[#800000] bg-[#800000]/6 ring-2 ring-[#800000]/20 dark:bg-[#800000]/20"
                : "border-ink-200 bg-white hover:border-[#800000]/50 dark:border-ink-700 dark:bg-ink-900",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#800000] text-white">
              <CreditCard className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-ink-900">Card</span>
              <span className="mt-0.5 block text-[11px] text-ink-500">
                Visa, Mastercard &amp; Amex
              </span>
            </span>
          </button>

          {codAllowed && (
            <button
              type="button"
              role="radio"
              aria-checked={channel === "cod"}
              onClick={() => {
                setChannel("cod");
                setCardErrors({});
              }}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800000]",
                channel === "cod"
                  ? "border-[#800000] bg-[#800000]/6 ring-2 ring-[#800000]/20 dark:bg-[#800000]/20"
                  : "border-ink-200 bg-white hover:border-[#800000]/50 dark:border-ink-700 dark:bg-ink-900",
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#800000] text-white">
                <Wallet className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink-900">Cash on Delivery</span>
                <span className="mt-0.5 block text-[11px] text-ink-500">
                  Pay cash at your doorstep
                </span>
              </span>
            </button>
          )}
        </div>

        {/* Channel Panel */}
        {channel === "mobile_banking" && (
          <div className="space-y-3 rounded-xl border border-ink-100 bg-ink-50/60 p-4 dark:border-ink-700 dark:bg-ink-800/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-600">
                Select Mobile Wallet
              </p>
              <span className="text-[11px] text-ink-500">Powered by SSLCommerz</span>
            </div>

            {configLoading ? (
              <div className="grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((idx) => (
                  <Skeleton key={idx} className="h-14 rounded-xl" />
                ))}
              </div>
            ) : configError ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {configError}
              </p>
            ) : mobileProviders.length === 0 ? (
              <p className="rounded-lg border border-ink-200 bg-white p-3 text-xs text-ink-500 dark:border-ink-700 dark:bg-ink-900">
                Mobile banking wallets are temporarily unavailable. Please choose Card or Cash on Delivery.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {mobileProviders.map((provider) => {
                  const style = MOBILE_PROVIDER_STYLES[provider.id] || {
                    badgeBg: "bg-[#800000] text-white",
                    short: provider.name.slice(0, 2).toUpperCase(),
                  };
                  const active = selectedProvider?.id === provider.id;
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedProviderId(provider.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800000]",
                        active
                          ? "border-[#800000] bg-white ring-2 ring-[#800000]/20 shadow-sm dark:bg-ink-900"
                          : "border-ink-200 bg-white/80 hover:border-[#800000]/40 dark:border-ink-700 dark:bg-ink-900/60",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tracking-tight shadow-sm",
                          style.badgeBg,
                        )}
                      >
                        {style.short}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ink-900">
                          {provider.name}
                        </span>
                        <span className="block truncate text-[10px] text-ink-500">
                          {provider.tagline || "Instant mobile payment"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {channel === "card" && (
          <div className="space-y-4 rounded-xl border border-ink-100 bg-ink-50/50 p-4 dark:border-ink-700 dark:bg-ink-800/40">
            {/* Live Interactive Card Preview */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#800000] via-[#5c0018] to-[#2c0510] p-5 text-white shadow-soft">
              <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-[#C9A24B]/15 blur-xl" />
              <div className="flex items-center justify-between">
                <div className="h-7 w-10 rounded-md bg-gradient-to-br from-[#e7c979] to-[#b58a2d] opacity-90" />
                <CardBrandBadge brandId={detectedBrand.id} />
              </div>

              <p className="mt-5 font-mono text-base tracking-[0.18em] text-white/95 sm:text-lg">
                {cardNumber || "•••• •••• •••• ••••"}
              </p>

              <div className="mt-5 flex items-end justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-widest text-white/60">Cardholder</p>
                  <p className="mt-0.5 truncate font-semibold uppercase tracking-wide">
                    {cardName || "YOUR NAME"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[9px] uppercase tracking-widest text-white/60">Expires</p>
                  <p className="mt-0.5 font-mono font-semibold">{cardExpiry || "MM/YY"}</p>
                </div>
              </div>
            </div>

            {/* Client-only validated fields (never transmitted to our backend) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Card number"
                required
                error={cardErrors.number}
                className="sm:col-span-2"
              >
                <div className="relative">
                  <Input
                    id={cardNumberId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="4532 •••• •••• ••••"
                    value={cardNumber}
                    onChange={(event) => {
                      setCardNumber(formatCardNumber(event.target.value));
                      if (cardErrors.number) {
                        setCardErrors((prev) => ({ ...prev, number: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(cardErrors.number)}
                    className="pr-20 font-mono"
                  />
                  <InputBrandIcon brandId={detectedBrand.id} />
                </div>
              </Field>

              <Field
                label="Name on card"
                required
                error={cardErrors.name}
                className="sm:col-span-2"
              >
                <Input
                  id={cardNameId}
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. AYESHA RAHMAN"
                  value={cardName}
                  onChange={(event) => {
                    setCardName(event.target.value);
                    if (cardErrors.name) {
                      setCardErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(cardErrors.name)}
                />
              </Field>

              <Field label="Expiry (MM/YY)" required error={cardErrors.expiry}>
                <Input
                  id={cardExpiryId}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="MM/YY"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={(event) => {
                    setCardExpiry(formatExpiryInput(event.target.value));
                    if (cardErrors.expiry) {
                      setCardErrors((prev) => ({ ...prev, expiry: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(cardErrors.expiry)}
                  className="font-mono"
                />
              </Field>

              <Field
                label={`CVC (${detectedBrand.id === "amex" ? "4" : "3"} digits)`}
                required
                error={cardErrors.cvc}
              >
                <Input
                  id={cardCvcId}
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={detectedBrand.id === "amex" ? "••••" : "•••"}
                  maxLength={4}
                  value={cardCvc}
                  onChange={(event) => {
                    setCardCvc(event.target.value.replace(/\D/g, "").slice(0, 4));
                    if (cardErrors.cvc) {
                      setCardErrors((prev) => ({ ...prev, cvc: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(cardErrors.cvc)}
                  className="font-mono"
                />
              </Field>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
              <span>
                Security notice: Your card details are validated locally as a preview only and are <strong>never sent to or stored by BERA servers</strong>. Clicking proceed redirects you directly to SSLCommerz&apos;s encrypted hosted card page.
              </span>
            </div>
          </div>
        )}

        {channel === "cod" && (
          <div className="rounded-xl border border-ink-100 bg-ink-50/70 p-4 text-xs text-ink-600 dark:border-ink-700 dark:bg-ink-800/50">
            <p className="font-semibold text-ink-900">Cash on Delivery selected</p>
            <p className="mt-1">
              Pay <strong>{formatBDT(amountDue)}</strong> in cash to the courier when your parcel arrives.
            </p>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">Payment could not be completed</p>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {gatewayUrl ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold">Payment session ready — redirecting…</p>
                <p className="mt-1 text-xs opacity-90">
                  If you are not redirected automatically within a few seconds, click below to open the gateway page.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <a
                href={gatewayUrl}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#800000] px-5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-[#660000]"
              >
                Open SSLCommerz Gateway <ExternalLink className="size-4" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 border-t border-ink-100 pt-4 dark:border-ink-800 sm:flex-row sm:items-center sm:justify-between">
            <div>{secondaryAction}</div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => {
                  clearCardMemory();
                  onClose(targetOrder);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="lg"
                loading={submitting}
                disabled={channel === "mobile_banking" && !selectedProvider && !configLoading}
                onClick={() => void handlePaySubmit()}
                className="bg-[#800000] text-white hover:bg-[#660000]"
              >
                {errorMessage ? (
                  <RefreshCw className="size-4" />
                ) : (
                  <Lock className="size-4" />
                )}
                {buttonLabel}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/**
 * Shared payment modal supporting Checkout ("Mobile Banking", "Card", "Cash on Delivery")
 * and unpaid order retry ("Pay again").
 */
export function SSLCommerzPayModal({
  open,
  onClose,
  order = null,
  checkoutSummary = null,
  onCheckoutSubmit = null,
  allowCod = false,
  initialChannel = "mobile_banking",
  initialError = "",
  secondaryAction = null,
}) {
  if (!open || (!order && !checkoutSummary)) return null;
  return (
    <SSLCommerzPayModalBody
      key={`${order?._id || order?.orderNumber || "checkout"}-${initialChannel}-${initialError}`}
      onClose={onClose}
      order={order}
      checkoutSummary={checkoutSummary}
      onCheckoutSubmit={onCheckoutSubmit}
      allowCod={allowCod}
      initialChannel={initialChannel}
      initialError={initialError}
      secondaryAction={secondaryAction}
    />
  );
}
