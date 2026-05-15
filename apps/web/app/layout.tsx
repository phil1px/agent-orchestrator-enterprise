import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Agent Orchestrator - Enterprise Demo",
  description: "Multi-agent invoice workflow with human-in-the-loop approval",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* MUI's CssBaseline takes over background + text colours via the
          ThemeProvider in (app)/layout.tsx. The bg-zinc-950 here is just a
          fallback for routes outside the (app) group (e.g. /login while we
          haven't migrated it yet). */}
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">{children}</body>
    </html>
  );
}
