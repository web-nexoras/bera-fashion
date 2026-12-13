import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { SocialLinks } from "@/components/shared/social-links";
import { SITE } from "@/lib/constants";
const groups = [
    {
        title: "Shop",
        links: [
            { label: "All products", href: "/products" },
            { label: "New arrivals", href: "/products?isNewArrival=true" },
            { label: "Best sellers", href: "/products?isBestSeller=true" },
            { label: "Featured", href: "/products?isFeatured=true" },
            { label: "Wishlist", href: "/wishlist" },
        ],
    },
    {
        title: "My account",
        links: [
            { label: "My profile", href: "/dashboard/settings/profile" },
            { label: "My orders", href: "/account/orders" },
            { label: "Addresses", href: "/account/addresses" },
            { label: "Returns", href: "/account/returns" },
            { label: "Track order", href: "/track" },
        ],
    },
    {
        title: "Company",
        links: [
            { label: "Our story", href: "/about" },
            { label: "Journal & blog", href: "/blog" },
            { label: "Contact us", href: "/contact" },
        ],
    },
];
export function StoreFooter() {
    return (<footer className="mt-20 bg-gradient-to-b from-brand-900 to-brand-950 text-white">
      <div className="container-x grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light/>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/80">{SITE.description}</p>
          {(SITE.address || SITE.phone || SITE.email) && (
            <div className="mt-6 space-y-2.5 text-sm text-white/85">
              {SITE.address && <p className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-gold-300"/>{SITE.address}</p>}
              {SITE.phone && <p className="flex items-center gap-2.5"><Phone className="size-4 text-gold-300"/>{SITE.phone}</p>}
              {SITE.email && <p className="flex items-center gap-2.5"><Mail className="size-4 text-gold-300"/>{SITE.email}</p>}
            </div>
          )}
          {SITE.socials.length > 0 && (
            <div className="mt-6">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">Follow us</p>
              <SocialLinks light />
            </div>
          )}
        </div>

        {groups.map((group) => (<div key={group.title}>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-gold-300">{group.title}</h3>
            <ul className="space-y-2.5">
              {group.links.map((link) => (<li key={link.label}>
                  <Link href={link.href} className="text-sm text-white/80 transition-colors hover:text-white">{link.label}</Link>
                </li>))}
            </ul>
          </div>))}
      </div>

      <div className="container-x flex flex-wrap items-center justify-between gap-3 border-t border-white/15 py-5 text-xs text-white/65">
        <p>© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
        <p>Crafted with care in Dhaka, Bangladesh.</p>
      </div>
    </footer>);
}
