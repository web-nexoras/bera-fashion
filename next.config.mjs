const securityHeaders = [
    { key: "X-DNS-Prefetch-Control", value: "on" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: securityHeaders,
            },
        ];
    },
    images: {
        formats: ["image/avif", "image/webp"],
        ...(process.env.ALLOW_LOCAL_IMAGE_HOST === "1" ? { dangerouslyAllowLocalIP: true } : {}),
        remotePatterns: [
            { protocol: "https", hostname: "res.cloudinary.com" },
            { protocol: "https", hostname: "images.unsplash.com" },
            { protocol: "https", hostname: "wear-store.vercel.app" },
            { protocol: "https", hostname: "**" },
            { protocol: "http", hostname: "127.0.0.1" },
            { protocol: "http", hostname: "localhost" },
        ],
    },
    experimental: {
        optimizePackageImports: ["lucide-react", "recharts"],
    },
};
export default nextConfig;
