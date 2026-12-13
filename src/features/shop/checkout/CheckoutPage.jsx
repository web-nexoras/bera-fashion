"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, CheckCircle2, CreditCard, ExternalLink, Lock, MapPin, Plus, RotateCcw, ShieldCheck, TicketPercent, Truck, Wallet, } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { OrderSummary } from "@/components/store/order-summary";
import { SSLCommerzPayModal } from "@/components/store/sslcommerz-pay-modal";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeading } from "@/components/ui/section-heading";
import { getAddresses } from "@/api/account.js";
import { checkout } from "@/api/orders.js";
import { BANGLADESH_DIVISIONS, PENDING_ORDER_ITEM_KEY } from "@/lib/constants";
import { bangladeshPhone, postalCodeField, sanitizeDigitsInput, sanitizePhoneInput } from "@/lib/validation";
import { cn, formatBDT } from "@/lib/utils";
const checkoutSchema = z.object({
    recipientName: z.string().trim().min(2, "Enter the recipient's name"),
    phone: bangladeshPhone,
    addressLine1: z.string().trim().min(5, "Address must be at least 5 characters"),
    addressLine2: z.string().trim().max(120, "This field is too long").optional(),
    city: z.string().trim().min(2, "City name must be at least 2 characters"),
    district: z.string().trim().min(2, "District name must be at least 2 characters"),
    division: z.string().min(2, "Select a division"),
    postalCode: postalCodeField,
    paymentMethod: z.enum(["cod", "sslcommerz"]),
    couponCode: z.string().trim().optional(),
    notes: z.string().trim().max(500, "Please keep notes under 500 characters").optional(),
});
function StepHeader({ step, title, description }) {
    return (<div className="flex items-start gap-3 border-b border-ink-100 px-5 py-4">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white shadow-soft">
        {step}
      </span>
      <div>
        <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
        <p className="mt-0.5 text-xs text-ink-500">{description}</p>
      </div>
    </div>);
}
export default function CheckoutPage() {
    const router = useRouter();
    const { user, isAuthenticated, isLoading: authLoading } = useAuth();
    const { cart, summary, isLoading: cartLoading, applyCoupon, removeCoupon, clearCart, addItem, } = useCart();
    const [selectedAddressId, setSelectedAddressId] = useState("new");
    const autoAppliedAddress = useRef(false);
    const restoredPendingOrder = useRef(false);
    const [restoringPendingOrder, setRestoringPendingOrder] = useState(true);
    const [couponInput, setCouponInput] = useState("");
    const [couponBusy, setCouponBusy] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [confirmValues, setConfirmValues] = useState(null);
    const [gatewayRedirectUrl, setGatewayRedirectUrl] = useState("");
    const [retryPaymentState, setRetryPaymentState] = useState(null);
    const { register, handleSubmit, reset, getValues, setValue, control, setError, clearErrors, formState: { errors }, } = useForm({
        resolver: zodResolver(checkoutSchema),
        defaultValues: {
            recipientName: "",
            phone: "",
            addressLine1: "",
            addressLine2: "",
            city: "",
            district: "",
            division: "Dhaka",
            postalCode: "",
            paymentMethod: "cod",
            couponCode: "",
            notes: "",
        },
    });
    const paymentMethod = useWatch({ control, name: "paymentMethod" });
    const addressesQuery = useQuery({
        queryKey: ["addresses"],
        enabled: isAuthenticated,
        queryFn: async () => {
            const envelope = await getAddresses();
            if (!envelope.success) {
                throw new Error(envelope.message ?? "Unable to load saved addresses");
            }
            return envelope.data ?? [];
        },
    });
    const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);
    const applyAddress = useCallback((address) => {
        setSelectedAddressId(address._id);
        reset({
            ...getValues(),
            recipientName: address.recipientName,
            phone: address.phone,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2 ?? "",
            city: address.city,
            district: address.district,
            division: address.division,
            postalCode: address.postalCode ?? "",
        });
    }, [getValues, reset]);
    useEffect(() => {
        if (autoAppliedAddress.current || (selectedAddressId !== "new" && selectedAddressId !== ""))
            return;
        const address = addresses.find((item) => item.isDefault) ?? addresses[0];
        if (address) {
            autoAppliedAddress.current = true;
            // One-time hydration of the form from the saved address after the query resolves.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            applyAddress(address);
        }
    }, [addresses, selectedAddressId, applyAddress]);
    useEffect(() => {
        if (user?.name && !getValues("recipientName"))
            setValue("recipientName", user.name);
        if (user?.phone && !getValues("phone"))
            setValue("phone", user.phone);
    }, [user, getValues, setValue]);
    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.replace("/sign-up?next=%2Fcheckout");
        }
    }, [authLoading, isAuthenticated, router]);
    useEffect(() => {
        if (authLoading || cartLoading || restoredPendingOrder.current)
            return;
        const stored = sessionStorage.getItem(PENDING_ORDER_ITEM_KEY);
        if (!stored) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- Finish the one-time sessionStorage hydration check.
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
        }
        catch {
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
            if (added)
                sessionStorage.removeItem(PENDING_ORDER_ITEM_KEY);
            setRestoringPendingOrder(false);
        })();
    }, [authLoading, cartLoading, isAuthenticated, addItem, router]);
    const redeemCoupon = async () => {
        const value = couponInput.trim();
        if (!value || couponBusy)
            return;
        setCouponBusy(true);
        const ok = await applyCoupon(value);
        if (ok) {
            setCouponInput("");
            setValue("couponCode", value.toUpperCase());
        }
        setCouponBusy(false);
    };
    const districtValue = useWatch({ control, name: "district" });
    const estimatedDelivery = (districtValue || "").trim().toLowerCase() === "dhaka" ? 80 : 150;
    const displayShipping = summary.shippingCharge > 0 ? summary.shippingCharge : estimatedDelivery;
    const displayTotal = Math.max(0, summary.subtotal + displayShipping - summary.discountAmount);
    const openReviewPopup = (values) => {
        if (!cart.items.length) {
            toast.error("Your bag is empty");
            return;
        }
        clearErrors("root");
        setConfirmValues(values);
    };
    const onSubmit = async (values) => {
        if (!cart.items.length) {
            toast.error("Your bag is empty");
            return;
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
            city: values.city,
            district: values.district,
            division: values.division,
            postalCode: values.postalCode || undefined,
            isDefault: selected?.isDefault ?? false,
        };
        const envelope = await checkout({
            shippingAddress,
            paymentMethod: values.paymentMethod,
            couponCode: values.couponCode || cart.appliedCoupon?.code || undefined,
            notes: values.notes || undefined,
        });
        if (!envelope.success || !envelope.data?.order) {
            const details = Array.isArray(envelope.errors)
                ? envelope.errors
                    .map((entry) => {
                    if (typeof entry === "string")
                        return entry;
                    if (entry && typeof entry === "object" && "message" in entry) {
                        const message = entry.message;
                        return typeof message === "string" ? message : null;
                    }
                    return null;
                })
                    .filter((entry) => Boolean(entry))
                : [];
            const message = [envelope.message, ...details].filter(Boolean).join(" · ");
            setError("root", { message: message || "We couldn't place your order. Please try again." });
            toast.error(envelope.message ?? "Could not place your order");
            setSubmitting(false);
            setConfirmValues(null);
            return;
        }
        if (envelope.data.paymentUrl) {
            setGatewayRedirectUrl(envelope.data.paymentUrl);
            toast.info("Redirecting to SSLCommerz payment gateway...");
            void clearCart();
            window.location.assign(envelope.data.paymentUrl);
            return;
        }
        await clearCart();
        setConfirmValues(null);
        setSubmitting(false);
        if (values.paymentMethod === "sslcommerz") {
            const gatewayError = envelope.data.paymentInitError || "SSLCommerz gateway could not be started automatically. Retry payment below.";
            toast.warning("Order created — retry SSLCommerz payment in the popup.");
            setRetryPaymentState({ order: envelope.data.order, error: gatewayError });
            return;
        }
        toast.success(envelope.message || "Order placed successfully");
        router.push(`/account/orders/${envelope.data.order._id}?placed=1`);
    };
    if (authLoading || !isAuthenticated) {
        return (<div className="container-x flex min-h-[60vh] items-center justify-center py-14">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="mx-auto h-6 w-40"/>
          <Skeleton className="h-32 w-full rounded-2xl"/>
        </div>
      </div>);
    }
    if (cartLoading || restoringPendingOrder) {
        return (<div className="container-x py-10 sm:py-14">
        <PageHeading title="Checkout" description="Preparing your secure checkout…"/>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            {[0, 1, 2].map((index) => (<Card key={index} className="h-64 p-5">
                <Skeleton className="mb-5 h-6 w-1/3"/>
                <Skeleton className="mb-3 h-11 w-full"/>
                <Skeleton className="mb-3 h-11 w-full"/>
                <Skeleton className="h-11 w-2/3"/>
              </Card>))}
          </div>
          <Card className="h-96 p-5">
            <Skeleton className="mb-5 h-6 w-1/2"/>
            <Skeleton className="mb-3 h-4 w-full"/>
            <Skeleton className="mb-3 h-4 w-4/5"/>
            <Skeleton className="mt-8 h-12 w-full"/>
          </Card>
        </div>
      </div>);
    }
    if (!cart.items.length && retryPaymentState?.order) {
        return (<div className="container-x py-10 sm:py-14">
        <PageHeading title="Complete Payment" description="Finish your online payment to confirm this order."/>
        <div className="surface p-8 text-center">
          <p className="text-sm font-semibold text-ink-700">
            Order <span className="font-bold text-ink-900">{retryPaymentState.order.orderNumber}</span> has been created and awaits SSLCommerz payment.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setRetryPaymentState((prev) => (prev ? { ...prev } : prev))}>
              <CreditCard className="size-4"/> Complete SSLCommerz Payment
            </Button>
            <ButtonLink href={`/account/orders/${retryPaymentState.order._id}`} variant="outline">
              View order details
            </ButtonLink>
          </div>
        </div>
        <SSLCommerzPayModal
          open={Boolean(retryPaymentState?.order)}
          order={retryPaymentState?.order}
          initialError={retryPaymentState?.error}
          onClose={() => {
            const orderId = retryPaymentState?.order?._id;
            setRetryPaymentState(null);
            if (orderId) {
              router.push(`/account/orders/${orderId}`);
            }
          }}
          secondaryAction={
            retryPaymentState?.order?._id ? (
              <ButtonLink
                href={`/account/orders/${retryPaymentState.order._id}`}
                variant="ghost"
                size="sm"
              >
                View order details
              </ButtonLink>
            ) : null
          }
        />
      </div>);
    }
    if (!cart.items.length && !gatewayRedirectUrl) {
        return (<div className="container-x py-10 sm:py-14">
        <PageHeading title="Checkout"/>
        <div className="surface">
          <EmptyState icon={<Lock className="size-6"/>} title="Nothing to check out" description="Add a few pieces to your bag and come back to complete your order." action={<ButtonLink href="/products" size="lg">
                Browse products
              </ButtonLink>} className="py-24"/>
        </div>
      </div>);
    }
    return (<div className="container-x py-10 sm:py-14">
      <PageHeading title="Checkout" description="A few details and your order is on its way." action={<Link href="/cart" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition-colors hover:text-brand-700">
            <ArrowLeft className="size-4"/> Back to bag
          </Link>}/>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form id="checkout-form" onSubmit={handleSubmit(openReviewPopup)} className="space-y-5" noValidate>
          <Card className="overflow-hidden">
            <StepHeader step={1} title="Delivery address" description="Where should we send your order?"/>
            <CardBody className="space-y-5">
              {isAuthenticated && (<div>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Saved addresses</p>
                    {addressesQuery.isFetching && <span className="text-[11px] text-ink-400">Loading…</span>}
                  </div>
                  {authLoading || addressesQuery.isPending ? (<div className="grid gap-2 sm:grid-cols-2">
                      <Skeleton className="h-24"/>
                      <Skeleton className="h-24"/>
                    </div>) : addresses.length ? (<div className="grid gap-2 sm:grid-cols-2">
                      {addresses.map((address) => {
                    const active = selectedAddressId === address._id;
                    return (<button key={address._id} type="button" onClick={() => applyAddress(address)} className={cn("rounded-xl border p-3 text-left transition-all", active
                            ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100"
                            : "border-ink-200 bg-white hover:border-brand-300")}>
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone={active ? "brand" : "neutral"}>{address.label}</Badge>
                              {address.isDefault && <span className="text-[10px] font-semibold text-ink-400">Default</span>}
                            </div>
                            <p className="mt-2 truncate text-sm font-bold text-ink-800">{address.recipientName}</p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">
                              {address.addressLine1}, {address.city}, {address.district}
                            </p>
                          </button>);
                })}
                    </div>) : null}

                  <button type="button" onClick={() => setSelectedAddressId("new")} className={cn("mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors", selectedAddressId === "new" ? "text-brand-700" : "text-ink-500 hover:text-brand-700")}>
                    <Plus className="size-3.5"/> Use a new address
                  </button>
                </div>)}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Recipient name" required error={errors.recipientName?.message}>
                  <Input {...register("recipientName")} placeholder="e.g. Ayesha Rahman" autoComplete="name"/>
                </Field>
                <Field label="Phone number" required error={errors.phone?.message}>
                  <Input {...register("phone")} placeholder="e.g. 01712345678" inputMode="tel" autoComplete="tel" onInput={(event) => { event.currentTarget.value = sanitizePhoneInput(event.currentTarget.value); }}/>
                </Field>
                <Field label="Address line 1" required error={errors.addressLine1?.message} className="sm:col-span-2">
                  <Input {...register("addressLine1")} placeholder="House 12, Road 5, Block B" autoComplete="address-line1"/>
                </Field>
                <Field label="Address line 2" error={errors.addressLine2?.message} className="sm:col-span-2">
                  <Input {...register("addressLine2")} placeholder="Apartment, floor or nearby landmark (optional)" autoComplete="address-line2"/>
                </Field>
                <Field label="City / Area" required error={errors.city?.message}>
                  <Input {...register("city")} placeholder="e.g. Banani" autoComplete="address-level2"/>
                </Field>
                <Field label="District" required error={errors.district?.message}>
                  <Input {...register("district")} placeholder="e.g. Dhaka" autoComplete="address-level3"/>
                </Field>
                <Field label="Division" required error={errors.division?.message}>
                  <Select {...register("division")} autoComplete="address-level1">
                    {BANGLADESH_DIVISIONS.map((division) => (<option key={division} value={division}>
                        {division}
                      </option>))}
                  </Select>
                </Field>
                <Field label="Postal code" error={errors.postalCode?.message}>
                  <Input {...register("postalCode")} placeholder="e.g. 1213" inputMode="numeric" autoComplete="postal-code" onInput={(event) => { event.currentTarget.value = sanitizeDigitsInput(event.currentTarget.value, 10); }}/>
                </Field>
              </div>
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <StepHeader step={2} title="Payment method" description="Choose how you'd like to pay."/>
            <CardBody className="grid gap-3 sm:grid-cols-2">
              <label className="cursor-pointer">
                <input type="radio" value="cod" {...register("paymentMethod")} className="sr-only"/>
                <div className={cn("flex h-full items-start gap-3 rounded-xl border p-4 transition-all", paymentMethod === "cod"
            ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100"
            : "border-ink-200 bg-white hover:border-brand-300")}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                    <Wallet className="size-5"/>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">Cash on delivery</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-500">
                      Pay in cash when your order arrives at your door.
                    </span>
                  </span>
                  <span className={cn("mt-1 size-4 shrink-0 rounded-full border-2", paymentMethod === "cod" ? "border-brand-600 bg-brand-600 ring-2 ring-brand-100" : "border-ink-300")}/>
                </div>
              </label>

              <label className="cursor-pointer">
                <input type="radio" value="sslcommerz" {...register("paymentMethod")} className="sr-only"/>
                <div className={cn("flex h-full items-start gap-3 rounded-xl border p-4 transition-all", paymentMethod === "sslcommerz"
            ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100"
            : "border-ink-200 bg-white hover:border-brand-300")}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                    <CreditCard className="size-5"/>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">SSLCommerz</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-500">
                      Secure online payment via cards, bKash and mobile banking.
                    </span>
                  </span>
                  <span className={cn("mt-1 size-4 shrink-0 rounded-full border-2", paymentMethod === "sslcommerz"
            ? "border-brand-600 bg-brand-600 ring-2 ring-brand-100"
            : "border-ink-300")}/>
                </div>
              </label>
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <StepHeader step={3} title="Review & place order" description="Last touches before we pack your order."/>
            <CardBody className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-700">Coupon code</label>
                <div className="flex gap-2">
                  <Input value={couponInput} onChange={(event) => setCouponInput(event.target.value.toUpperCase())} onKeyDown={(event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                void redeemCoupon();
            }
        }} placeholder="Enter coupon code (e.g. SAVE20)" aria-label="Coupon code" disabled={couponBusy}/>
                  <Button type="button" variant="secondary" onClick={() => void redeemCoupon()} loading={couponBusy} disabled={!couponInput.trim()} className="shrink-0">
                    <TicketPercent className="size-4"/> Apply
                  </Button>
                </div>
                {cart.appliedCoupon && (<p className="mt-2 text-xs font-semibold text-emerald-600">
                    {cart.appliedCoupon.code} is applied — {formatBDT(summary.discountAmount)} off.
                  </p>)}
              </div>

              <Field label="Order notes" hint="Delivery instructions or a note for our team (optional)." error={errors.notes?.message}>
                <Textarea {...register("notes")} placeholder="e.g. Please call before delivery…"/>
              </Field>

              {errors.root?.message && (<div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 size-4 shrink-0"/>
                  <span>{errors.root.message}</span>
                </div>)}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-brand-50/60 px-4 py-3.5 text-[11px] font-semibold text-brand-800">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4"/> Secure checkout</span>
                <span className="inline-flex items-center gap-1.5"><Truck className="size-4"/> Fast delivery</span>
                <span className="inline-flex items-center gap-1.5"><RotateCcw className="size-4"/> Easy returns</span>
                <span className="inline-flex items-center gap-1.5"><MapPin className="size-4"/> Nationwide shipping</span>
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
              <Button type="submit" form="checkout-form" size="lg" loading={submitting} className="w-full">
                {submitting ? "Processing…" : `Review & Pay · ${formatBDT(displayTotal)}`}
              </Button>
            }
          >
            <div className="rounded-xl bg-ink-50 px-3 py-2.5 text-[11px] leading-relaxed text-ink-500">
              <Lock className="mr-1 inline size-3"/>
              By placing this order you agree to our terms and returns policy.
            </div>
          </OrderSummary>
        </div>
      </div>

      <Modal
        open={Boolean(confirmValues)}
        onClose={() => !submitting && setConfirmValues(null)}
        title={confirmValues?.paymentMethod === "sslcommerz" ? "Complete Online Payment" : "Confirm Your Order"}
        description={
          confirmValues?.paymentMethod === "sslcommerz"
            ? "Review your itemized total before connecting to SSLCommerz."
            : "Verify delivery details and total cash due on delivery."
        }
        size="md"
      >
        {confirmValues && (
          <div className="space-y-5">
            <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="font-bold text-ink-900">{confirmValues.recipientName}</p>
                <Badge tone={confirmValues.paymentMethod === "sslcommerz" ? "brand" : "info"}>
                  {confirmValues.paymentMethod === "sslcommerz" ? "SSLCommerz Online" : "Cash on Delivery"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-ink-600">{confirmValues.phone}</p>
              <p className="mt-1.5 text-xs text-ink-500">
                {[confirmValues.addressLine1, confirmValues.city, confirmValues.district, confirmValues.division]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>

            <div className="divide-y divide-ink-100 rounded-xl border border-ink-100">
              {cart.items.map((item) => (
                <div key={item.variantId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <span className="truncate text-ink-700">
                    <strong className="text-ink-900">{item.name}</strong> × {item.quantity}
                  </span>
                  <span className="shrink-0 font-bold text-ink-900">{formatBDT(item.subtotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-ink-100 bg-brand-50/40 p-4 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal</span>
                <span>{formatBDT(summary.subtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Delivery ({confirmValues.district})</span>
                <span>{formatBDT(displayShipping)}</span>
              </div>
              {summary.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon discount</span>
                  <span>− {formatBDT(summary.discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-brand-200/70 pt-3">
                <span className="font-bold text-ink-900">
                  {confirmValues.paymentMethod === "sslcommerz" ? "Amount to pay" : "Cash due on delivery"}
                </span>
                <span className="font-display text-2xl font-bold text-brand-700">
                  {formatBDT(displayTotal)}
                </span>
              </div>
            </div>

            {confirmValues.paymentMethod === "sslcommerz" && (
              <div className="rounded-xl border border-brand-200/70 bg-white p-3.5 text-xs text-ink-600">
                <p className="font-semibold text-ink-800">Supported payment channels:</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {["bKash", "Nagad", "Rocket", "Visa", "Mastercard", "Net Banking"].map((channel) => (
                    <span
                      key={channel}
                      className="rounded-md border border-ink-200 bg-ink-50 px-2.5 py-1 text-[11px] font-semibold text-ink-700"
                    >
                      {channel}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {gatewayRedirectUrl ? (
              <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm font-bold">SSLCommerz session ready — redirecting…</p>
                    <p className="mt-1 text-xs opacity-90">
                      If the payment gateway does not open automatically, click the button below.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <a
                    href={gatewayRedirectUrl}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-brand-800"
                  >
                    Open SSLCommerz Gateway <ExternalLink className="size-4" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-col-reverse gap-2 border-t border-ink-100 pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setConfirmValues(null)}
                >
                  Edit details
                </Button>
                <Button
                  type="button"
                  size="lg"
                  loading={submitting}
                  onClick={() => void onSubmit(confirmValues)}
                >
                  <Lock className="size-4" />
                  {submitting
                    ? confirmValues.paymentMethod === "sslcommerz"
                      ? "Connecting to Gateway…"
                      : "Placing order…"
                    : confirmValues.paymentMethod === "sslcommerz"
                      ? `Proceed to Pay · ${formatBDT(displayTotal)}`
                      : `Confirm Order · ${formatBDT(displayTotal)}`}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <SSLCommerzPayModal
        open={Boolean(retryPaymentState?.order)}
        order={retryPaymentState?.order}
        initialError={retryPaymentState?.error}
        onClose={() => {
          const orderId = retryPaymentState?.order?._id;
          setRetryPaymentState(null);
          if (orderId) {
            router.push(`/account/orders/${orderId}`);
          }
        }}
        secondaryAction={
          retryPaymentState?.order?._id ? (
            <ButtonLink
              href={`/account/orders/${retryPaymentState.order._id}`}
              variant="ghost"
              size="sm"
            >
              View order details
            </ButtonLink>
          ) : null
        }
      />
    </div>);
}
