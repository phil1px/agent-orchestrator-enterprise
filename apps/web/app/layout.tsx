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
      style={{ height: "100%" }}
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body suppressHydrationWarning style={{ minHeight: "100%", margin: 0 }}>
        {children}
      </body>
    </html>
  );
}
