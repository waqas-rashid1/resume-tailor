"use client";

import type { HonestyFlag } from "@/lib/types/resume";

type Props = {
  flags: HonestyFlag[];
  onStrip: (term: string) => void;
  onStripAll: () => void;
};

export function HonestyFlags({ flags, onStrip, onStripAll }: Props) {
  if (!flags.length) return null;

  return (
    <div className="rt-panel rounded-2xl border-amber-500/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
            Honesty flags
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Stack that appears after redesign but was not on your original resume.
            Strip before applying if you cannot defend it in an interview.
          </p>
        </div>
        <button
          type="button"
          className="rounded-full border border-amber-600/40 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/15 dark:text-amber-200"
          onClick={onStripAll}
        >
          Strip all
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {flags.map((f) => (
          <li key={f.term}>
            <button
              type="button"
              title={`${f.reason} · in ${f.locations.join(", ")} — click to strip`}
              onClick={() => onStrip(f.term)}
              className="rounded-md bg-amber-400/25 px-2.5 py-1 text-xs font-semibold text-amber-950 transition hover:bg-amber-400/40 dark:text-amber-100"
            >
              {f.term}
              <span className="ml-1.5 opacity-60">✕</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
