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

const emptySettings = {
  storeName: "",
  storeLogo: "",
  storeEmail: "",
  storePhone: "",
  storeAddress: "",
  currency: "BDT",
  deliveryChargeInsideDhaka: "80",
  deliveryChargeOutsideDhaka: "150",
  insideDhakaDistrictsText: "Dhaka",
  insideDhakaAreasText: "",
  codRequireFirstOrderOtp: false,
  codMaxPerPhonePerDay: "3",
  codMaxPerIpPerDay: "5",
  codAbuseCancellationThreshold: "2",
  newOrderSoundEnabled: true,
  maintenanceMode: false,
};

function parseCsvList(text) {
  return String(text || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const { data } = useAdminQuery(["admin", "settings"], "admin/settings");
  const saveSettings = useAdminAction();
  const [form, setForm] = useState(emptySettings);
  const [loadedSettings, setLoadedSettings] = useState(null);

  if (data && data !== loadedSettings) {
    setLoadedSettings(data);
    setForm({
      storeName: data.storeName ?? "",
      storeLogo: data.storeLogo ?? "",
      storeEmail: data.storeEmail ?? "",
      storePhone: data.storePhone ?? "",
      storeAddress: data.storeAddress ?? "",
      currency: data.currency ?? "BDT",
      deliveryChargeInsideDhaka: formatInitialNumberValue(data.deliveryChargeInsideDhaka ?? 80),
      deliveryChargeOutsideDhaka: formatInitialNumberValue(data.deliveryChargeOutsideDhaka ?? 150),
      insideDhakaDistrictsText: Array.isArray(data.insideDhakaDistricts) && data.insideDhakaDistricts.length > 0
        ? data.insideDhakaDistricts.join(", ")
        : "Dhaka",
      insideDhakaAreasText: Array.isArray(data.insideDhakaAreas) ? data.insideDhakaAreas.join(", ") : "",
      codRequireFirstOrderOtp: Boolean(data.codRequireFirstOrderOtp),
      codMaxPerPhonePerDay: formatInitialNumberValue(data.codMaxPerPhonePerDay ?? 3),
      codMaxPerIpPerDay: formatInitialNumberValue(data.codMaxPerIpPerDay ?? 5),
      codAbuseCancellationThreshold: formatInitialNumberValue(data.codAbuseCancellationThreshold ?? 2),
      newOrderSoundEnabled: data.newOrderSoundEnabled ?? true,
      maintenanceMode: Boolean(data.maintenanceMode),
    });
  }

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = (event) => {
    event.preventDefault();
    if (!form.storeName.trim()) {
      toast.error("A store name is required.");
      return;
    }
    const insideCharge = toRequiredNumber(form.deliveryChargeInsideDhaka);
    const outsideCharge = toRequiredNumber(form.deliveryChargeOutsideDhaka);
    const codPhoneCap = toRequiredNumber(form.codMaxPerPhonePerDay);
    const codIpCap = toRequiredNumber(form.codMaxPerIpPerDay);
    const codAbuseLimit = toRequiredNumber(form.codAbuseCancellationThreshold);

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
      insideDhakaDistricts: parseCsvList(form.insideDhakaDistrictsText).length
        ? parseCsvList(form.insideDhakaDistrictsText)
        : ["Dhaka"],
      insideDhakaAreas: parseCsvList(form.insideDhakaAreasText),
      codRequireFirstOrderOtp: Boolean(form.codRequireFirstOrderOtp),
      codMaxPerPhonePerDay: Number.isFinite(codPhoneCap) && codPhoneCap >= 1 ? Math.round(codPhoneCap) : 3,
      codMaxPerIpPerDay: Number.isFinite(codIpCap) && codIpCap >= 1 ? Math.round(codIpCap) : 5,
      codAbuseCancellationThreshold: Number.isFinite(codAbuseLimit) && codAbuseLimit >= 1 ? Math.round(codAbuseLimit) : 2,
      newOrderSoundEnabled: Boolean(form.newOrderSoundEnabled),
      maintenanceMode: Boolean(form.maintenanceMode),
    };

    saveSettings.mutate(
      { path: "admin/settings", method: "PUT", body },
      {
        onSuccess: () => {
          toast.success("Store settings saved.");
          void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeading title="Settings" description="Configure shipping, COD protection, and store identity." />

      <form onSubmit={save} className="space-y-5">
        <Card>
          <CardHeader title="Store identity & contact" description="Shown on invoices, emails and storefront footer" />
          <CardBody className="grid gap-5 md:grid-cols-2">
            <Field label="Store name" required>
              <Input value={form.storeName} onChange={(e) => set("storeName", e.target.value)} placeholder="BERA FASHION" />
            </Field>
            <Field label="Store logo URL">
              <Input value={form.storeLogo} onChange={(e) => set("storeLogo", e.target.value)} placeholder="https://res.cloudinary.com/.../logo.png" />
            </Field>
            <Field label="Support email">
              <Input type="email" value={form.storeEmail} onChange={(e) => set("storeEmail", e.target.value)} placeholder="support@berafashion.com" />
            </Field>
            <Field label="Phone">
              <Input type="tel" inputMode="tel" value={form.storePhone} onChange={(e) => set("storePhone", sanitizePhoneInput(e.target.value))} placeholder="+8801712345678" />
            </Field>
            <Field label="Address" className="md:col-span-2">
              <Textarea value={form.storeAddress} onChange={(e) => set("storeAddress", e.target.value)} placeholder="Banani, Dhaka 1213" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Shipping zones & delivery rates" description="Server-enforced delivery fees computed by district and area" />
          <CardBody className="grid gap-5 md:grid-cols-3">
            <Field label="Currency">
              <Select value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                <option value="BDT">BDT — Bangladeshi Taka</option>
                <option value="USD">USD — US Dollar</option>
              </Select>
            </Field>
            <Field label="Inside Dhaka shipping (BDT)">
              <NumberInput min={0} allowDecimal value={form.deliveryChargeInsideDhaka} onChange={(v) => set("deliveryChargeInsideDhaka", v)} placeholder="80" />
            </Field>
            <Field label="Outside Dhaka shipping (BDT)">
              <NumberInput min={0} allowDecimal value={form.deliveryChargeOutsideDhaka} onChange={(v) => set("deliveryChargeOutsideDhaka", v)} placeholder="150" />
            </Field>
            <Field label="Inside Dhaka districts (comma separated)" className="md:col-span-2" hint="Districts matched as Inside Dhaka (default: Dhaka)">
              <Input value={form.insideDhakaDistrictsText} onChange={(e) => set("insideDhakaDistrictsText", e.target.value)} placeholder="Dhaka, Gazipur, Narayanganj" />
            </Field>
            <Field label="Extra Inside Dhaka areas (optional, comma separated)" hint="Optional sub-areas treated as Inside Dhaka">
              <Input value={form.insideDhakaAreasText} onChange={(e) => set("insideDhakaAreasText", e.target.value)} placeholder="Savar, Keraniganj" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Cash on Delivery" description="Cash on Delivery is the only checkout payment option for now." />
          <CardBody className="grid gap-5 md:grid-cols-3">
            <Field label="COD abuse cancel threshold">
              <NumberInput min={1} value={form.codAbuseCancellationThreshold} onChange={(v) => set("codAbuseCancellationThreshold", v)} placeholder="2" />
            </Field>
            <Field label="Max COD orders / phone / day">
              <NumberInput min={1} value={form.codMaxPerPhonePerDay} onChange={(v) => set("codMaxPerPhonePerDay", v)} placeholder="3" />
            </Field>
            <Field label="Max COD orders / IP / day">
              <NumberInput min={1} value={form.codMaxPerIpPerDay} onChange={(v) => set("codMaxPerIpPerDay", v)} placeholder="5" />
            </Field>

            <div className="space-y-3 md:col-span-3">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-ink-200 p-4">
                <span>
                  <span className="block text-sm font-semibold text-ink-800">Cash on delivery (COD)</span>
                  <span className="mt-0.5 block text-xs text-ink-500">Allow customers to pay cash upon delivery.</span>
                </span>
                <Badge tone="success" dot>Enabled</Badge>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 hover:border-[#800000]">
                <span>
                  <span className="block text-sm font-semibold text-ink-800">Require phone OTP before first COD order</span>
                  <span className="mt-0.5 block text-xs text-ink-500">Verify first-time COD phone numbers via configured HTTPS SMS OTP provider.</span>
                </span>
                <input type="checkbox" checked={form.codRequireFirstOrderOtp} onChange={(e) => set("codRequireFirstOrderOtp", e.target.checked)} className="size-4 accent-[#800000]" />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4 hover:border-[#800000]">
                <span>
                  <span className="block text-sm font-semibold text-ink-800">New order notification sound</span>
                  <span className="mt-0.5 block text-xs text-ink-500">Play a chime in the admin console when new orders arrive.</span>
                </span>
                <input type="checkbox" checked={form.newOrderSoundEnabled} onChange={(e) => set("newOrderSoundEnabled", e.target.checked)} className="size-4 accent-[#800000]" />
              </label>

            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Maintenance" description="Control storefront availability" />
          <CardBody className="space-y-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-200 p-4">
              <span>
                <span className="block text-sm font-semibold text-ink-800">Maintenance mode</span>
                <span className="mt-0.5 block text-xs text-ink-500">Temporarily pause orders while updating the store.</span>
              </span>
              <input type="checkbox" checked={form.maintenanceMode} onChange={(e) => set("maintenanceMode", e.target.checked)} className="size-4 accent-[#800000]" />
            </label>
            {form.maintenanceMode && <Badge tone="warning" dot>Maintenance mode is currently enabled</Badge>}
          </CardBody>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit" loading={saveSettings.isPending}>
            <Save className="size-4" /> Save settings
          </Button>
        </div>
      </form>
    </div>
  );
}
