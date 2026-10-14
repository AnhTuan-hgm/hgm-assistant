import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // The dev server blocks other hosts from its assets; let the tunnelled ones in (README, remote access).
  allowedDevOrigins: (process.env.SCREEN_PUBLIC_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean),
  // No other site may embed the page and spawn brains through it.
  async headers() {
    return [{ source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
