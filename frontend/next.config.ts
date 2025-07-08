// frontend/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable experimental features for better performance
  experimental: {
    // Enable Turbopack for faster builds
    turbo: {
      rules: {
        "*.svg": {
          loaders: ["@svgr/webpack"],
          as: "*.js",
        },
      },
    },
    // Optimize bundle
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
  },
  // Faster compilation
  swcMinify: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.fbcdn.net",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "**.facebook.com",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "scontent.f*.fna.fbcdn.net",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "scontent-*.fna.fbcdn.net",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "external-*.xx.fbcdn.net",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "scontent.fgyn22-1.fna.fbcdn.net",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "placehold.co",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "kgip.com",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "example.com",
        pathname: "**",
      },
      {
        protocol: "https",
        hostname: "encrypted-tbn0.gstatic.com",
        pathname: "**",
      },
    ],
    unoptimized: true,
    domains: ["fbcdn.net", "facebook.com", "fna.fbcdn.net", "fbcdn.com"],
  },
  // Proxying and PostHog rewrites
  async rewrites() {
    const posthogRewrites = [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
      {
        source: "/ingest/decide",
        destination: "https://us.i.posthog.com/decide",
      },
    ];

    if (process.env.NODE_ENV === "development") {
      return [
        {
          source: "/api/backend/:path*",
          destination: "http://localhost:3001/api/:path*",
        },
        ...posthogRewrites,
      ];
    }

    return posthogRewrites;
  },
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
