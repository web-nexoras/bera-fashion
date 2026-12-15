import { getCategories, getProducts } from "@/api/products";

export const revalidate = 300;

export default async function sitemap() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const now = new Date();

  const staticRoutes = ["", "/products", "/categories", "/about", "/contact", "/privacy", "/terms"].map(
    (path) => ({
      url: `${siteUrl}${path || "/"}`,
      lastModified: now,
      changeFrequency: path === "" || path === "/products" ? "daily" : "weekly",
      priority: path === "" ? 1.0 : path === "/products" ? 0.9 : 0.7,
    })
  );

  let categoryRoutes = [];
  let productRoutes = [];

  try {
    const [categoriesEnv, productsEnv] = await Promise.all([
      getCategories(),
      getProducts("?limit=100"),
    ]);

    if (categoriesEnv?.success && Array.isArray(categoriesEnv.data)) {
      categoryRoutes = categoriesEnv.data
        .filter((cat) => cat?.slug)
        .map((cat) => ({
          url: `${siteUrl}/categories/${cat.slug}`,
          lastModified: cat.updatedAt ? new Date(cat.updatedAt) : now,
          changeFrequency: "weekly",
          priority: 0.8,
        }));
    }

    if (productsEnv?.success && Array.isArray(productsEnv.data)) {
      productRoutes = productsEnv.data
        .filter((item) => item?.slug)
        .map((item) => ({
          url: `${siteUrl}/products/${item.slug}`,
          lastModified: item.updatedAt ? new Date(item.updatedAt) : now,
          changeFrequency: "daily",
          priority: 0.85,
        }));
    }
  } catch {
    // Serve static routes smoothly if backend is unreachable during build.
  }

  return [...staticRoutes, ...categoryRoutes, ...productRoutes];
}
