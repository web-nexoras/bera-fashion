import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { safeImageSrc } from "@/lib/utils";
import { PROMO_BANNERS } from "../data/homeData";

function mapPromo(custom, fallback) {
  if (!custom) return fallback;
  return {
    image: safeImageSrc(custom.imageUrl),
    alt: custom.title || fallback.alt,
    eyebrow: custom.eyebrow || fallback.eyebrow,
    title: custom.title || fallback.title,
    copy: custom.subtitle || "",
    href: custom.ctaHref || "/products",
    cta: custom.ctaLabel || "Shop now",
  };
}

export function PromoBannersSection({ promoLeft = null, promoRight = null }) {
  const left = mapPromo(promoLeft, PROMO_BANNERS.left);
  const right = mapPromo(promoRight, PROMO_BANNERS.right);

  return (
    <section className="container-x pb-14 sm:pb-24">
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="card-3d group relative min-h-56 overflow-hidden rounded-2xl bg-brand-900 shadow-soft sm:min-h-88 sm:rounded-3xl lg:min-h-96">
          <Image
            src={left.image}
            alt={left.alt}
            fill
            unoptimized={left.image.startsWith("http")}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-95 transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-brand-900/80 via-brand-900/40 to-transparent" />
          <div className="relative flex h-full min-h-56 flex-col justify-end p-4 sm:min-h-88 sm:p-8 lg:min-h-96 lg:p-10">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-300 sm:text-[11px] sm:tracking-[0.25em]">{left.eyebrow}</p>
            <h3 className="mt-1.5 max-w-sm font-display text-lg font-bold leading-snug text-white sm:mt-3 sm:text-3xl sm:leading-tight lg:text-4xl">
              {left.title}
            </h3>
            {left.copy && (
              <p className="mt-1.5 line-clamp-2 max-w-sm text-[11px] leading-relaxed text-white/90 sm:mt-3 sm:line-clamp-none sm:text-sm">{left.copy}</p>
            )}
            <ButtonLink href={left.href} variant="gold" size="sm" className="mt-3.5 w-fit sm:mt-6">
              {left.cta} <ArrowRight className="size-3.5 sm:size-4" />
            </ButtonLink>
          </div>
        </div>

        <div className="card-3d group relative min-h-56 overflow-hidden rounded-2xl bg-brand-900 shadow-soft sm:min-h-88 sm:rounded-3xl lg:min-h-96">
          <Image
            src={right.image}
            alt={right.alt}
            fill
            unoptimized={right.image.startsWith("http")}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-brand-900/80 via-brand-900/40 to-transparent" />
          <div className="relative ml-auto flex h-full min-h-56 max-w-md flex-col justify-end p-4 text-right sm:min-h-88 sm:p-8 lg:min-h-96 lg:p-10">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-300 sm:text-[11px] sm:tracking-[0.25em]">{right.eyebrow}</p>
            <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-white sm:mt-3 sm:text-3xl sm:leading-tight lg:text-4xl">
              {right.title}
            </h3>
            {right.copy && (
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-white/90 sm:mt-3 sm:line-clamp-none sm:text-sm">{right.copy}</p>
            )}
            <ButtonLink
              href={right.href}
              variant="outline"
              size="sm"
              className="mt-3.5 ml-auto w-fit border-white/50 bg-white/15 text-white backdrop-blur-sm hover:border-gold-300 hover:bg-brand-800 hover:text-gold-300 sm:mt-6"
            >
              {right.cta} <ArrowRight className="size-3.5 sm:size-4" />
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
