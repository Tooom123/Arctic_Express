"use client";
/** Astryx theme (neutral: black and white) + Next links + light/dark mode (owner: SHOW). */
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from "react";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { defaultThemeSlug, themes } from "../astryx-themes";

type Mode = "light" | "dark";
const ModeContext = createContext<{ mode: Mode; toggle: () => void }>({ mode: "light", toggle: () => {} });
export const useMode = () => useContext(ModeContext);

export function Providers({ children }: { children: React.ReactNode }) {
  // the pre-paint script in layout.tsx chose the mode (window.__hsTheme); apply it before the first paint
  const [mode, setMode] = useState<Mode>("light");
  useLayoutEffect(() => {
    if ((window as unknown as { __hsTheme?: string }).__hsTheme === "dark") setMode("dark");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);
  const toggle = useCallback(() => {
    setMode((m) => {
      const next = m === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("hindsight_theme", next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  return (
    <ModeContext.Provider value={{ mode, toggle }}>
      <Theme theme={themes[defaultThemeSlug]} mode={mode}>
        <LinkProvider component={Link}>{children}</LinkProvider>
      </Theme>
    </ModeContext.Provider>
  );
}
