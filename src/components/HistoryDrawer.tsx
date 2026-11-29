"use client";

import type { HistoryEntry } from "@/lib/types/resume";

type Props = {
  open: boolean;
  onClose: () => void;
  entries: HistoryEntry[];
  onRestore: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
};

export function HistoryDrawer({
  open,
  onClose,
  entries,
  onRestore,
  onDelete,
  onClear,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 no-print">
      <button
        type="button"
        className="h-full flex-1 cursor-default"
        aria-label="Close history"
        onClick={onClose}
      />
      <aside className="flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface-solid)] shadow-[var(--shadow-lift)] backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight">
            Local history
          </h2>
          <div className="flex gap-2">
            {entries.length > 0 && (
              <button
                type="button"
                className="text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
                onClick={onClear}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="rounded-full border border-[var(--border)] px-3 py-1 text-sm font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              Saved tailored resumes stay on this device only.
            </p>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{entry.label}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {new Date(entry.createdAt).toLocaleString()} ·{" "}
                        {entry.score}% ATS
                        {entry.usedLlm ? " · AI polish" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-rose-600 dark:text-rose-400"
                      onClick={() => onDelete(entry.id)}
                    >
                      Delete
                    </button>
                  </div>
                  <button
                    type="button"
                    className="mt-3 w-full rounded-lg bg-[var(--surface-2)] px-3 py-2 text-sm font-medium hover:opacity-90"
                    onClick={() => onRestore(entry)}
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
