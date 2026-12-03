import { ProductCard } from "@/components/store/product-card";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  fetchBestSellers,
  fetchFeaturedProducts,
  fetchHomeCategories,
  fetchNewArrivals,
} from "./api/homeApi";
import { CategoryShowcase } from "./components/CategoryShowcase";
import { HeroSlider } from "./components/HeroSlider";
import { NewsletterSection } from "./components/NewsletterSection";
import { PromoBannersSection } from "./components/PromoBannersSection";
import { ValuePropsSection } from "./components/ValuePropsSection";

export default async function HomePage() {
  // Fetch each Home section through dedicated helpers with independent .then().catch() guards.
  const [categories, featured, arrivals, bestSellers] = await Promise.all([
    fetchHomeCategories(),
    fetchFeaturedProducts(8),
    fetchNewArrivals(8),
    fetchBestSellers(8),
  ]);

  return (
    <>
      <HeroSlider />

      <CategoryShowcase categories={categories} />

      <section className="bg-white py-18 sm:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow="The edit"
            title="Featured favourites"
            description="The pieces our community keeps coming back for."
            action="Shop all products"
            href="/products"
          />
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {featured.slice(0, 8).map((product, index) => (
              <ProductCard key={product._id} product={product} priority={index < 4} />
            ))}
          </div>
        </div>
      </section>

      <section className="container-x py-18 sm:py-24">
        <SectionHeading
          eyebrow="Just landed"
          title="New arrivals"
          description="Fresh silhouettes, first look. Added to the collection this season."
          action="See what's new"
          href="/products?isNewArrival=true"
        />
        <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {arrivals.map((product) => (
            <div key={product._id} className="w-[72%] shrink-0 snap-start sm:w-[45%] lg:w-[24%]">
              <ProductCard product={product} />
            </div>
          ))}
          {arrivals.length === 0 && (
            <p className="py-8 text-sm text-ink-500">New pieces are on their way.</p>
          )}
        </div>
      </section>

      <PromoBannersSection />

      <section className="bg-brand-50/60 py-18 sm:py-24">
        <div className="container-x">
          <SectionHeading
            eyebrow="Most loved"
            title="Best sellers"
            description="Tried, tested and loved by thousands of customers."
            action="Shop best sellers"
            href="/products?isBestSeller=true"
            centered
          />
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {bestSellers.slice(0, 4).map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <ValuePropsSection />

      <NewsletterSection />
    </>
  );
}
