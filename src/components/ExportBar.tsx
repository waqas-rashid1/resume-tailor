"use client";

import { useState } from "react";
import { downloadLatex, resumeToJakeLatex } from "@/lib/export/latex";
import {
  copyText,
  downloadMarkdown,
  resumeToMarkdown,
} from "@/lib/export/markdown";
import { printCleanResume } from "@/lib/export/printResume";
import type { TailoredResume } from "@/lib/types/resume";

type Props = {
  tailored: TailoredResume | null;
  onSaved?: (markdown: string) => void;
};

export function ExportBar({ tailored, onSaved }: Props) {
  const [toast, setToast] = useState<string | null>(null);

  if (!tailored) return null;

  const tex = resumeToJakeLatex(tailored);
  const md = resumeToMarkdown(tailored);
  const slug = (tailored.contact.name || "resume")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
        onClick={() => {
          try {
            printCleanResume(tailored);
            flash("Print dialog opened — save as PDF (disable headers/footers)");
          } catch (err) {
            flash(err instanceof Error ? err.message : "Print failed");
          }
        }}
      >
        Print / Save PDF
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={async () => {
          const ok = await copyText(tex);
          flash(ok ? "Jake’s Resume .tex copied" : "Copy failed");
        }}
      >
        Copy LaTeX (.tex)
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={() => {
          downloadLatex(`${slug}-jake-resume.tex`, tex);
          flash("Downloaded .tex — open in Overleaf");
        }}
      >
        Download .tex
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={() => {
          downloadMarkdown(`${slug}-tailored.md`, md);
          flash("Markdown downloaded");
        }}
      >
        Download .md
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={() => {
          onSaved?.(md);
          flash("Saved to history");
        }}
      >
        Save to history
      </button>
      {toast && (
        <span className="text-sm text-[var(--muted)]" role="status">
          {toast}
        </span>
      )}
    </div>
  );
}
