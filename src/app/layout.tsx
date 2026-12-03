import "./globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { DemoBar } from "./_components/DemoBar";
import { Nav } from "./_components/Nav";
import { Providers } from "./providers";

// Geist for headings and figures, Inter for body text, Geist Mono for code and data (globals.css maps them onto Astryx tokens)
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Creemable.ai — Backtesting for AI agents.",
  description: "We send your research agent back to the web as it was, and score whether it found where trends started, before everyone else.",
};

// Saved theme, then ?theme=, then the OS preference. Runs before paint: no flash.
const THEME_SCRIPT = `try{var q=new URLSearchParams(location.search).get("theme");var t=q||localStorage.getItem("hindsight_theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");t=t==="dark"?"dark":"light";window.__hsTheme=t;document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${geist.variable} ${inter.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>
          <Nav />
          {children}
          <DemoBar />
        </Providers>
      </body>
    </html>
  );
}
