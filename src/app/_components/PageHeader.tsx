"use client";
/**
 * The one page header (owner: SHOW), used on every inner page: a breadcrumb back home + the page name as eyebrow,
 * a short title (≤ ~8 words) saying what the page shows, one plain subtitle sentence, optional actions on the right.
 * Fine print (methodology, tests, CI) goes in <FinePrint> at the bottom of the page, collapsed.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Text } from "@astryxdesign/core/Text";

export function PageHeader({ page, title, subtitle, actions }: { page: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-head-text">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden>/</span>
          <span aria-current="page">{page}</span>
        </nav>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

/** Methodology and fine print, collapsed at the bottom of the page. */
export function FinePrint({ title = "How we measure this", children }: { title?: string; children: ReactNode }) {
  return (
    <section className="fine-print">
      <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">{title}</Text>}>
        <div className="fine-print-body">{children}</div>
      </Collapsible>
    </section>
  );
}
