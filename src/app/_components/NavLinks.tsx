"use client";
/** Four destinations, active state from the path (owner: SHOW). The report is reached from a run. */
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/runs/demo", label: "Live run", match: (p: string) => p.startsWith("/runs") },
  { href: "/autopilot/demo", label: "Autopilot", match: (p: string) => p.startsWith("/autopilot") },
  { href: "/arena", label: "Arena", match: (p: string) => p.startsWith("/arena") },
  { href: "/wallet", label: "Wallet", match: (p: string) => p.startsWith("/wallet") },
];

export function NavLinks() {
  const path = usePathname() ?? "/";
  return (
    <nav className="nav-links" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={l.match(path) ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
