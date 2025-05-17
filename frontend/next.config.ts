// frontend/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  // Add the rewrites function for proxying in development
  async rewrites() {
    if (process.env.NODE_ENV === "development") {
      return [
        {
          source: "/api/backend/:path*",
          destination: "http://localhost:3001/api/:path*",
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
