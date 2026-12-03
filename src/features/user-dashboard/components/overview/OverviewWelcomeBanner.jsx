import { ArrowRight, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { formatDate, initials } from "@/lib/utils";

export function OverviewWelcomeBanner({ user }) {
  const firstName = (user?.name ?? "there").split(" ")[0];

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-7 text-white shadow-lift sm:p-9">
      <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -right-2 -top-12 size-52 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 size-64 rounded-full bg-brand-600/30 blur-3xl" />
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
            <Sparkles className="size-3.5" /> Your dashboard
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-white/75">
            Here&apos;s a quick look at everything happening with your BERA account.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/products" variant="gold" size="sm">
              Continue shopping <ArrowRight className="size-3.5" />
            </ButtonLink>
            <ButtonLink href="/account/orders" size="sm" className="border border-white/25 bg-white/10 text-white hover:bg-white/20">
              View orders
            </ButtonLink>
          </div>
        </div>
        <div className="hidden items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur sm:flex">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/15 font-display text-lg font-bold">
            {initials(user?.name ?? "BERA Customer")}
          </span>
          <div>
            <p className="text-xs font-bold">{user?.name ?? "BERA Customer"}</p>
            <p className="text-[11px] text-white/65">Member since {formatDate(user?.createdAt, "MMM yyyy")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
