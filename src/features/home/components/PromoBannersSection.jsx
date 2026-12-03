import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PROMO_BANNERS } from "../data/homeData";

export function PromoBannersSection() {
  const { left, right } = PROMO_BANNERS;

  return (
    <section className="container-x pb-18 sm:pb-24">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-3d group relative min-h-96 overflow-hidden rounded-3xl bg-brand-900 shadow-soft">
          <Image
            src={left.image}
            alt={left.alt}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-95 transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-brand-900/75 via-brand-900/35 to-transparent" />
          <div className="relative flex h-full min-h-96 flex-col justify-end p-8 sm:p-10">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">{left.eyebrow}</p>
            <h3 className="mt-3 max-w-sm font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
              {left.title}
            </h3>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/90">{left.copy}</p>
            <ButtonLink href={left.href} variant="gold" className="mt-6 w-fit">
              {left.cta} <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
        </div>

        <div className="card-3d group relative min-h-96 overflow-hidden rounded-3xl bg-brand-900 shadow-soft">
          <Image
            src={right.image}
            alt={right.alt}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-brand-900/75 via-brand-900/35 to-transparent" />
          <div className="relative ml-auto flex h-full min-h-96 max-w-md flex-col justify-end p-8 text-right sm:p-10">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">{right.eyebrow}</p>
            <h3 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
              {right.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-white/90">{right.copy}</p>
            <ButtonLink
              href={right.href}
              variant="outline"
              className="mt-6 ml-auto w-fit border-white/50 bg-white/15 text-white backdrop-blur-sm hover:border-gold-300 hover:bg-brand-800 hover:text-gold-300"
            >
              {right.cta} <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
