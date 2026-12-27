import { JsonLd } from "@/components/shared/json-ld";
import { ProductCard } from "@/components/store/product-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { SectionHeading } from "@/components/ui/section-heading";
import { SITE } from "@/lib/constants";
import { Package } from "lucide-react";
import {
  fetchBestSellers,
  fetchFeaturedProducts,
  fetchHomeBanners,
  fetchHomeCategories,
  fetchNewArrivals,
} from "./api/homeApi";
import { CategoryShowcase } from "./components/CategoryShowcase";
import { HeroSlider } from "./components/HeroSlider";
import { NewsletterSection } from "./components/NewsletterSection";
import { PromoBannersSection } from "./components/PromoBannersSection";
import { ValuePropsSection } from "./components/ValuePropsSection";

export default async function HomePage() {
  const [categories, featured, arrivals, bestSellers, banners] = await Promise.all([
    fetchHomeCategories(),
    fetchFeaturedProducts(8),
    fetchNewArrivals(8),
    fetchBestSellers(8),
    fetchHomeBanners(),
  ]);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: SITE.name,
    url: siteUrl,
    description: SITE.description,
    ...(SITE.phone ? { telephone: SITE.phone } : {}),
    ...(SITE.email ? { email: SITE.email } : {}),
    ...(SITE.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: SITE.address,
            addressCountry: "BD",
          },
        }
      : {}),
    ...(SITE.socials.length ? { sameAs: SITE.socials.map((s) => s.href) } : {}),
  };

  return (
    <>
      <JsonLd data={organizationJsonLd} />
      <HeroSlider slides={banners.hero} />

      <CategoryShowcase categories={categories} />

      <section className="bg-white py-10 sm:py-18 lg:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow="The edit"
            title="Featured favourites"
            description="Selected pieces from the current collection."
            action="Shop all products"
            href="/products"
          />
          {featured.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {featured.slice(0, 8).map((product, index) => (
                <ProductCard key={product._id} product={product} priority={index < 4} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Package className="size-6" />}
              title="No featured products yet"
              description="Featured items from the catalog will appear here."
              action={<ButtonLink href="/products" size="sm">Browse catalog</ButtonLink>}
            />
          )}
        </div>
      </section>

      <section className="container-x py-10 sm:py-18 lg:py-24">
        <SectionHeading
          eyebrow="Just landed"
          title="New arrivals"
          description="Fresh silhouettes added to the collection."
          action="See what's new"
          href="/products?isNewArrival=true"
        />
        {arrivals.length > 0 ? (
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-4 sm:px-0">
            {arrivals.map((product) => (
              <div key={product._id} className="w-[62%] shrink-0 snap-start sm:w-[45%] lg:w-[24%]">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Package className="size-6" />}
            title="No new arrivals yet"
            description="Newly added products will appear here."
            action={<ButtonLink href="/products" size="sm">Browse catalog</ButtonLink>}
          />
        )}
      </section>

      <PromoBannersSection promoLeft={banners.promoLeft} promoRight={banners.promoRight} />

      <section className="bg-brand-50/60 py-10 sm:py-18 lg:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow="Most loved"
            title="Best sellers"
            description="Popular pieces across our live catalog."
            action="Shop best sellers"
            href="/products?isBestSeller=true"
          />
          {bestSellers.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {bestSellers.slice(0, 4).map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Package className="size-6" />}
              title="No bestsellers yet"
              description="Popular items will populate as orders arrive."
              action={<ButtonLink href="/products" size="sm">Browse catalog</ButtonLink>}
            />
          )}
        </div>
      </section>

      <ValuePropsSection />

      <NewsletterSection />
    </>
  );
}
