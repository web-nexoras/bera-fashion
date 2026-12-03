import { Headphones, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { unsplashPhoto } from "@/lib/images";

/** Slides rendered by the homepage editorial hero carousel. */
export const HERO_SLIDES = [
  {
    image: "/images/hero-banner-1.jpg",
    eyebrow: "The new season edit",
    titlePrefix: "Elegance,",
    titleHighlight: "worn",
    titleSuffix: "every day.",
    copy: "Considered silhouettes, premium fabrics and quiet details. Discover pieces crafted for the modern woman — from slow mornings to special occasions.",
    href: "/products",
    cta: "Shop the collection",
  },
  {
    image: "/images/hero-banner-2.jpg",
    eyebrow: "New arrivals · 2026",
    titlePrefix: "Flow into your",
    titleHighlight: "own",
    titleSuffix: "story.",
    copy: "Palazzo drapes, full-sleeve elegance and effortless layers — meet the pieces that move beautifully with you, every single day.",
    href: "/products?isNewArrival=true",
    cta: "Explore new arrivals",
  },
  {
    image: "/images/hero-banner-3.jpg",
    eyebrow: "The BERA standard",
    titlePrefix: "Quality that moves",
    titleHighlight: "with you.",
    titleSuffix: "",
    copy: "Small details make a lasting difference. Carefully selected fabrics and versatile feminine designs, made to become part of your story.",
    href: "/about",
    cta: "Discover our story",
  },
];

/** Dual editorial spotlight banners displayed below new arrivals. */
export const PROMO_BANNERS = {
  left: {
    image: unsplashPhoto("photo-1581044777550-4cfa60707c03", 1200),
    alt: "Seasonal editorial",
    eyebrow: "Full sleeve collection",
    title: "Effortless style, every sleeve",
    copy: "Elegant full-sleeve tops and statement pieces crafted for the modern woman — from daily wear to special occasions.",
    href: "/products?isNewArrival=true",
    cta: "Discover the edit",
  },
  right: {
    image: unsplashPhoto("photo-1588117305388-c2631a279f82", 1200),
    alt: "Atelier craftsmanship",
    eyebrow: "Made with intention",
    title: "Quality you can feel",
    copy: "Small-batch production, responsible materials and finishes made to last beyond a season.",
    href: "/about",
    cta: "Our story",
  },
};

/** Storefront trust & service value propositions. */
export const VALUE_PROPS = [
  { icon: Truck, title: "Islandwide delivery", text: "Fast, reliable shipping right to your door." },
  { icon: ShieldCheck, title: "Secure payments", text: "Cash on delivery or encrypted SSLCommerz checkout." },
  { icon: RotateCcw, title: "7-day returns", text: "Easy exchanges if the fit isn't quite right." },
  { icon: Headphones, title: "Personal support", text: "Real people, ready to help you every day." },
];
