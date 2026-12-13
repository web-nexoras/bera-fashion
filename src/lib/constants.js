const socialLinks = [
    process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK ? { name: "Facebook", href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK, handle: "Facebook" } : null,
    process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM ? { name: "Instagram", href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM, handle: "Instagram" } : null,
    process.env.NEXT_PUBLIC_SOCIAL_TIKTOK ? { name: "TikTok", href: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK, handle: "TikTok" } : null,
    process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE ? { name: "YouTube", href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE, handle: "YouTube" } : null,
].filter(Boolean);

export const SITE = {
    name: "BERA FASHION",
    shortName: "BERA",
    tagline: "Modern elegance, made for everyday.",
    description: "Discover premium fashion curated for the modern you. Quality fabrics, thoughtful design, and effortless style.",
    email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
    phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? "",
    whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_URL ?? "",
    address: process.env.NEXT_PUBLIC_STORE_ADDRESS ?? "",
    socials: socialLinks,
};
export const ROUTES = {
    home: "/",
    products: "/products",
    product: (slug) => `/products/${slug}`,
    category: (slug) => `/categories/${slug}`,
    cart: "/cart",
    checkout: "/checkout",
    wishlist: "/wishlist",
    orders: "/orders",
    track: "/track",
    account: "/account",
    admin: "/admin",
    login: "/sign-in",
    register: "/sign-up",
};
export const PENDING_ORDER_ITEM_KEY = "bera:pending-order-item";
export const ORDER_STATUSES = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
];
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
export const PRODUCT_STATUSES = ["draft", "active", "inactive", "out_of_stock"];
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
export const BANGLADESH_DIVISIONS = [
    "Dhaka",
    "Chattogram",
    "Rajshahi",
    "Khulna",
    "Barishal",
    "Sylhet",
    "Rangpur",
    "Mymensingh",
];
