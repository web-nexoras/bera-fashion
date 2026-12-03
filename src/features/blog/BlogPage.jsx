import { fetchBlogPosts } from "./api/blogApi";
import { BlogGrid } from "./components/BlogGrid";
import { BlogHero } from "./components/BlogHero";

export default async function BlogPage() {
  const posts = await fetchBlogPosts();

  return (
    <>
      <BlogHero />
      <BlogGrid initialPosts={posts} />
    </>
  );
}
