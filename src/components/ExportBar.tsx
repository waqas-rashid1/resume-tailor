"use client";

import { useState } from "react";
import { downloadLatex, resumeToJakeLatex } from "@/lib/export/latex";
import {
  copyText,
  downloadMarkdown,
  resumeToMarkdown,
} from "@/lib/export/markdown";
import { downloadResumePdf } from "@/lib/export/printResume";
import type { TailoredResume } from "@/lib/types/resume";

type Props = {
  tailored: TailoredResume | null;
  onSaved?: (markdown: string) => void;
};

export function ExportBar({ tailored, onSaved }: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  if (!tailored) return null;

  const tex = resumeToJakeLatex(tailored);
  const md = resumeToMarkdown(tailored);
  const slug = (tailored.contact.name || "resume")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const secondaryBtn =
    "rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)]";

  return (
    <div className="no-print sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)]/90 px-3 py-2.5 shadow-[var(--shadow-lift)] backdrop-blur-xl">
      <button
        type="button"
        disabled={pdfBusy}
        className="rt-cta rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        onClick={async () => {
          setPdfBusy(true);
          try {
            await downloadResumePdf(tailored);
            flash("PDF downloaded (no browser date/URL headers)");
          } catch (err) {
            flash(err instanceof Error ? err.message : "PDF export failed");
          } finally {
            setPdfBusy(false);
          }
        }}
      >
        {pdfBusy ? "Building PDF…" : "Download PDF"}
      </button>
      <button
        type="button"
        className={secondaryBtn}
        onClick={async () => {
          const ok = await copyText(tex);
          flash(ok ? "Jake’s Resume .tex copied" : "Copy failed");
        }}
      >
        Copy LaTeX (.tex)
      </button>
      <button
        type="button"
        className={secondaryBtn}
        onClick={() => {
          downloadLatex(`${slug}-jake-resume.tex`, tex);
          flash("Downloaded .tex — open in Overleaf");
        }}
      >
        Download .tex
      </button>
      <button
        type="button"
        className={secondaryBtn}
        onClick={() => {
          downloadMarkdown(`${slug}-tailored.md`, md);
          flash("Markdown downloaded");
        }}
      >
        Download .md
      </button>
      <button
        type="button"
        className={secondaryBtn}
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
