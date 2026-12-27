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
      { label: "Contact us", href: "/contact" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
];

export function StoreFooter() {
  return (
    <footer className="mt-14 bg-gradient-to-b from-brand-900 to-brand-950 text-white sm:mt-20">
      <div className="container-x grid gap-8 py-10 sm:py-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <Logo light />
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/80 sm:mt-5 sm:text-sm">
            {SITE.description}
          </p>
          {(SITE.address || SITE.phone || SITE.email) && (
            <div className="mt-5 space-y-2 text-xs text-white/85 sm:mt-6 sm:space-y-2.5 sm:text-sm">
              {SITE.address && (
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-gold-300" />
                  <span className="min-w-0 break-words">{SITE.address}</span>
                </p>
              )}
              {SITE.phone && (
                <p className="flex items-center gap-2.5">
                  <Phone className="size-4 shrink-0 text-gold-300" />
                  <a href={`tel:${SITE.phone}`} className="transition-colors hover:text-white">
                    {SITE.phone}
                  </a>
                </p>
              )}
              {SITE.email && (
                <p className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-gold-300" />
                  <a
                    href={`mailto:${SITE.email}`}
                    className="min-w-0 break-all transition-colors hover:text-white"
                  >
                    {SITE.email}
                  </a>
                </p>
              )}
            </div>
          )}
          {SITE.socials.length > 0 && (
            <div className="mt-5 sm:mt-6">
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300 sm:text-[11px]">
                Follow us
              </p>
              <SocialLinks light />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-white/10 pt-8 sm:grid-cols-3 lg:col-span-7 lg:border-t-0 lg:pt-0">
          {groups.map((group) => (
            <div key={group.title} className="min-w-0">
              <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 sm:mb-4 sm:text-xs sm:tracking-[0.2em]">
                {group.title}
              </h3>
              <ul className="space-y-2 sm:space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-block text-xs text-white/80 transition-colors hover:text-white sm:text-sm"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 pb-20 text-center text-[11px] text-white/65 sm:flex-row sm:pb-5 sm:text-left sm:text-xs">
          <p>
            © {new Date().getFullYear()} {SITE.name}. All rights reserved.
          </p>
          <p>Crafted with care in Dhaka, Bangladesh.</p>
        </div>
      </div>
    </footer>
  );
}
