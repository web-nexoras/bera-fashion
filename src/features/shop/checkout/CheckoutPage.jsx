"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, Check, Lock, MapPin, Plus, RotateCcw, ShieldCheck, Smartphone, TicketPercent, Truck, Wallet } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { OrderSummary } from "@/components/store/order-summary";
import { ManualPayModal } from "@/components/store/manual-pay-modal";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/section-heading";
import { getAddresses } from "@/api/account.js";
import { checkout, getPaymentConfig, getShippingCharge } from "@/api/orders.js";
import { BD_DIVISIONS, getDistrictsForDivision, getUpazilasForDistrict } from "@/lib/bdGeo";
import { PENDING_ORDER_ITEM_KEY } from "@/lib/constants";
import { bangladeshPhone, postalCodeField, sanitizeDigitsInput, sanitizePhoneInput } from "@/lib/validation";
import { cn, formatBDT } from "@/lib/utils";
import { trackAnalyticsEvent } from "@/lib/analytics";

const checkoutSchema = z.object({
  recipientName: z.string().trim().min(2, "Enter the recipient's name"),
  phone: bangladeshPhone,
  addressLine1: z.string().trim().min(5, "Address must be at least 5 characters"),
  addressLine2: z.string().trim().max(120, "This field is too long").optional(),
  area: z.string().trim().max(100, "Area name is too long").optional(),
  upazila: z.string().trim().max(100, "Upazila/Thana name is too long").optional(),
  city: z.string().trim().min(2, "City / Area is required"),
  district: z.string().trim().min(2, "Select a district"),
  division: z.string().min(2, "Select a division"),
  postalCode: postalCodeField,
  couponCode: z.string().trim().optional(),
  notes: z.string().trim().max(500, "Please keep notes under 500 characters").optional(),
});

