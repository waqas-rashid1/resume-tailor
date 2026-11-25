"use client";

import type { AtsResult } from "@/lib/types/resume";

type Props = {
  ats: AtsResult | null;
};

export function GapList({ ats }: Props) {
  if (!ats) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChipGroup
        title="Matched keywords"
        empty="No overlaps yet"
        items={ats.matched.map((k) => k.term)}
        variant="match"
      />
      <ChipGroup
        title="Gaps vs job description"
        empty="No major gaps"
        items={ats.gaps.map((k) => k.term)}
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
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="text-sm font-medium text-[var(--muted)]">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.slice(0, 24).map((term) => (
            <li
              key={term}
              className={
                variant === "match"
                  ? "rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                  : "rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-800 dark:text-rose-300"
              }
            >
              {term}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
