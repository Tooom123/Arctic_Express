"use client";
/**
 * The demo path (owner: SHOW, IDEA §9): Home (a trend and its early places) → Run (places light up) → Improvement →
 * Cheat detection → Pricing → Wallet. One quiet "next" link, bottom right.
 * Keyboard: "]" next, "[" previous (ignored while typing).
 */
import { Button } from "@astryxdesign/core/Button";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

function steps(path: string) {
  const m = path.match(/^\/sources\/([^/]+)/);
  const run = m ? `/sources/${m[1]}` : "/sources/demo";
  return [
    { href: "/", label: "Home", active: path === "/" },
    { href: run, label: "Run", active: path.startsWith("/sources") },
    { href: "/improvement", label: "Improvement", active: path.startsWith("/improvement") },
    { href: "/guardrail", label: "Cheat detection", active: path.startsWith("/guardrail") },
    { href: "/pricing", label: "Pricing", active: path.startsWith("/pricing") },
    { href: "/wallet", label: "Wallet", active: path.startsWith("/wallet") },
  ];
}

export function DemoBar() {
  const path = usePathname() ?? "/";
  const router = useRouter();
  const list = useMemo(() => steps(path), [path]);
  const i = list.findIndex((s) => s.active);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "]" && list[i + 1]) router.push(list[i + 1].href);
      if (e.key === "[" && i > 0) router.push(list[i - 1].href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list, i, router]);

  const next = list[i + 1];
  if (i < 0 || !next) return null;
  return (
    <span className="demonext">
      <Button variant="primary" size="md" href={next.href} label={`${next.label} →`} tooltip={`Demo step ${i + 2} of ${list.length} ( ] )`} />
    </span>
  );
}
