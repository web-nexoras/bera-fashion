import { Heart, RotateCcw, ShoppingBag, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { formatBDT } from "@/lib/utils";

export function OverviewStatsGrid({
  orderCount,
  totalSpent,
  wishlistCount,
  returnsCount,
  loading,
}) {
  const stats = [
    { label: "Total orders", value: String(orderCount), icon: ShoppingBag, tone: "bg-brand-50 text-brand-700" },
    { label: "Total spent", value: formatBDT(totalSpent), icon: Wallet, tone: "bg-emerald-50 text-emerald-600" },
    { label: "Wishlist items", value: String(wishlistCount), icon: Heart, tone: "bg-rose-50 text-rose-600" },
    { label: "Return requests", value: String(returnsCount), icon: RotateCcw, tone: "bg-amber-50 text-amber-600" },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, icon: Icon, tone }) => (
        <Card key={label} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-ink-500">{label}</p>
              {loading ? (
                <Skeleton className="mt-3 h-8 w-24" />
              ) : (
                <p className="mt-2 font-display text-2xl font-bold text-ink-900">{value}</p>
              )}
            </div>
            <span className={`flex size-10 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="size-[18px]" strokeWidth={1.8} />
            </span>
          </div>
        </Card>
      ))}
    </section>
  );
}
