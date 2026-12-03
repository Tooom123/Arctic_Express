"use client";
/** Top navigation (owner: SHOW): the four demo destinations; Arena, Wallet and the theme sit on the right. */
import { usePathname } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { useMode } from "../providers";

const LINKS = [
  { href: "/sources/demo", label: "Run", match: (p: string) => p.startsWith("/sources") || p.startsWith("/runs") },
  { href: "/improvement", label: "Improvement", match: (p: string) => p.startsWith("/improvement") || p.startsWith("/autopilot") },
  { href: "/guardrail", label: "Guardrail", match: (p: string) => p.startsWith("/guardrail") },
  { href: "/pricing", label: "Pricing", match: (p: string) => p.startsWith("/pricing") || p.startsWith("/wallet") },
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
      endContent={
        <HStack gap={1}>
          <Button variant="ghost" size="sm" label="Arena" href="/arena" />
          <Button variant="ghost" size="sm" label="Wallet" href="/wallet" />
          <Button variant="ghost" size="sm" label={mode === "dark" ? "Light" : "Dark"} onClick={toggle} />
        </HStack>
      }
    />
  );
}
