"use client";
/** Top navigation: four destinations (owner: SHOW). */
import { usePathname } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { useMode } from "../providers";

const LINKS = [
  { href: "/runs/demo", label: "Run", match: (p: string) => p.startsWith("/runs") },
  { href: "/autopilot/demo", label: "Autopilot", match: (p: string) => p.startsWith("/autopilot") },
  { href: "/arena", label: "Arena", match: (p: string) => p.startsWith("/arena") },
  { href: "/wallet", label: "Wallet", match: (p: string) => p.startsWith("/wallet") },
];

export function Nav() {
  const path = usePathname() ?? "/";
  const { mode, toggle } = useMode();
  return (
    <TopNav
      heading={<TopNavHeading heading="Hindsight" headingHref="/" logo={<span className="logo-mark" aria-hidden>{"|<<"}</span>} />}
      startContent={LINKS.map((l) => (
        <TopNavItem key={l.href} label={l.label} href={l.href} isSelected={l.match(path)} />
      ))}
      endContent={<Button variant="ghost" size="sm" label={mode === "dark" ? "Light" : "Dark"} onClick={toggle} />}
    />
  );
}
