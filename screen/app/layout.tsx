import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { ChatSidebar } from "@/components/chat-sidebar";
import { FrameBridge } from "@/components/frame-bridge";
import { ORBIT_FRAME } from "@/lib/frame";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "HGM screen",
  description: "Talk to the HiddenGem assistant",
};

// suppressHydrationWarning: Grammarly and Scribe add attributes to <html> and <body> before React loads.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} dark-mode h-full antialiased`} suppressHydrationWarning>
      <body className="bg-primary text-primary" suppressHydrationWarning>
        {/* The installed app's manifest, sent with the Cloudflare Access cookie (app/app.webmanifest). React puts it in <head>. */}
        <link rel="manifest" href="/app.webmanifest" crossOrigin="use-credentials" />
        {/* A page inside a frame (a tab of the app's tab row, an agent's chat panel) has no sidebar: the fixed tabs AI team,
            Web team, My to-do and Summary stand in for it (AnhTuan's Loom, 2026-10-28: "no sidebar needed"). Set before the
            first paint, so it never flashes; a phone, with no tab row, keeps the sidebar. ?in-tab on the address does the same
            on its own, so a /fix job's desktop shot shows the page as a tab does (lib/in-tab.test.mjs runs this script). */}
        <script dangerouslySetInnerHTML={{ __html: "if(window.parent!==window||new URLSearchParams(location.search).has('in-tab'))document.documentElement.classList.add('in-tab')" }} />
        {/* An agent's chat panel (ORBIT_FRAME) hides the big photo before the first paint too: added after load, his own
            photo flashed in Sophia's chat before it hid (AnhTuan's Loom, 2026-10-30). */}
        <script dangerouslySetInnerHTML={{ __html: `if(window.name===${JSON.stringify(ORBIT_FRAME)})document.documentElement.classList.add('in-orbit')` }} />
        {/* Inside a tab of /tabs, links to chats open tabs instead of navigating (components/frame-bridge.tsx). */}
        <FrameBridge />
        {/* Every page shares the sidebar; a page renders only its <main>. The tab row (/tabs) hides it. */}
        <div className="hgm-shell flex h-dvh flex-col lg:flex-row">
          <ChatSidebar />
          {children}
        </div>
      </body>
    </html>
  );
}
