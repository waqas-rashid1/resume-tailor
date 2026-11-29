"use client";

import { useEffect, useState } from "react";
import {
  deleteMaster,
  listMasters,
  makeMasterId,
  saveMaster,
} from "@/lib/storage/masters";
import type { MasterResume } from "@/lib/types/resume";

type Props = {
  resumeText: string;
  onLoad: (text: string) => void;
};

export function MasterLibrary({ resumeText, onLoad }: Props) {
  const [masters, setMasters] = useState<MasterResume[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const refresh = async () => {
    try {
      setMasters(await listMasters());
    } catch {
      setMasters([]);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSave = async () => {
    setError(null);
    if (resumeText.trim().length < 40) {
      setError("Paste a fuller resume before saving a master.");
      return;
    }
    try {
      await saveMaster({
        id: makeMasterId(),
        name: name.trim() || `Master ${masters.length + 1}`,
        resumeText,
      });
      setName("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="rt-panel rounded-2xl p-4">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            Master resume library
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Save up to 3 base resumes and load one per JD.
          </p>
        </div>
        <span className="text-sm text-[var(--muted)]">{open ? "Hide" : "Show"}</span>
      </button>

      {open ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Label (e.g. Python / Frontend / Ops)"
              className="min-w-[12rem] flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={handleSave}
              className="rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-1.5 text-sm font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Save current as master
            </button>
          </div>
          {error ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          ) : null}
          {masters.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No masters saved yet.</p>
          ) : (
            <ul className="space-y-2">
              {masters.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold">{m.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {new Date(m.updatedAt).toLocaleString()} · {m.resumeText.length} chars
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white"
                      onClick={() => onLoad(m.resumeText)}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="rounded-full border border-[var(--border)] px-3 py-1 text-xs"
                      onClick={async () => {
                        await deleteMaster(m.id);
                        await refresh();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
