import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // The "N" Next.js dev tools button sat over the tab row on the always-on screen (AnhTuan, 2026-10-21).
  devIndicators: false,
  // The dev server blocks other hosts from its assets; let the tunnelled ones in (README, remote access).
  allowedDevOrigins: (process.env.SCREEN_PUBLIC_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean),
  // No other site may embed the page and spawn brains through it. 'self', not 'none': the desktop app's tab row
  // (/tabs) shows each tab as this same origin in a frame.
  async headers() {
    return [{ source: "/(.*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] }];
  },
  // Tell coding agents when the installed Next.js has a security advisory (`next upgrade --agent=security`, 2026-11-18).
  experimental: {
    agentUpgrade: "security",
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
