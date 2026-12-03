import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Geist_Mono, Inter } from "next/font/google";
import { DemoBar } from "./_components/DemoBar";
import { NavLinks } from "./_components/NavLinks";
import { ThemeToggle } from "./_components/ThemeToggle";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", style: ["normal", "italic"], axes: ["opsz"], display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "HINDSIGHT — backtest your agent on the web as it was",
  description:
    "A training ground for prediction agents: replay the past through the web as it was, catch look-ahead cheating, and let the agent pay to improve itself.",
};

// Saved theme first, then ?theme=, then the OS preference. Runs before paint: no flash.
const THEME_SCRIPT = `try{var q=new URLSearchParams(location.search).get("theme");var t=q||localStorage.getItem("hindsight_theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${inter.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <header className="nav">
          <div className="container nav-inner">
            <Link href="/" className="brand" aria-label="HINDSIGHT home">
              <span className="brand-mark" aria-hidden />
              Hindsight
            </Link>
            <NavLinks />
            <span className="spacer" />
            <ThemeToggle />
          </div>
        </header>
        {children}
        <DemoBar />
      </body>
    </html>
  );
}
