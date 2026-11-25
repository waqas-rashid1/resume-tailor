"use client";

import { useState } from "react";
import {
  copyText,
  downloadMarkdown,
  resumeToMarkdown,
} from "@/lib/export/markdown";
import type { TailoredResume } from "@/lib/types/resume";

type Props = {
  tailored: TailoredResume | null;
  onSaved?: (markdown: string) => void;
};

export function ExportBar({ tailored, onSaved }: Props) {
  const [toast, setToast] = useState<string | null>(null);

  if (!tailored) return null;

  const md = resumeToMarkdown(tailored);
  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2000);
  };

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
        onClick={async () => {
          const ok = await copyText(md);
          flash(ok ? "Markdown copied" : "Copy failed");
        }}
      >
        Copy Markdown
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={() => {
          const slug = (tailored.contact.name || "resume")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-");
          downloadMarkdown(`${slug}-tailored.md`, md);
          flash("Download started");
        }}
      >
        Download .md
      </button>
      <button
        type="button"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-2)]"
        onClick={() => window.print()}
      >
        Print / PDF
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
