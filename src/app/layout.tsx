import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "./_components/ThemeToggle";
import { Geist, Geist_Mono } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "HINDSIGHT — backtest your agent on the web as it was",
  description:
    "A training ground for prediction agents: replay the past through the web as it was, catch look-ahead cheating, and let the agent pay to improve itself.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script
          // apply the saved theme before paint (light is the default)
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("hindsight_theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body>
        <nav className="nav">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden />
            HINDSIGHT
          </Link>
          <div className="nav-links">
            <Link href="/">Benchmarks</Link>
            <Link href="/runs/demo">Live run</Link>
            <Link href="/runs/demo/report">Report</Link>
            <Link href="/autopilot/demo">Autopilot</Link>
            <Link href="/wallet">Wallet</Link>
          </div>
          <ThemeToggle />
        </nav>
        {children}
      </body>
    </html>
  );
}
