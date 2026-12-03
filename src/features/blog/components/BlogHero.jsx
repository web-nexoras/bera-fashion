import { Badge } from "@/components/ui/badge";

export function BlogHero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-r from-brand-800 via-brand-700 to-brand-600 py-14 text-white sm:py-18">
      <div className="container-x relative">
        <Badge tone="gold">BERA Journal</Badge>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Stories of fabric, form &amp; craft
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85">
          Editorial styling guides, atelier craftsmanship notes, and garment care rituals curated by our Dhaka design studio.
        </p>
      </div>
    </section>
  );
}
