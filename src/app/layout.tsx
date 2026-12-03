import "./globals.css";
import type { Metadata } from "next";
import { DemoBar } from "./_components/DemoBar";
import { Nav } from "./_components/Nav";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Hindsight — Backtesting for research agents.",
  description: "We send your agent back to the web as it was, and score whether it found the places where trends started, before everyone else.",
};

// Saved theme, then ?theme=, then the OS preference. Runs before paint: no flash.
const THEME_SCRIPT = `try{var q=new URLSearchParams(location.search).get("theme");var t=q||localStorage.getItem("hindsight_theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");t=t==="dark"?"dark":"light";window.__hsTheme=t;document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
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
