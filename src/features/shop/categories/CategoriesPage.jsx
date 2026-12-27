import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/ui/section-heading";
import { getCategories } from "@/api/products";
import { unsplashPhoto } from "@/lib/images";
import { safeImageSrc } from "@/lib/utils";
export const revalidate = 300;
export default async function CategoriesPage() {
    const envelope = await getCategories();
    const categories = envelope.data ?? [];
    return (<>
      <section className="relative overflow-hidden bg-brand-900 py-10 text-white sm:py-20">
        <div className="absolute inset-0 opacity-30">
          <Image src={unsplashPhoto("photo-1483985988355-763728e1935b", 1600)} alt="Fashion collection" fill sizes="100vw" className="object-cover"/>
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-brand-900/95 via-brand-900/80 to-brand-800/35"/>
        <div className="container-x relative">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold-300 sm:text-[11px] sm:tracking-[0.25em]">The collections</p>
          <h1 className="mt-2 max-w-2xl font-display text-2xl font-bold tracking-tight text-white sm:mt-3 sm:text-4xl lg:text-5xl">
            Shop by category
          </h1>
          <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-white/85 sm:mt-4 sm:text-sm">
            Explore the BERA world, one thoughtfully curated collection at a time.
          </p>
        </div>
      </section>

      <section className="container-x py-14 sm:py-20">
        <SectionHeading eyebrow="Browse the edit" title="Everyday, elevated" description="Find exactly what you're looking for — or something you didn't know you needed."/>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => (<Link key={category._id} href={`/categories/${category.slug}`} className="group surface card-3d overflow-hidden">
              <div className="relative aspect-16/10 overflow-hidden bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950">
                {category.image ? (<Image src={safeImageSrc(category.image)} alt={category.name} fill priority={index < 3} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-105"/>) : (<div className="flex h-full w-full items-center justify-center">
                    <span className="flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-gold-300/80">
                      <Layers className="size-6"/>
                    </span>
                  </div>)}
                <div className="absolute inset-0 bg-gradient-to-t from-brand-950/40 to-transparent"/>
                <span className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full bg-white/90 text-brand-700 opacity-0 transition-all duration-300 group-hover:opacity-100">
                  <ArrowUpRight className="size-4"/>
                </span>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-bold text-ink-900 transition-colors group-hover:text-brand-700">
                    {category.name}
                  </h2>
                  {category.productCount !== undefined && (<Badge tone="brand">{category.productCount} pieces</Badge>)}
                </div>
                {category.description && (<p className="mt-2 text-sm leading-relaxed text-ink-500">{category.description}</p>)}
                <span className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-brand-700">
                  Explore collection →
                </span>
              </div>
            </Link>))}
        </div>
      </section>
    </>);
}
