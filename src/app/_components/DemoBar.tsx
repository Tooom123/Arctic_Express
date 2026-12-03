"use client";
/**
 * The demo path, always one click away (owner: SHOW): Home → Run → Report → Autopilot → Wallet, in under 90 s.
 * Keyboard: "]" next step, "[" previous step (ignored while typing).
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

function steps(path: string) {
  // stay on the run being shown: its report is the next step
  const m = path.match(/^\/runs\/([^/]+)/);
  const run = m ? `/runs/${m[1]}` : "/runs/demo";
  return [
    { href: "/", label: "Home", active: path === "/" },
    { href: run, label: "Run", active: /^\/runs\/[^/]+\/?$/.test(path) },
    { href: `${run}/report`, label: "Report", active: /^\/runs\/[^/]+\/report/.test(path) },
    { href: "/autopilot/demo", label: "Autopilot", active: path.startsWith("/autopilot") },
    { href: "/wallet", label: "Wallet", active: path.startsWith("/wallet") },
  ];
}

export function DemoBar() {
  const path = usePathname() ?? "/";
  const router = useRouter();
  const list = useMemo(() => steps(path), [path]);
  const i = list.findIndex((s) => s.active);
  const next = list[i + 1];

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

  if (i < 0) return null;
  return (
    <nav className="demobar" aria-label="Demo path">
      <span className="lbl">Demo</span>
      {list.map((s, k) => (
        <Link key={s.label} href={s.href} className="step" aria-current={s.active ? "step" : undefined}>
          <span className="n">{k + 1}</span>
          {s.label}
        </Link>
      ))}
      {next && (
        <Link href={next.href} className="btn btn-ink btn-sm next" title="Next step ( ] )">
          Next
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      )}
    </nav>
  );
}
