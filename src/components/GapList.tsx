"use client";

import type { AtsResult, KeywordHit } from "@/lib/types/resume";

type Props = {
  ats: AtsResult | null;
};

function chipTerms(hits: KeywordHit[]): string[] {
  return hits
    .filter((k) => k.category === "skill" || k.category === "tool" || k.category === "domain")
    .map((k) => k.term)
    .filter((t, i, arr) => arr.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);
}

function displayChip(term: string): string {
  if (term.length <= 3) return term.toUpperCase();
  return term.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function GapList({ ats }: Props) {
  if (!ats) return null;

  const matched = chipTerms(ats.matched);
  const gaps = chipTerms(ats.gaps);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChipGroup
        title="Matched keywords"
        empty="No overlaps yet"
        items={matched}
        variant="match"
      />
      <ChipGroup
        title="Gaps vs job description"
        empty="No major gaps"
        items={gaps}
        variant="gap"
      />
    </div>
  );
}

function ChipGroup({
  title,
  items,
  empty,
  variant,
}: {
  title: string;
  items: string[];
  empty: string;
  variant: "match" | "gap";
}) {
  const shown = items.slice(0, 24);
  const more = items.length - shown.length;
  return (
    <div className="rt-panel rounded-2xl p-4">
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {shown.map((term) => (
            <li
              key={term}
              className={
                variant === "match"
                  ? "rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                  : "rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-800 dark:text-rose-300"
              }
            >
              {displayChip(term)}
            </li>
          ))}
          {more > 0 ? (
            <li className="rounded-md px-2.5 py-1 text-xs text-[var(--muted)]">+{more} more</li>
          ) : null}
        </ul>
      )}
    </div>
  );
}
