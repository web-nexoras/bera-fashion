"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { useAdminAction, useAdminQuery } from "@/features/admin-dashboard/api/adminQuery";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { NumberInput, formatInitialNumberValue, toRequiredNumber } from "@/components/ui/number-input";
import { PageHeading } from "@/components/ui/section-heading";
import { sanitizePhoneInput } from "@/lib/validation";
const DEFAULT_MOBILE_PROVIDERS = [
    { id: "bkash", name: "bKash", gatewayCode: "bkash", tagline: "Instant wallet payment", enabled: true },
    { id: "nagad", name: "Nagad", gatewayCode: "nagad", tagline: "Quick digital wallet", enabled: true },
    { id: "rocket", name: "Rocket", gatewayCode: "rocket", tagline: "DBBL mobile banking", enabled: true },
    { id: "upay", name: "Upay", gatewayCode: "upay", tagline: "UCB mobile wallet", enabled: true },
];
const emptySettings = {
    storeName: "",
    storeLogo: "",
    storeEmail: "",
    storePhone: "",
    storeAddress: "",
    currency: "BDT",
    deliveryChargeInsideDhaka: "",
    deliveryChargeOutsideDhaka: "",
    sslcommerzEnabled: true,
    codEnabled: true,
    mobileBankingProviders: DEFAULT_MOBILE_PROVIDERS,
    newOrderSoundEnabled: true,
    maintenanceMode: false,
};
export default function AdminSettingsPage() {
    const queryClient = useQueryClient();
    const { data } = useAdminQuery(["admin", "settings"], "admin/settings");
    const saveSettings = useAdminAction();
    const [form, setForm] = useState(emptySettings);
    const [loadedSettings, setLoadedSettings] = useState(null);
    // Adopt fetched settings during render (React's documented "adjust state when
    // props change" pattern) so the form is never one render behind the query.
    if (data && data !== loadedSettings) {
        setLoadedSettings(data);
        setForm({
            storeName: data.storeName ?? "",
            storeLogo: data.storeLogo ?? "",
            storeEmail: data.storeEmail ?? "",
            storePhone: data.storePhone ?? "",
            storeAddress: data.storeAddress ?? "",
            currency: data.currency ?? "BDT",
            deliveryChargeInsideDhaka: formatInitialNumberValue(data.deliveryChargeInsideDhaka),
            deliveryChargeOutsideDhaka: formatInitialNumberValue(data.deliveryChargeOutsideDhaka),
            sslcommerzEnabled: data.sslcommerzEnabled ?? true,
            codEnabled: data.codEnabled ?? true,
            mobileBankingProviders: Array.isArray(data.mobileBankingProviders) && data.mobileBankingProviders.length > 0
                ? data.mobileBankingProviders
                : DEFAULT_MOBILE_PROVIDERS,
            newOrderSoundEnabled: data.newOrderSoundEnabled ?? true,
            maintenanceMode: Boolean(data.maintenanceMode),
        });
    }
    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const toggleMobileProvider = (providerId, enabled) => {
        setForm((current) => ({
            ...current,
            mobileBankingProviders: (current.mobileBankingProviders || []).map((provider) =>
                provider.id === providerId ? { ...provider, enabled } : provider
            ),
        }));
    };
    const save = (event) => {
        event.preventDefault();
        if (!form.storeName.trim()) {
            toast.error("A store name is required.");
            return;
        }
        const insideCharge = toRequiredNumber(form.deliveryChargeInsideDhaka);
        const outsideCharge = toRequiredNumber(form.deliveryChargeOutsideDhaka);
        if (!Number.isFinite(insideCharge) || insideCharge < 0 || !Number.isFinite(outsideCharge) || outsideCharge < 0) {
            toast.error("Enter valid non-negative delivery charges.");
            return;
        }
        const body = {
            storeName: form.storeName.trim(),
            storeLogo: form.storeLogo.trim(),
            ...(form.storeEmail.trim() ? { storeEmail: form.storeEmail.trim() } : {}),
            storePhone: form.storePhone.trim(),
            storeAddress: form.storeAddress.trim(),
            currency: form.currency,
            deliveryChargeInsideDhaka: insideCharge,
            deliveryChargeOutsideDhaka: outsideCharge,
            sslcommerzEnabled: Boolean(form.sslcommerzEnabled),
            codEnabled: Boolean(form.codEnabled),
            mobileBankingProviders: (form.mobileBankingProviders || []).map((p) => ({
                id: p.id,
                name: p.name,
                gatewayCode: p.gatewayCode,
                tagline: p.tagline ?? "",
                enabled: Boolean(p.enabled),
            })),
            newOrderSoundEnabled: Boolean(form.newOrderSoundEnabled),
            maintenanceMode: Boolean(form.maintenanceMode),
        };
        saveSettings.mutate({ path: "admin/settings", method: "PUT", body }, {
            onSuccess: () => {
                toast.success("Store settings saved.");
                void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
            },
            onError: (error) => toast.error(error.message),
        });
    };
    return (<div className="space-y-6">
      <PageHeading title="Settings" description="Configure your storefront identity and operational preferences."/>

      <form onSubmit={save} className="space-y-5">
        <Card>
          <CardHeader title="Store identity" description="How your store appears to customers"/>
          <CardBody className="grid gap-5 md:grid-cols-2">
            <Field label="Store name" required>
              <Input value={form.storeName} onChange={(event) => set("storeName", event.target.value)} placeholder="e.g. BERA FASHION"/>
            </Field>
            <Field label="Store logo URL">
              <Input value={form.storeLogo} onChange={(event) => set("storeLogo", event.target.value)} placeholder="https://res.cloudinary.com/.../logo.png"/>
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Contact details" description="Shown on invoices and the contact page"/>
          <CardBody className="grid gap-5 md:grid-cols-2">
            <Field label="Support email">
              <Input type="email" value={form.storeEmail} onChange={(event) => set("storeEmail", event.target.value)} placeholder="support@berafashion.com"/>
            </Field>
            <Field label="Phone">
              <Input type="tel" inputMode="tel" value={form.storePhone} onChange={(event) => set("storePhone", sanitizePhoneInput(event.target.value))} placeholder="+8801712345678"/>
            </Field>
            <Field label="Address" className="md:col-span-2">
              <Textarea value={form.storeAddress} onChange={(event) => set("storeAddress", event.target.value)} placeholder="House 12, Road 5, Dhanmondi, Dhaka 1205"/>
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Commerce & payments" description="Currency, delivery charges and payment gateways"/>
          <CardBody className="grid gap-5 md:grid-cols-3">
            <Field label="Currency">
              <Select value={form.currency} onChange={(event) => set("currency", event.target.value)}>
                <option value="BDT">BDT — Bangladeshi Taka</option>
                <option value="USD">USD — US Dollar</option>
              </Select>
            </Field>
            <Field label="Delivery inside Dhaka (BDT)">
              <NumberInput min={0} allowDecimal value={form.deliveryChargeInsideDhaka} onChange={(value) => set("deliveryChargeInsideDhaka", value)} placeholder="60.00"/>
            </Field>
            <Field label="Delivery outside Dhaka (BDT)">
              <NumberInput min={0} allowDecimal value={form.deliveryChargeOutsideDhaka} onChange={(value) => set("deliveryChargeOutsideDhaka", value)} placeholder="120.00"/>
            </Field>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 transition-colors hover:border-brand-300 md:col-span-3">
              <span>
                <span className="block text-sm font-semibold text-ink-800">Cash on delivery (COD)</span>
                <span className="mt-0.5 block text-xs text-ink-500">Allow customers to pay in cash upon delivery.</span>
              </span>
              <input type="checkbox" checked={form.codEnabled} onChange={(event) => set("codEnabled", event.target.checked)} className="size-4 accent-brand-700"/>
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 transition-colors hover:border-brand-300 md:col-span-3">
              <span>
                <span className="block text-sm font-semibold text-ink-800">SSLCommerz online payment</span>
                <span className="mt-0.5 block text-xs text-ink-500">Allow cards, bKash, Nagad and mobile banking via SSLCommerz.</span>
              </span>
              <input type="checkbox" checked={form.sslcommerzEnabled} onChange={(event) => set("sslcommerzEnabled", event.target.checked)} className="size-4 accent-brand-700"/>
            </label>
            <div className="space-y-3 rounded-xl border border-ink-200 p-4 md:col-span-3">
              <div>
                <p className="text-sm font-semibold text-ink-800">Mobile banking wallets</p>
                <p className="mt-0.5 text-xs text-ink-500">Enable or disable mobile banking providers shown inside the checkout payment popup.</p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(form.mobileBankingProviders || []).map((provider) => (
                  <label key={provider.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-ink-100 bg-ink-50/60 px-3.5 py-2.5 text-xs font-semibold text-ink-800 hover:border-brand-300">
                    <span>{provider.name}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(provider.enabled)}
                      onChange={(event) => toggleMobileProvider(provider.id, event.target.checked)}
                      className="size-4 accent-[#800000]"
                    />
                  </label>
                ))}
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 transition-colors hover:border-brand-300 md:col-span-3">
              <span>
                <span className="block text-sm font-semibold text-ink-800">New order notification sound</span>
                <span className="mt-0.5 block text-xs text-ink-500">Play a gentle alert chime in the admin console when new orders arrive.</span>
              </span>
              <input type="checkbox" checked={form.newOrderSoundEnabled} onChange={(event) => set("newOrderSoundEnabled", event.target.checked)} className="size-4 accent-[#800000]"/>
            </label>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Maintenance" description="Control storefront availability"/>
          <CardBody className="space-y-5">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 transition-colors hover:border-brand-300">
              <span>
                <span className="block text-sm font-semibold text-ink-800">Maintenance mode</span>
                <span className="mt-0.5 block text-xs text-ink-500">
                  Temporarily pause orders while you update the store.
                </span>
              </span>
              <span className="relative shrink-0">
                <input type="checkbox" checked={form.maintenanceMode} onChange={(event) => set("maintenanceMode", event.target.checked)} className="peer sr-only"/>
                <span className="block h-6 w-11 rounded-full bg-ink-200 transition-colors peer-checked:bg-brand-700 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300"/>
                <span className="absolute left-1 top-1 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"/>
              </span>
            </label>
            {form.maintenanceMode && (<Badge tone="warning" dot>Maintenance mode is currently enabled</Badge>)}
          </CardBody>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit" loading={saveSettings.isPending}>
            <Save className="size-4"/> Save settings
          </Button>
        </div>
      </form>
    </div>);
}
