"use client";

import { DEMO_SAMPLES, type DemoId } from "@/lib/demos/samples";

type Props = {
  onLoad: (sample: { resume: string; jd: string; id: DemoId }) => void;
};

export function SampleDemos({ onLoad }: Props) {
  return (
    <div className="rt-panel rounded-2xl p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        One-click demos
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Loads a fixture resume + JD — then hit redesign (or ⌘/Ctrl+Enter).
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            title={s.hint}
            onClick={() => onLoad({ resume: s.resume, jd: s.jd, id: s.id })}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-4 py-2 text-sm font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
