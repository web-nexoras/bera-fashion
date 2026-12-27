import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { safeImageSrc } from "@/lib/utils";

export function CategoryShowcase({ categories = [] }) {
  return (
    <section className="container-x py-10 sm:py-18 lg:py-24">
      <SectionHeading
        eyebrow="Shop by category"
        title="Find your next favourite"
        description="From everyday essentials to occasion-ready statements — curated with care."
        action="View all categories"
        href="/categories"
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {categories
          .filter(Boolean)
          .slice(0, 8)
          .map((category) => (
            <Link
              key={category._id}
              href={`/categories/${category.slug}`}
              className="card-3d group relative aspect-4/5 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 shadow-soft"
            >
              {category.image ? (
                <Image
                  src={safeImageSrc(category.image)}
                  alt={category.name}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center pb-12">
                  <span className="flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-gold-300/80 sm:size-16">
                    <Layers className="size-6 sm:size-7" />
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-brand-950/85 via-brand-950/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-5">
                <p className="line-clamp-2 font-display text-xs font-bold leading-tight text-white drop-shadow-xs sm:text-base sm:leading-snug lg:text-lg">
                  {category.name}
                </p>
                {category.productCount !== undefined && (
                  <p className="mt-0.5 text-[10px] font-medium text-white/85 sm:mt-1 sm:text-xs">
                    {category.productCount} pieces
                  </p>
                )}
                <span className="mt-2.5 hidden items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-300 opacity-0 transition-all duration-300 group-hover:opacity-100 sm:inline-flex">
                  Explore <ArrowRight className="size-3.5" />
                </span>
              </div>
            </Link>
          ))}
      </div>
    </section>
  );
}
