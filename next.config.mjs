const nextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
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
