"use client";

import type { LlmStatus } from "@/lib/llm/engine";

type Props = {
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  status: LlmStatus;
  onLoad: () => void;
};

export function ModelStatus({
  enabled,
  onEnabledChange,
  status,
  onLoad,
}: Props) {
  const unsupported = status.state === "unsupported";
  const loading = status.state === "loading";
  const ready = status.state === "ready";

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={enabled}
            disabled={unsupported}
            onChange={(e) => onEnabledChange(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Use on-device AI polish
        </label>
        {!unsupported && !ready && (
          <button
            type="button"
            onClick={onLoad}
            disabled={loading}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm transition hover:bg-[var(--surface-2)] disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load model"}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        {status.state === "unsupported" && status.reason}
        {status.state === "idle" &&
          "Optional. Rules-based tailor always works. Model downloads once (~1–2GB) and stays cached."}
        {status.state === "loading" &&
          `${Math.round(status.progress * 100)}% — ${status.text}`}
        {status.state === "ready" && `Ready: ${status.modelId}`}
        {status.state === "error" && status.message}
      </p>
    </div>
  );
}
