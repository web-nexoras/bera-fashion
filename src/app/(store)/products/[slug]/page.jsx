import { getProductBySlug } from "@/api/products";
import { SITE } from "@/lib/constants";
import { mainImage } from "@/lib/utils";
export { default } from "@/features/shop/products/[slug]/ProductDetailPage";

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const envelope = await getProductBySlug(slug);
  const product = envelope?.data;

  if (!product) {
    return {
      title: "Product not found",
      robots: { index: false, follow: false },
    };
  }

  const description = (product.description || SITE.description).slice(0, 160);
  const imageUrl = mainImage(product.images);

  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug || slug}` },
    openGraph: {
      title: `${product.name} | ${SITE.name}`,
      description,
      type: "website",
      images: imageUrl ? [{ url: imageUrl, alt: product.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | ${SITE.name}`,
      description,
      images: imageUrl ? [imageUrl] : [],
    },
  };
}
