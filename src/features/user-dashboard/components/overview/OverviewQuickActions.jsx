import Link from "next/link";
import { ArrowRight, CreditCard } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { USER_QUICK_ACTIONS } from "../../data/userDashboardNav";

export function OverviewQuickActions() {
  return (
    <>
      <section>
        <h2 className="mb-4 font-display text-xl font-bold text-ink-900">Quick actions</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {USER_QUICK_ACTIONS.map(({ href, label, description, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group surface p-5 transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-white">
                <Icon className="size-[18px]" strokeWidth={1.8} />
              </span>
              <p className="mt-4 text-sm font-bold text-ink-900">{label}</p>
              <p className="mt-1 text-xs text-ink-500">{description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-brand-700">
                Open <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <Card className="flex flex-wrap items-center justify-between gap-4 bg-brand-50/60 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-soft">
            <CreditCard className="size-[18px]" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink-900">Payment history</p>
            <p className="text-xs text-ink-500">Review every transaction in one place.</p>
          </div>
        </div>
        <ButtonLink href="/account/transactions" variant="outline" size="sm">
          View transactions
        </ButtonLink>
      </Card>
    </>
  );
}
