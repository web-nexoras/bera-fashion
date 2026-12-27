import { getCategories, getProducts } from "@/api/products";
import { serverFetch } from "@/lib/api/server";

/** Safely unwraps an envelope returned by serverFetch using explicit .then().catch(). */
function unwrapSectionList(promise, sectionName) {
  return promise
    .then((envelope) => {
      if (!envelope?.success) {
        return [];
      }
      return Array.isArray(envelope.data) ? envelope.data : [];
    })
    .catch((error) => {
      console.error(`[homeApi] Failed to load ${sectionName}:`, error);
      return [];
    });
}

/** Fetches active storefront categories independently for the Home showcase. */
export function fetchHomeCategories() {
  return unwrapSectionList(getCategories(), "categories");
}

/** Fetches featured collection products independently. */
export function fetchFeaturedProducts(limit = 8) {
  return unwrapSectionList(getProducts(`?isFeatured=true&limit=${limit}`), "featured products");
}

/** Fetches latest new arrival products independently. */
export function fetchNewArrivals(limit = 8) {
  return unwrapSectionList(getProducts(`?isNewArrival=true&limit=${limit}`), "new arrivals");
}

/** Fetches top best-selling products independently. */
export function fetchBestSellers(limit = 8) {
  return unwrapSectionList(getProducts(`?isBestSeller=true&limit=${limit}`), "best sellers");
}

/** Fetches active dashboard-managed homepage banners (hero slides + promo cards). */
export function fetchHomeBanners() {
  return serverFetch("banners")
    .then((envelope) => {
      if (!envelope?.success || !envelope?.data) {
        return { hero: [], promoLeft: null, promoRight: null };
      }
      return {
        hero: Array.isArray(envelope.data.hero) ? envelope.data.hero : [],
        promoLeft: envelope.data.promoLeft || null,
        promoRight: envelope.data.promoRight || null,
      };
    })
    .catch((error) => {
      console.error("[homeApi] Failed to load banners:", error);
      return { hero: [], promoLeft: null, promoRight: null };
    });
}