function StepHeader({ step, title, description }) {
  return (
    <div className="flex items-start gap-3 border-b border-ink-100 px-5 py-4">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#800000] text-xs font-bold text-white shadow-soft">
        {step}
      </span>
      <div>
        <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
        <p className="mt-0.5 text-xs text-ink-500">{description}</p>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { cart, summary, isLoading: cartLoading, applyCoupon, removeCoupon, clearCart, addItem } = useCart();
  const [selectedAddressId, setSelectedAddressId] = useState("new");
  const autoAppliedAddress = useRef(false);
  const restoredPendingOrder = useRef(false);
  const [restoringPendingOrder, setRestoringPendingOrder] = useState(true);
  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmValues, setConfirmValues] = useState(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("cod");
  const [redirectingToOrder, setRedirectingToOrder] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    control,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      recipientName: "",
      phone: "",
      addressLine1: "",
      addressLine2: "",
      area: "",
      upazila: "Banani",
      city: "Dhaka",
      district: "Dhaka",
      division: "Dhaka",
      postalCode: "",
      couponCode: "",
      notes: "",
    },
  });

  const divisionValue = useWatch({ control, name: "division" });
  const districtValue = useWatch({ control, name: "district" });
  const areaValue = useWatch({ control, name: "area" });

  const districtOptions = useMemo(() => getDistrictsForDivision(divisionValue), [divisionValue]);
  const upazilaOptions = useMemo(() => getUpazilasForDistrict(districtValue), [districtValue]);

  const paymentConfigQuery = useQuery({
    queryKey: ["payments", "config"],
    queryFn: async () => {
      const res = await getPaymentConfig();
      return res?.success ? res.data : null;
    },
  });

  const shippingQuery = useQuery({
    queryKey: ["shipping", "charge", districtValue || "Dhaka", areaValue || ""],
    enabled: Boolean((districtValue || "").trim().length >= 2),
    queryFn: async () => {
      const res = await getShippingCharge(districtValue || "Dhaka", areaValue || "");
      return res?.success ? res.data : null;
    },
  });

  const addressesQuery = useQuery({
    queryKey: ["addresses"],
    enabled: isAuthenticated,
    queryFn: async () => {
      const envelope = await getAddresses();
      if (!envelope.success) throw new Error(envelope.message ?? "Unable to load saved addresses");
      return envelope.data ?? [];
    },
  });

  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);

  const applyAddress = useCallback(
    (address) => {
      setSelectedAddressId(address._id);
      reset({
        ...getValues(),
        recipientName: address.recipientName,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 ?? "",
        area: address.area ?? "",
        upazila: address.upazila ?? "",
        city: address.city,
        district: address.district,
        division: address.division,
        postalCode: address.postalCode ?? "",
      });
    },
    [getValues, reset],
  );

  useEffect(() => {
    if (autoAppliedAddress.current || (selectedAddressId !== "new" && selectedAddressId !== "")) return;
    const address = addresses.find((item) => item.isDefault) ?? addresses[0];
    if (address) {
      autoAppliedAddress.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      applyAddress(address);
    }
  }, [addresses, selectedAddressId, applyAddress]);

  useEffect(() => {
    if (user?.name && !getValues("recipientName")) setValue("recipientName", user.name);
    if (user?.phone && !getValues("phone")) setValue("phone", user.phone);
  }, [user, getValues, setValue]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/sign-up?next=%2Fcheckout");
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (authLoading || cartLoading || restoredPendingOrder.current) return;
    const stored = sessionStorage.getItem(PENDING_ORDER_ITEM_KEY);
    if (!stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRestoringPendingOrder(false);
      return;
    }
    if (!isAuthenticated) {
      setRestoringPendingOrder(false);
      router.replace("/sign-up?next=%2Fcheckout");
      return;
    }
    let pendingItem;
    try {
      pendingItem = JSON.parse(stored);
    } catch {
      sessionStorage.removeItem(PENDING_ORDER_ITEM_KEY);
      setRestoringPendingOrder(false);
      return;
    }
    if (!pendingItem?.productId || !pendingItem?.variantId || !Number.isInteger(pendingItem.quantity) || pendingItem.quantity < 1) {
      sessionStorage.removeItem(PENDING_ORDER_ITEM_KEY);
      setRestoringPendingOrder(false);
      return;
    }
    restoredPendingOrder.current = true;
    void (async () => {
      const added = await addItem(pendingItem.productId, pendingItem.variantId, pendingItem.quantity);
      if (added) sessionStorage.removeItem(PENDING_ORDER_ITEM_KEY);
      setRestoringPendingOrder(false);
    })();
  }, [authLoading, cartLoading, isAuthenticated, addItem, router]);

  const trackedCheckoutStart = useRef(false);
  useEffect(() => {
    if (trackedCheckoutStart.current || cartLoading || !cart?.items?.length) return;
    trackedCheckoutStart.current = true;
    trackAnalyticsEvent({
      eventType: "checkout_start",
      quantity: cart.items.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    });
  }, [cartLoading, cart?.items]);

  const redeemCoupon = async () => {
    const value = couponInput.trim();
    if (!value || couponBusy) return;
    setCouponBusy(true);
    const ok = await applyCoupon(value);
    if (ok) {
      setCouponInput("");
      setValue("couponCode", value.toUpperCase());
    }
    setCouponBusy(false);
  };

  const fallbackDelivery =
    (districtValue || "").trim().toLowerCase() === "dhaka"
      ? (paymentConfigQuery.data?.deliveryChargeInsideDhaka ?? 80)
      : (paymentConfigQuery.data?.deliveryChargeOutsideDhaka ?? 150);
  const displayShipping =
    shippingQuery.data?.charge !== undefined ? Number(shippingQuery.data.charge) : fallbackDelivery;
  const displayZone = shippingQuery.data?.zoneName || ((districtValue || "").trim().toLowerCase() === "dhaka" ? "Inside Dhaka" : "Outside Dhaka");
  const displayTotal = Math.max(0, summary.subtotal + displayShipping - summary.discountAmount);

  const openReviewPopup = (values) => {
    if (!cart.items.length) {
      toast.error("Your bag is empty");
      return;
    }
    clearErrors("root");
    setConfirmValues(values);
  };

  const onSubmit = async (values, paymentMeta = null) => {
    if (!cart.items.length) {
      toast.error("Your bag is empty");
      return { ok: false, error: "Your bag is empty" };
    }
    setSubmitting(true);
    clearErrors("root");
    const selected = addresses.find((address) => address._id === selectedAddressId);
    const shippingAddress = {
      _id: selected?._id ?? "",
      label: selected?.label ?? "home",
      recipientName: values.recipientName,
      phone: values.phone,
      ...(user?.email ? { email: user.email } : {}),
      addressLine1: values.addressLine1,
      addressLine2: values.addressLine2 || undefined,
      area: values.area || values.upazila || undefined,
      upazila: values.upazila || undefined,
      city: values.city,
      district: values.district,
      division: values.division,
      postalCode: values.postalCode || undefined,
      isDefault: selected?.isDefault ?? false,
    };

    const envelope = await checkout(
      {
        shippingAddress,
        paymentMethod: paymentMeta?.paymentMethod || "cod",
        paymentChannel: paymentMeta?.paymentChannel,
        paymentMethodLabel: paymentMeta?.paymentMethodLabel,
        idempotencyKey: paymentMeta?.idempotencyKey,
        couponCode: values.couponCode || cart.appliedCoupon?.code || undefined,
        notes: values.notes || undefined,
      },
      paymentMeta?.idempotencyKey,
    );

    if (!envelope.success || !envelope.data?.order) {
      const details = Array.isArray(envelope.errors)
        ? envelope.errors
            .map((entry) => (typeof entry === "string" ? entry : entry?.message || null))
            .filter(Boolean)
        : [];
      const message = [envelope.message, ...details].filter(Boolean).join(" · ");
      setError("root", { message: message || "We couldn't place your order. Please try again." });
      toast.error(envelope.message ?? "Could not place your order");
      setSubmitting(false);
      return {
        ok: false,
        code: envelope.code,
        error: message || "Could not place your order",
      };
    }

    setRedirectingToOrder(true);
    await clearCart();
    setSubmitting(false);
    return { ok: true, order: envelope.data.order };
  };

  if (authLoading || !isAuthenticated) {
    return (
      <div className="container-x flex min-h-[60vh] items-center justify-center py-14">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="mx-auto h-6 w-40" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (cartLoading || restoringPendingOrder) {
    return (
      <div className="container-x py-10 sm:py-14">
        <PageHeading title="Checkout" description="Preparing your secure checkout…" />
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            {[0, 1, 2].map((index) => (
              <Card key={index} className="h-64 p-5">
                <Skeleton className="mb-5 h-6 w-1/3" />
                <Skeleton className="mb-3 h-11 w-full" />
                <Skeleton className="mb-3 h-11 w-full" />
              </Card>
            ))}
          </div>
          <Card className="h-96 p-5">
            <Skeleton className="mb-5 h-6 w-1/2" />
            <Skeleton className="mt-8 h-12 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (!cart.items.length && !confirmValues && !redirectingToOrder) {
    return (
      <div className="container-x py-10 sm:py-14">
        <PageHeading title="Checkout" />
        <div className="surface">
          <EmptyState
            icon={<Lock className="size-6" />}
            title="Nothing to check out"
            description="Add a few pieces to your bag and come back to complete your order."
            action={
              <ButtonLink href="/products" size="lg">
                Browse products
              </ButtonLink>
            }
            className="py-24"
          />
        </div>
      </div>
    );
  }

  const enabledManualMethods = Array.isArray(paymentConfigQuery.data?.manualMethods)
    ? paymentConfigQuery.data.manualMethods
    : [];
  const codEnabled = paymentConfigQuery.data?.codEnabled !== false;
  const activePaymentChoice =
    selectedPaymentMethod === "cod" && codEnabled
      ? "cod"
      : enabledManualMethods.some((m) => m.id === selectedPaymentMethod)
        ? selectedPaymentMethod
        : enabledManualMethods[0]?.id || (codEnabled ? "cod" : "");

  const METHOD_BRAND_STYLES = {
    bkash: { badgeBg: "bg-[#E2136E] text-white", short: "bK" },
    nagad: { badgeBg: "bg-[#F7941D] text-white", short: "NG" },
    rocket: { badgeBg: "bg-[#8C3494] text-white", short: "RK" },
  };

  return (
    <div className="container-x py-10 sm:py-14">
      <PageHeading
        title="Checkout"
        description="Server-verified pricing, shipping and secure payment confirmation."
        action={
          <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition-colors hover:text-brand-700">
            <ArrowLeft className="size-4" /> Back to bag
          </Link>
        }
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form id="checkout-form" onSubmit={handleSubmit(openReviewPopup)} className="space-y-5" noValidate>
          <Card className="overflow-hidden">
            <StepHeader step={1} title="Delivery address" description="Choose your division, district, upazila and delivery location." />
            <CardBody className="space-y-5">
              {isAuthenticated && addresses.length > 0 && (
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Saved addresses</p>
                    {addressesQuery.isFetching && <span className="text-[11px] text-ink-400">Loading…</span>}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addresses.map((address) => {
                      const active = selectedAddressId === address._id;
                      return (
                        <button
                          key={address._id}
                          type="button"
                          onClick={() => applyAddress(address)}
                          className={cn(
                            "rounded-xl border p-3 text-left transition-all",
                            active ? "border-[#800000] bg-brand-50 ring-2 ring-[#800000]/20" : "border-ink-200 bg-white hover:border-[#800000]/50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone={active ? "brand" : "neutral"}>{address.label}</Badge>
                            {address.isDefault && <span className="text-[10px] font-semibold text-ink-400">Default</span>}
                          </div>
                          <p className="mt-2 truncate text-sm font-bold text-ink-800">{address.recipientName}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">
                            {address.addressLine1}, {address.city}, {address.district}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAddressId("new")}
                    className={cn("mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold", selectedAddressId === "new" ? "text-[#800000]" : "text-ink-500 hover:text-[#800000]")}
                  >
                    <Plus className="size-3.5" /> Use a new address
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Recipient name" required error={errors.recipientName?.message}>
                  <Input {...register("recipientName")} placeholder="e.g. Ayesha Rahman" autoComplete="name" />
                </Field>
                <Field label="Phone number" required error={errors.phone?.message}>
                  <Input
                    {...register("phone")}
                    placeholder="e.g. 01712345678"
                    inputMode="tel"
                    autoComplete="tel"
                    onInput={(e) => {
                      e.currentTarget.value = sanitizePhoneInput(e.currentTarget.value);
                    }}
                  />
                </Field>

                <Field label="Division" required error={errors.division?.message}>
                  <Select
                    {...register("division")}
                    onChange={(e) => {
                      const nextDiv = e.target.value;
                      setValue("division", nextDiv);
                      const nextDistricts = getDistrictsForDivision(nextDiv);
                      const firstDistrict = nextDistricts[0] || "";
                      setValue("district", firstDistrict);
                      const nextUpazilas = getUpazilasForDistrict(firstDistrict);
                      setValue("upazila", nextUpazilas[0] || "");
                      if (firstDistrict) setValue("city", firstDistrict);
                    }}
                  >
                    {BD_DIVISIONS.map((div) => (
                      <option key={div} value={div}>{div}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="District" required error={errors.district?.message}>
                  <Select
                    {...register("district")}
                    onChange={(e) => {
                      const nextDist = e.target.value;
                      setValue("district", nextDist);
                      const nextUpazilas = getUpazilasForDistrict(nextDist);
                      setValue("upazila", nextUpazilas[0] || "");
                      setValue("city", nextUpazilas[0] || nextDist);
                    }}
                  >
                    {districtOptions.map((dist) => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                    {!districtOptions.includes(districtValue) && districtValue && (
                      <option value={districtValue}>{districtValue}</option>
                    )}
                  </Select>
                </Field>

                <Field label="Upazila / Thana" error={errors.upazila?.message}>
                  {upazilaOptions.length > 0 ? (
                    <Select
                      {...register("upazila")}
                      onChange={(e) => {
                        setValue("upazila", e.target.value);
                        if (e.target.value) setValue("city", e.target.value);
                      }}
                    >
                      <option value="">Select Upazila / Thana</option>
                      {upazilaOptions.map((upazila) => (
                        <option key={upazila} value={upazila}>{upazila}</option>
                      ))}
                    </Select>
                  ) : (
                    <Input {...register("upazila")} placeholder="e.g. Sadar" />
                  )}
                </Field>

                <Field label="Area / Neighbourhood" error={errors.area?.message}>
                  <Input {...register("area")} placeholder="e.g. Block B, Banani" />
                </Field>

                <Field label="City / Town" required error={errors.city?.message}>
                  <Input {...register("city")} placeholder="e.g. Dhaka" autoComplete="address-level2" />
                </Field>

                <Field label="Postal code" error={errors.postalCode?.message}>
                  <Input
                    {...register("postalCode")}
                    placeholder="e.g. 1213"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    onInput={(e) => {
                      e.currentTarget.value = sanitizeDigitsInput(e.currentTarget.value, 10);
                    }}
                  />
                </Field>

                <Field label="Full street address" required error={errors.addressLine1?.message} className="sm:col-span-2">
                  <Input {...register("addressLine1")} placeholder="House 12, Road 5, Block B" autoComplete="address-line1" />
                </Field>

                <Field label="Apartment / Landmark (optional)" error={errors.addressLine2?.message} className="sm:col-span-2">
                  <Input {...register("addressLine2")} placeholder="Floor, flat number or nearby landmark" autoComplete="address-line2" />
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#800000]/15 bg-[#800000]/[0.03] px-4 py-3 text-xs">
                <span className="flex items-center gap-2 font-semibold text-ink-800">
                  <Truck className="size-4 text-[#800000]" /> Delivery zone: <strong>{displayZone}</strong>
                </span>
                <span className="font-bold text-[#800000]" data-testid="checkout-shipping-fee">
                  Shipping: {formatBDT(displayShipping)}
                </span>
              </div>
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <StepHeader step={2} title="Select payment method" description="Pick Cash on Delivery or a Mobile Banking wallet, then confirm via Pay now." />
            <CardBody>
              <div role="radiogroup" aria-label="Checkout payment method" className="grid gap-3 sm:grid-cols-2">
                {codEnabled && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={activePaymentChoice === "cod"}
                    onClick={() => setSelectedPaymentMethod("cod")}
                    className={cn(
                      "flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all",
                      activePaymentChoice === "cod"
                        ? "border-[#800000] bg-brand-50/70 ring-2 ring-[#800000]/20"
                        : "border-ink-200 bg-white hover:border-[#800000]/50",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-[#800000]">
                        <Wallet className="size-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink-900">Cash on Delivery</p>
                        <p className="mt-1 text-xs text-ink-500">Pay cash when your parcel arrives.</p>
                      </div>
                    </div>
                    {activePaymentChoice === "cod" && (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#800000] text-white">
                        <Check className="size-3" />
                      </span>
                    )}
                  </button>
                )}

                {enabledManualMethods.map((method) => {
                  const active = activePaymentChoice === method.id;
                  const brand = METHOD_BRAND_STYLES[method.id] || {
                    badgeBg: "bg-[#800000] text-white",
                    short: method.name.slice(0, 2).toUpperCase(),
                  };
                  return (
                    <button
                      key={method.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedPaymentMethod(method.id)}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all",
                        active
                          ? "border-[#800000] bg-brand-50/70 ring-2 ring-[#800000]/20"
                          : "border-ink-200 bg-white hover:border-[#800000]/50",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-xs", brand.badgeBg)}>
                          {brand.short}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-ink-900">{method.name}</p>
                          <p className="mt-1 text-xs text-ink-500">
                            {method.accountType || "Personal"} · Send Money / QR (TrxID)
                          </p>
                        </div>
                      </div>
                      {active && (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#800000] text-white">
                          <Check className="size-3" />
                        </span>
                      )}
                    </button>
                  );
                })}

                {enabledManualMethods.length === 0 && (
                  <div className="flex items-start gap-3 rounded-xl border border-dashed border-ink-200 bg-ink-50/50 p-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-[#800000]">
                      <Smartphone className="size-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink-900">Mobile Banking (TrxID)</p>
                      <p className="mt-1 text-xs text-ink-500">
                        Enable bKash, Nagad or Rocket in Admin Settings → Payments to accept wallet transfers.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <StepHeader step={3} title="Review & place order" description="Coupon codes and optional delivery notes." />
            <CardBody className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-700">Coupon code</label>
                <div className="flex gap-2">
                  <Input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void redeemCoupon();
                      }
                    }}
                    placeholder="Enter coupon code"
                    aria-label="Coupon code"
                    disabled={couponBusy}
                  />
                  <Button type="button" variant="secondary" onClick={() => void redeemCoupon()} loading={couponBusy} disabled={!couponInput.trim()} className="shrink-0">
                    <TicketPercent className="size-4" /> Apply
                  </Button>
                </div>
                {cart.appliedCoupon && (
                  <p className="mt-2 text-xs font-semibold text-emerald-600">
                    {cart.appliedCoupon.code} is applied — {formatBDT(summary.discountAmount)} off.
                  </p>
                )}
              </div>

              <Field label="Order notes" hint="Delivery instructions (optional)." error={errors.notes?.message}>
                <Textarea {...register("notes")} placeholder="e.g. Call before delivery…" />
              </Field>

              {errors.root?.message && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{errors.root.message}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-brand-50/60 px-4 py-3.5 text-[11px] font-semibold text-brand-800">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4" /> Server price lock</span>
                <span className="inline-flex items-center gap-1.5"><Truck className="size-4" /> {displayZone}: {formatBDT(displayShipping)}</span>
                <span className="inline-flex items-center gap-1.5"><RotateCcw className="size-4" /> Easy returns</span>
              </div>
            </CardBody>
          </Card>
        </form>

        <div className="lg:sticky lg:top-24">
          <OrderSummary
            summary={{ ...summary, shippingCharge: displayShipping, total: displayTotal }}
            items={cart.items}
            appliedCoupon={cart.appliedCoupon}
            onRemoveCoupon={removeCoupon}
            action={
              <Button type="submit" form="checkout-form" size="lg" loading={submitting} className="w-full bg-[#800000] text-white hover:bg-[#660000]">
                {submitting ? "Processing…" : `Pay now · ${formatBDT(displayTotal)}`}
              </Button>
            }
          >
            <div className="rounded-xl bg-ink-50 px-3 py-2.5 text-[11px] leading-relaxed text-ink-500">
              <Lock className="mr-1 inline size-3" />
              Exact totals are calculated securely on our server.
            </div>
          </OrderSummary>
        </div>
      </div>

      <ManualPayModal
        open={Boolean(confirmValues)}
        initialMethod={activePaymentChoice}
        checkoutSummary={
          confirmValues
            ? {
                subtotal: summary.subtotal,
                shippingCharge: displayShipping,
                discountAmount: summary.discountAmount,
                total: displayTotal,
                itemCount: cart.items.length,
                recipientName: confirmValues.recipientName,
                phone: confirmValues.phone,
              }
            : null
        }
        onCheckoutSubmit={(paymentMeta) => onSubmit(confirmValues, paymentMeta)}
        onClose={(createdOrder, completedFlow) => {
          setConfirmValues(null);
          if (!completedFlow && createdOrder?._id) {
            router.push(`/account/orders/${createdOrder._id}`);
          }
        }}
      />
    </div>
  );
}
