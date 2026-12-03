"use client";
/** One ranked agent as a card (owner: SHOW): rank, plain name, one big score with a bar, 2–3 small figures. */
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import s from "./arena.module.css";

export interface Fig {
  label: string;
  value: ReactNode;
  tip?: string;
}

export function RankList({ children }: { children: ReactNode }) {
  return <ol className={s.list}>{children}</ol>;
}

export function RankCard({
  rank,
  name,
  desc,
  score,
  scoreLabel,
  scoreTip,
  figs,
  replayHref,
}: {
  rank: number;
  name: string;
  desc?: string | null;
  score: number;
  scoreLabel: string;
  scoreTip?: string;
  figs: Fig[];
  replayHref?: string | null;
}) {
  const shown = Number.isInteger(score) ? String(score) : score.toFixed(1);
  const width = Math.max(0, Math.min(100, score));
  const big = (
    <div className={s.score} tabIndex={scoreTip ? 0 : undefined}>
      {shown}
    </div>
  );
  return (
    <li className={`${s.card} ${rank === 1 ? s.winner : ""}`}>
      <div className={s.rank} aria-label={`Rank ${rank}`}>
        {rank}
      </div>
      <div>
        <div className={s.name}>{name}</div>
        {desc ? <div className={s.desc}>{desc}</div> : null}
      </div>
      <div className={s.scoreBox}>
        {scoreTip ? (
          <Tooltip content={scoreTip} placement="below">
            {big}
          </Tooltip>
        ) : (
          big
        )}
        <div className={s.scoreUnit}>{scoreLabel}</div>
      </div>
      <div className={s.barRow}>
        <div className={s.bar} role="img" aria-label={`${scoreLabel}: ${shown} out of 100`}>
          <div className={s.barFill} style={{ width: `${width}%` }} />
        </div>
      </div>
      <div className={s.foot}>
        {figs.map((f) => (
          <div key={f.label} className={s.fig}>
            <span className={s.figValue}>{f.value}</span>
            <span className={s.figLabel}>
              {f.label}
              {f.tip ? <InfoTip size="xsm" label={`About ${f.label}`} content={f.tip} /> : null}
            </span>
          </div>
        ))}
        {replayHref ? (
          <span className={s.replay}>
            <Button size="sm" variant="secondary" label="Replay" href={replayHref} />
          </span>
        ) : null}
      </div>
    </li>
  );
}
