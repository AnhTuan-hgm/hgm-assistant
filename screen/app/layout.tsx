import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { ChatSidebar } from "@/components/chat-sidebar";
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
        {/* Every page shares the sidebar; a page renders only its <main>. */}
        <div className="flex h-dvh flex-col lg:flex-row">
          <ChatSidebar />
          {children}
        </div>
      </body>
    </html>
  );
}
