import { getCategoryBySlug } from "@/api/products";
import { SITE } from "@/lib/constants";
export { default } from "@/features/shop/categories/[slug]/CategoryDetailPage";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const envelope = await getCategoryBySlug(slug);
  const category = envelope?.data;

  if (!category) {
    return {
      title: "Category not found",
      robots: { index: false, follow: false },
    };
  }

  const description =
    (category.description || `Explore curated ${category.name} pieces at ${SITE.name}.`).slice(0, 160);

  return {
    title: `${category.name} Collection`,
    description,
    alternates: { canonical: `/categories/${category.slug || slug}` },
    openGraph: {
      title: `${category.name} Collection | ${SITE.name}`,
      description,
      type: "website",
      images: category.image ? [{ url: category.image, alt: category.name }] : [],
    },
  };
}
