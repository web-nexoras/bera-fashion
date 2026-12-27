"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Minus, PackageSearch, Plus, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { asArray, paginationFor, useAdminAction, useAdminList } from "@/features/admin-dashboard/api/adminQuery";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { NumberInput, toOptionalNumber, toRequiredNumber } from "@/components/ui/number-input";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { PageHeading } from "@/components/ui/section-heading";
import { cn, safeImageSrc } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";

function getThreshold(item) {
  const n = Number(item?.lowStockThreshold);
  return Number.isFinite(n) && n >= 0 ? n : 5;
}

export default function AdminInventoryPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, isError, error, refetch } = useAdminList(
    ["admin", "inventory"],
    "inventory?limit=100",
  );
  const adjust = useAdminAction();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const [quickBusyId, setQuickBusyId] = useState(null);
  const [form, setForm] = useState({ quantity: "", type: "set", notes: "" });

  const items = useMemo(() => asArray(data?.items), [data?.items]);

  const lowStock = useMemo(
    () => items.filter((item) => item.stock > 0 && item.stock <= getThreshold(item)),
    [items],
  );
  const outOfStock = useMemo(
    () => items.filter((item) => Number(item.stock ?? 0) === 0),
    [items],
  );

  const visible = useMemo(() => {
    const base = tab === "low" ? lowStock : tab === "out" ? outOfStock : items;
    const term = search.trim().toLowerCase();
    if (!term) return base;
    return base.filter(
      (item) =>
        String(item?.sku ?? "").toLowerCase().includes(term) ||
        String(item?.color ?? "").toLowerCase().includes(term) ||
        String(item?.size ?? "").toLowerCase().includes(term) ||
        String(item.product?.name ?? item.productName ?? "").toLowerCase().includes(term),
    );
  }, [tab, lowStock, outOfStock, items, search]);

  const pagination = paginationFor(visible.length, page, 10);
  const pageItems = visible.slice((pagination.page - 1) * 10, pagination.page * 10);

  const openAdjust = (item) => {
    setTarget(item);
    setForm({ quantity: "", type: "set", notes: "" });
  };

  const quickStepStock = (item, direction) => {
    if (quickBusyId || adjust.isPending) return;
    if (direction === "decrease" && Number(item.stock ?? 0) <= 0) return;
    setQuickBusyId(item._id);
    adjust.mutate(
      {
        path: "inventory/adjust",
        method: "POST",
        body: {
          variantId: item._id,
          quantity: 1,
          type: "adjustment",
          direction,
          notes: direction === "increase" ? "Quick +1 from Inventory" : "Quick -1 from Inventory",
        },
      },
      {
        onSuccess: async () => {
          toast.success(`${item.sku} stock ${direction === "increase" ? "+1" : "-1"} updated.`);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
          ]);
          void refetch();
        },
        onError: (err) => toast.error(err?.message || "Could not update stock."),
        onSettled: () => setQuickBusyId(null),
      },
    );
  };

  const previewQty = toOptionalNumber(form.quantity);
  const previewStock =
    target && previewQty !== undefined
      ? form.type === "set"
        ? previewQty
        : form.type === "decrement"
          ? target.stock - previewQty
          : target.stock + previewQty
      : null;

  const submitAdjust = (event) => {
    event.preventDefault();
    if (!target || adjust.isPending) return;
    const rawQty = toRequiredNumber(form.quantity);

    let quantity;
    let direction;

    if (form.type === "set") {
      if (!Number.isInteger(rawQty) || rawQty < 0) {
        toast.error("Exact stock must be a whole number (0 or higher).");
        return;
      }
      const diff = rawQty - Number(target.stock ?? 0);
      if (diff === 0) {
        toast.info("Stock is already set to that quantity.");
        setTarget(null);
        return;
      }
      quantity = Math.abs(diff);
      direction = diff > 0 ? "increase" : "decrease";
    } else {
      if (!Number.isInteger(rawQty) || rawQty < 1) {
        toast.error("Quantity must be a whole number of at least 1.");
        return;
      }
      if (form.type === "decrement" && rawQty > Number(target.stock ?? 0)) {
        toast.error(`Cannot deduct ${rawQty} — only ${target.stock} currently in stock.`);
        return;
      }
      quantity = rawQty;
      direction = form.type === "decrement" ? "decrease" : "increase";
    }

    adjust.mutate(
      {
        path: "inventory/adjust",
        method: "POST",
        body: {
          variantId: target._id,
          quantity,
          type: "adjustment",
          direction,
          notes: form.notes.trim() || undefined,
        },
      },
      {
        onSuccess: async () => {
          toast.success(`Stock updated for ${target.sku}.`);
          setTarget(null);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
          ]);
          void refetch();
        },
        onError: (err) => toast.error(err?.message || "Could not adjust stock."),
      },
    );
  };

  const table = (rows) => (
    <Card className="rounded-t-none border-t-0">
      <DataTable
        columns={[
          { key: "product", label: "Product" },
          { key: "variant", label: "Variant" },
          { key: "sku", label: "SKU" },
          { key: "stock", label: "Stock", align: "center" },
          { key: "threshold", label: "Threshold", align: "center" },
          { key: "status", label: "Status" },
          { key: "actions", label: "Actions", align: "right" },
        ]}
        rows={rows.map((item) => {
          const productName = item.product?.name ?? item.productName ?? "Product";
          const productId = item.product?._id ?? (typeof item.product === "string" ? item.product : null);
          const productImage = item.product?.images?.[0]?.url ?? item.productImage;
          const threshold = getThreshold(item);
          const isOut = Number(item.stock ?? 0) === 0;
          const isLow = !isOut && item.stock <= threshold;

          return {
            _rowKey: item._id,
            product: (
              <div className="flex items-center gap-3">
                {productImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={safeImageSrc(productImage)}
                    alt={productName}
                    className="size-10 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                    <PackageSearch className="size-4" />
                  </span>
                )}
                {productId ? (
                  <Link
                    href={`/admin/products/${productId}`}
                    className="max-w-64 truncate font-semibold text-ink-900 transition-colors hover:text-[#800000]"
                  >
                    {productName}
                  </Link>
                ) : (
                  <p className="max-w-64 truncate font-semibold text-ink-900">{productName}</p>
                )}
              </div>
            ),
            variant: (
              <span className="text-xs text-ink-600">
                {[item.size, item.color].filter(Boolean).join(" · ") || "Standard"}
              </span>
            ),
            sku: <span className="font-mono text-xs text-ink-500">{item.sku}</span>,
            stock: (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isOut || quickBusyId === item._id || adjust.isPending}
                  onClick={() => quickStepStock(item, "decrease")}
                  aria-label={`Decrease stock for ${item.sku}`}
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-600 transition-colors hover:border-[#800000]/40 hover:text-[#800000] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="size-3.5" />
                </button>
                <span
                  className={cn(
                    "min-w-8 text-center font-bold",
                    isOut ? "text-red-600" : isLow ? "text-amber-600" : "text-ink-800",
                  )}
                >
                  {item.stock}
                </span>
                <button
                  type="button"
                  disabled={quickBusyId === item._id || adjust.isPending}
                  onClick={() => quickStepStock(item, "increase")}
                  aria-label={`Increase stock for ${item.sku}`}
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-600 transition-colors hover:border-[#800000]/40 hover:text-[#800000] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
            ),
            threshold,
            status: (
              <Badge status={isOut ? "out_of_stock" : isLow ? "pending" : "active"} dot>
                {isOut ? "Out of stock" : isLow ? "Low stock" : "In stock"}
              </Badge>
            ),
            actions: (
              <Button variant="secondary" size="sm" onClick={() => openAdjust(item)}>
                Adjust
              </Button>
            ),
          };
        })}
        empty={isLoading ? "Loading inventory..." : "No inventory items match this view."}
      />
      <div className="border-t border-ink-100 px-4 py-3">
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeading
        title="Inventory"
        description="Monitor live stock levels and adjust quantities across all active product variants."
        action={
          <Button variant="outline" size="sm" onClick={() => void refetch()} loading={isFetching}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        }
      />

      {isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="size-4 shrink-0" />
            {error?.message || "Failed to load inventory."}
          </span>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { id: "all", label: "Total variants", value: items.length, tone: "text-ink-900" },
          { id: "low", label: "Low stock", value: lowStock.length, tone: "text-amber-600" },
          { id: "out", label: "Out of stock", value: outOfStock.length, tone: "text-red-600" },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => {
              setTab(card.id);
              setPage(1);
            }}
            className="text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800000]/30 rounded-2xl"
          >
            <Card className={cn(tab === card.id && "ring-2 ring-[#800000]/25")}>
              <CardBody className="py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {card.label}
                </p>
                {isLoading ? (
                  <Skeleton className="mt-2 h-7 w-16" />
                ) : (
                  <p className={`mt-1 font-display text-2xl font-bold ${card.tone}`}>{card.value}</p>
                )}
              </CardBody>
            </Card>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Stock levels"
          description="Live quantity by active product variant"
          action={<SlidersHorizontal className="size-4 text-ink-400" />}
        />
        <CardBody className="border-b border-ink-100 pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search product, SKU, colour or size"
                className="pl-10"
                aria-label="Search inventory"
              />
            </div>
          </div>
          <Tabs
            className="mt-3"
            active={tab}
            onChange={(nextTab) => {
              setTab(nextTab);
              setPage(1);
            }}
            items={[
              { id: "all", label: "All", count: items.length, content: null },
              { id: "low", label: "Low stock", count: lowStock.length, content: null },
              { id: "out", label: "Out of stock", count: outOfStock.length, content: null },
            ].map((item) => ({ ...item, content: table(pageItems) }))}
          />
        </CardBody>
      </Card>

      <Modal
        open={Boolean(target)}
        onClose={() => !adjust.isPending && setTarget(null)}
        title="Adjust stock"
        description={
          target ? `${target.product?.name ?? target.productName ?? "Product"} · ${target.sku}` : undefined
        }
        size="sm"
      >
        <form onSubmit={submitAdjust} className="space-y-5">
          <Field label="Adjustment mode" required>
            <Select
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value })}
            >
              <option value="set">Set exact stock (e.g. set to 25)</option>
              <option value="increment">Add stock (+)</option>
              <option value="decrement">Deduct stock (−)</option>
            </Select>
          </Field>
          <Field label={form.type === "set" ? "New exact stock" : "Quantity"} required>
            <NumberInput
              min={form.type === "set" ? 0 : 1}
              allowDecimal={false}
              value={form.quantity}
              placeholder={form.type === "set" ? "e.g. 25" : "Enter quantity"}
              onChange={(quantity) => setForm({ ...form, quantity })}
            />
          </Field>
          <Field label="Notes" hint="Optional, for your records">
            <Textarea
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              placeholder="e.g. Warehouse restock"
            />
          </Field>
          {target && (
            <div className="flex items-center justify-between rounded-xl bg-ink-50 p-3 text-xs text-ink-600">
              <span>
                Current stock: <strong className="text-ink-900">{target.stock}</strong>
              </span>
              {previewStock !== null && (
                <span
                  className={cn(
                    "font-bold",
                    previewStock < 0 ? "text-red-600" : "text-emerald-700",
                  )}
                >
                  New stock: {previewStock < 0 ? "Exceeds stock" : previewStock}
                </span>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={adjust.isPending}
              onClick={() => setTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={adjust.isPending}
              disabled={previewStock !== null && previewStock < 0}
            >
              Apply adjustment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
