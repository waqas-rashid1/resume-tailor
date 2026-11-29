"use client";

import { useState } from "react";
import {
  coverLetterMarkdown,
  downloadCoverLetterPdf,
} from "@/lib/export/coverLetterPdf";
import { downloadMarkdown } from "@/lib/export/markdown";
import type { TailoredResume } from "@/lib/types/resume";

type Props = {
  tailored: TailoredResume | null;
  letter: string;
  onChange: (next: string) => void;
  onGenerate: () => void;
};

export function CoverLetterPanel({
  tailored,
  letter,
  onChange,
  onGenerate,
}: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  };

  if (!tailored) return null;

  const slug = (tailored.contact.name || "cover")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="rt-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            Cover letter
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Jake-style one-pager from the same JD + tailored resume. Edit, then export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-1.5 text-sm font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            onClick={onGenerate}
          >
            {letter ? "Regenerate" : "Generate letter"}
          </button>
          {letter ? (
            <>
              <button
                type="button"
                disabled={busy}
                className="rt-cta rounded-full px-3.5 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await downloadCoverLetterPdf(tailored, letter);
                    flash("Cover letter PDF downloaded");
                  } catch (err) {
                    flash(err instanceof Error ? err.message : "PDF failed");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Building…" : "PDF"}
              </button>
              <button
                type="button"
                className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm font-medium"
                onClick={() => {
                  downloadMarkdown(
                    `${slug}-cover-letter.md`,
                    coverLetterMarkdown(letter),
                  );
                  flash("Cover letter .md downloaded");
                }}
              >
                .md
              </button>
            </>
          ) : null}
        </div>
      </div>
      {letter ? (
        <textarea
          className="mt-3 min-h-56 w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] p-3 font-serif text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
          value={letter}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : null}
      {toast ? (
        <p className="mt-2 text-sm text-[var(--muted)]" role="status">
          {toast}
        </p>
      ) : null}
    </div>
  );
}
