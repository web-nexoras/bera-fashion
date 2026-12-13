"use client";

import { useEffect, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fetchBlogPosts } from "../api/blogApi";
import { BLOG_CATEGORIES } from "../data/blogPosts";
import { BlogCard } from "./BlogCard";

export function BlogGrid({ initialPosts = [] }) {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [posts, setPosts] = useState(initialPosts);

  useEffect(() => {
    let active = true;
    fetchBlogPosts({ category, search })
      .then((filtered) => {
        if (active) setPosts(filtered);
      })
      .catch(() => {
        if (active) setPosts([]);
      });
    return () => {
      active = false;
    };
  }, [category, search]);

  if (!initialPosts.length && !search.trim() && category === "All") {
    return (
      <section className="container-x py-14 sm:py-18">
        <div className="surface">
          <EmptyState
            icon={<BookOpen className="size-6" />}
            title="Editorial stories coming soon"
            description="Published journal articles and lookbooks will appear here once added."
            action={
              <ButtonLink href="/products" size="sm">
                Browse collection
              </ButtonLink>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section className="container-x py-14 sm:py-18">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {BLOG_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition-all",
                category === item
                  ? "bg-brand-700 text-white shadow-soft"
                  : "border border-ink-200 bg-white text-ink-600 hover:border-brand-300 hover:text-brand-700"
              )}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search journal..."
            className="pl-9"
            aria-label="Search journal articles"
          />
        </div>
      </div>

      {posts.length ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      ) : (
        <div className="surface p-12 text-center">
          <p className="font-display text-xl font-bold text-ink-900">No stories matched</p>
          <p className="mt-2 text-sm text-ink-500">Try selecting another category or clearing your search.</p>
        </div>
      )}
    </section>
  );
}
