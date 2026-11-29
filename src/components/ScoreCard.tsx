"use client";

import type { AtsResult } from "@/lib/types/resume";

type Props = {
  ats: AtsResult | null;
  beforeAts?: AtsResult | null;
};

export function ScoreCard({ ats, beforeAts }: Props) {
  if (!ats) {
    return (
      <div className="rt-panel rounded-2xl border-dashed p-5 text-sm text-[var(--muted)]">
        Paste a resume and job description, then analyze to see your ATS match
        score.
      </div>
    );
  }

  const tone =
    ats.score >= 70 ? "good" : ats.score >= 45 ? "mid" : "low";
  const color =
    tone === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "mid"
        ? "text-amber-600 dark:text-amber-400"
        : "text-rose-600 dark:text-rose-400";

  return (
    <div className="rt-panel rounded-2xl p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            ATS match
          </p>
          <p
            className={`mt-1 font-[family-name:var(--font-display)] text-5xl font-bold tracking-tight ${color}`}
          >
            {ats.score}%
          </p>
          {beforeAts ? (
            <p className="mt-1 text-xs text-[var(--muted)]">
              Before redesign: {beforeAts.score}%
            </p>
          ) : null}
        </div>
        <div className="text-right text-sm text-[var(--muted)]">
          <p>{ats.matched.length} matched</p>
          <p>{ats.gaps.length} gaps</p>
        </div>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] transition-all"
          style={{ width: `${Math.min(100, Math.max(0, ats.score))}%` }}
        />
      </div>
    </div>
  );
}
