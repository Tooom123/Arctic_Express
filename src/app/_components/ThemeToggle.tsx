"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("light");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    if (t === "light" || t === "dark") setTheme(t);
  }, []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("hindsight_theme", next);
    } catch {
      /* ignore */
    }
  };
  return (
    <button className="btn small" onClick={flip} aria-label="Toggle light and dark theme">
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
