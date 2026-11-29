"use client";

import type { RedesignIntensity } from "@/lib/types/resume";

type Props = {
  value: RedesignIntensity;
  onChange: (v: RedesignIntensity) => void;
};

const OPTIONS: { id: RedesignIntensity; label: string; hint: string }[] = [
  {
    id: "titles",
    label: "Titles only",
    hint: "Remap job titles; keep bullets & skills",
  },
  {
    id: "skills-summary",
    label: "Conservative",
    hint: "Titles + skills + summary; keep bullets",
  },
  {
    id: "transferable",
    label: "Transferable",
    hint: "Huge domain gaps — bridge language, no fake stack claims",
  },
  {
    id: "full",
    label: "Full redesign",
    hint: "Titles, bullets, skills, summary, timeline",
  },
];

export function IntensitySlider({ value, onChange }: Props) {
  return (
    <div className="rt-panel rounded-2xl p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        Redesign intensity
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {OPTIONS.map((opt) => {
          const on = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                on
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--shadow-lift)]"
                  : "border-[var(--border)] bg-[var(--surface-solid)] hover:border-[var(--accent)]"
              }`}
            >
              <p className="text-sm font-semibold">{opt.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                {opt.hint}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
