"use client";
/** Top navigation (owner: SHOW): the four demo destinations; Arena, Wallet and the theme sit on the right. */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { useMode } from "../providers";

const LINKS = [
  {
    href: "/sources/demo",
    label: "Run",
    match: (p: string) => p.startsWith("/sources") || p.startsWith("/runs"),
  },
  {
    href: "/improvement",
    label: "Improvement",
    match: (p: string) =>
      p.startsWith("/improvement") || p.startsWith("/autopilot"),
  },
  {
    href: "/guardrail",
    label: "Cheat detection",
    match: (p: string) => p.startsWith("/guardrail"),
  },
  {
    href: "/pricing",
    label: "Pricing",
    match: (p: string) => p.startsWith("/pricing"),
  },
];

export function Nav() {
  const path = usePathname() ?? "/";
  const { mode, toggle } = useMode();
  // Sticky bar: a hairline border and blurred background appear once the page has scrolled.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div className="site-nav" data-scrolled={scrolled || undefined}>
      <TopNav
        heading={
          <TopNavHeading
            heading="Creemable.ai"
            headingHref="/"
            logo={
              <span className="logo-mark" aria-hidden>
                {"|<<"}
              </span>
            }
          />
        }
        startContent={LINKS.map((l) => (
          <TopNavItem
            key={l.href}
            label={l.label}
            href={l.href}
            isSelected={l.match(path)}
          />
        ))}
        endContent={
          <HStack gap={1}>
            <Button variant="ghost" size="sm" label="Arena" href="/arena" />
            <Button variant="ghost" size="sm" label="Wallet" href="/wallet" />
            <Button
              variant="ghost"
              size="sm"
              label={mode === "dark" ? "Light" : "Dark"}
              onClick={toggle}
            />
          </HStack>
        }
      />
    </div>
  );
}
