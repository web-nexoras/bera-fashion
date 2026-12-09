import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { Badge } from "@/components/ui/badge";
import { SITE } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { fetchBlogPostBySlug } from "./api/blogApi";

export default async function BlogPostPage({ slug }) {
  const post = await fetchBlogPostBySlug(slug);
  if (!post) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    image: `${siteUrl}${post.coverImage}`,
    author: { "@type": "Person", name: post.author },
    publisher: { "@type": "Organization", name: SITE.name },
  };

  return (
    <article className="container-x py-12 sm:py-16">
      <JsonLd data={articleJsonLd} />
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-xs font-semibold text-ink-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft className="size-3.5" /> Back to journal
      </Link>

      <header className="mt-6 max-w-3xl">
        <Badge tone="brand">{post.category}</Badge>
        <h1 className="mt-4 font-display text-3xl font-bold leading-tight text-ink-900 sm:text-5xl">
          {post.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-600">{post.excerpt}</p>
        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-ink-500">
          <span className="font-semibold text-ink-700">{post.author}</span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" /> {formatDate(post.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" /> {post.readTime}
          </span>
        </div>
      </header>

      <div className="relative mt-8 aspect-21/9 overflow-hidden rounded-3xl bg-brand-100 shadow-soft">
        <Image src={post.coverImage} alt={post.title} fill priority sizes="100vw" className="object-cover" />
      </div>

      <div className="mx-auto mt-10 max-w-3xl space-y-8">
        {post.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-2xl font-bold text-ink-900">{section.heading}</h2>
            <p className="mt-3 text-base leading-8 text-ink-600">{section.body}</p>
          </section>
        ))}

        <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-6">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700"
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}
