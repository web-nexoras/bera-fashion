import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export function BlogCard({ post }) {
  return (
    <article className="surface card-3d group flex flex-col overflow-hidden">
      <Link href={`/blog/${post.slug}`} className="relative aspect-16/10 overflow-hidden bg-brand-100">
        <Image
          src={post.coverImage}
          alt={post.title}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-2 text-xs text-ink-400">
          <Badge tone="brand">{post.category}</Badge>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5" /> {post.readTime}
          </span>
        </div>
        <h2 className="mt-4 font-display text-xl font-bold leading-snug text-ink-900 transition-colors group-hover:text-brand-700">
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h2>
        <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-600">{post.excerpt}</p>
        <div className="mt-5 flex items-center justify-between border-t border-ink-100 pt-4 text-xs">
          <span className="text-ink-400">{formatDate(post.publishedAt)}</span>
          <Link
            href={`/blog/${post.slug}`}
            className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:underline"
          >
            Read story <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
