import BlogPostPage from "@/features/blog/BlogPostPage";
import { fetchBlogPostBySlug } from "@/features/blog/api/blogApi";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await fetchBlogPostBySlug(slug);
  return {
    title: post?.title ?? "Journal Story",
    description: post?.excerpt,
  };
}

export default async function Route({ params }) {
  const { slug } = await params;
  return <BlogPostPage slug={slug} />;
}
