import { BLOG_POSTS } from "../data/blogPosts";

/**
 * Fetches blog posts filtered by category/search using Promise .then().catch() handling.
 */
export function fetchBlogPosts({ category = "All", search = "" } = {}) {
  return Promise.resolve(BLOG_POSTS)
    .then((posts) => {
      const normalizedSearch = search.trim().toLowerCase();
      return posts.filter((post) => {
        const matchesCategory = category === "All" || post.category === category;
        const matchesSearch =
          !normalizedSearch ||
          post.title.toLowerCase().includes(normalizedSearch) ||
          post.excerpt.toLowerCase().includes(normalizedSearch) ||
          post.tags.some((tag) => tag.toLowerCase().includes(normalizedSearch));
        return matchesCategory && matchesSearch;
      });
    })
    .catch((error) => {
      console.error("[blogApi] Failed to filter blog posts:", error);
      return [];
    });
}

/**
 * Fetches a single blog post by slug safely with .then().catch().
 */
export function fetchBlogPostBySlug(slug) {
  return Promise.resolve(BLOG_POSTS)
    .then((posts) => posts.find((post) => post.slug === slug) ?? null)
    .catch(() => null);
}
