"use client";

import type { LlmStatus } from "@/lib/llm/engine";

type Props = {
  status: LlmStatus;
  onLoad: () => void;
};

export function ModelStatus({ status, onLoad }: Props) {
  const unsupported = status.state === "unsupported";
  const loading = status.state === "loading";
  const ready = status.state === "ready";

  return (
    <div className="rt-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">On-device AI model</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Full redesign runs in your browser (WebLLM). No API keys.
          </p>
        </div>
        {!unsupported && !ready && (
          <button
            type="button"
            onClick={onLoad}
            disabled={loading}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-1.5 text-sm font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load model now"}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        {status.state === "unsupported" &&
          `${status.reason} Falling back to rules redesign (still changes titles/skills/dates).`}
        {status.state === "idle" &&
          "Click Analyze & redesign — the model downloads once (~1.5–2GB) then caches locally."}
        {status.state === "loading" &&
          `${Math.round(status.progress * 100)}% — ${status.text}`}
        {status.state === "ready" && `Ready: ${status.modelId}`}
        {status.state === "error" && status.message}
      </p>
    </div>
  );
}
