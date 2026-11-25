"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BeforeAfter } from "@/components/BeforeAfter";
import { ExportBar } from "@/components/ExportBar";
import { GapList } from "@/components/GapList";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { ModelStatus } from "@/components/ModelStatus";
import { PastePanel } from "@/components/PastePanel";
import { ScoreCard } from "@/components/ScoreCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { extractKeywords } from "@/lib/ats/keywords";
import { scoreResume } from "@/lib/ats/score";
import { resumeToJakeLatex } from "@/lib/export/latex";
import { resumeToMarkdown } from "@/lib/export/markdown";
import {
  detectWebGpu,
  getDefaultModelId,
  loadEngine,
  redesignWithLlm,
  type LlmStatus,
} from "@/lib/llm/engine";
import { parseResume } from "@/lib/parse/resume";
import { applyLlmPatch } from "@/lib/rewrite/merge";
import { reshapeExperienceTimeline, tailorWithRules } from "@/lib/rewrite/rules";
import {
  clearHistory,
  deleteHistory,
  listHistory,
  makeHistoryId,
  saveHistory,
} from "@/lib/storage/history";
import type {
  AtsResult,
  HistoryEntry,
  ParsedResume,
  TailoredResume,
} from "@/lib/types/resume";

export default function HomePage() {
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [original, setOriginal] = useState<ParsedResume | null>(null);
  const [tailored, setTailored] = useState<TailoredResume | null>(null);
  const [ats, setAts] = useState<AtsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedLlm, setUsedLlm] = useState(false);
  const [llmStatus, setLlmStatus] = useState<LlmStatus>(() => {
    if (typeof window === "undefined") return { state: "idle" };
    const gpu = detectWebGpu();
    if (!gpu.ok) {
      return { state: "unsupported", reason: gpu.reason ?? "No WebGPU" };
    }
    return { state: "idle" };
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    void listHistory()
      .then((entries) => {
        if (!cancelled) setHistory(entries);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const canRun = useMemo(
    () => resumeText.trim().length > 20 && jdText.trim().length > 20,
    [resumeText, jdText],
  );

  const refreshHistory = useCallback(async () => {
    setHistory(await listHistory());
  }, []);

  const handleLoadModel = async (): Promise<boolean> => {
    try {
      setLlmStatus({ state: "loading", progress: 0, text: "Starting…" });
      await loadEngine((p) =>
        setLlmStatus({
          state: "loading",
          progress: p.progress,
          text: p.text,
        }),
      );
      setLlmStatus({ state: "ready", modelId: getDefaultModelId() });
      return true;
    } catch (err) {
      setLlmStatus({
        state: "error",
        message: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  };

  const handleAnalyzeAndTailor = async () => {
    if (!canRun) return;
    setBusy(true);
    setError(null);
    setUsedLlm(false);
    try {
      const parsed = parseResume(resumeText);
      const keywords = extractKeywords(jdText);
      let scored = scoreResume(parsed, jdText, keywords);
      let next: TailoredResume;
      let ranModel = false;

      const gpuOk = detectWebGpu().ok;
      if (gpuOk) {
        try {
          const loaded =
            llmStatus.state === "ready" ? true : await handleLoadModel();
          if (!loaded) throw new Error("Model failed to load");
          const patch = await redesignWithLlm(parsed, scored, jdText, (p) =>
            setLlmStatus({
              state: "loading",
              progress: Math.max(0.05, p.progress),
              text: p.text,
            }),
          );
          // Shell from rules, then overwrite with full model redesign
          next = tailorWithRules(parsed, scored, jdText);
          next = applyLlmPatch(next, patch);
          // Enforce JD years → timeline (N+1 span, ≥2y/role, no overlap) even after model
          reshapeExperienceTimeline(next, jdText);
          next.notes = [
            "On-device model fully redesigned resume for the JD (titles, skills, dates may change).",
            ...next.notes.filter(
              (n) =>
                n.includes("underrepresented") ||
                n.includes("Added JD-aligned") ||
                n.includes("Rewrote timeline"),
            ),
          ];
          setLlmStatus({ state: "ready", modelId: getDefaultModelId() });
          ranModel = true;
        } catch (err) {
          next = tailorWithRules(parsed, scored, jdText);
          next.notes.unshift(
            `Model redesign failed (${err instanceof Error ? err.message : String(err)}); used aggressive rules fallback.`,
          );
          setLlmStatus({
            state: "error",
            message: err instanceof Error ? err.message : String(err),
          });
        }
      } else {
        next = tailorWithRules(parsed, scored, jdText);
        next.notes.unshift(
          "WebGPU unavailable — used aggressive rules redesign (titles/skills/dates change without a neural model).",
        );
      }

      scored = scoreResume(next, jdText, keywords);
      setOriginal(parsed);
      setAts(scored);
      setTailored(next);
      setUsedLlm(ranModel);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (markdown: string) => {
    if (!tailored || !ats) return;
    const entry: HistoryEntry = {
      id: makeHistoryId(),
      createdAt: Date.now(),
      label: tailored.contact.name || "Untitled resume",
      resumeText,
      jdText,
      tailoredMarkdown: markdown,
      score: ats.score,
      usedLlm,
    };
    await saveHistory(entry);
    await refreshHistory();
  };

  return (
    <div className="relative flex flex-1 flex-col">
      <header className="no-print border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight">
              Resume Tailor
            </p>
            <p className="text-xs text-[var(--muted)]">
              On-device model redesign · no AI APIs
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
              onClick={() => setHistoryOpen(true)}
            >
              History
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/70 p-4 sm:p-5">
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Paste resume + JD, then run a <strong>full redesign</strong> with an
            on-device WebLLM model (Chrome/Edge + WebGPU). It can change role
            titles, skills, dates, and bullets for the job. Output uses{" "}
            <a
              className="underline decoration-[var(--accent)] underline-offset-2"
              href="https://github.com/jakegut/resume"
              target="_blank"
              rel="noreferrer"
            >
              Jake’s Resume
            </a>{" "}
            layout. You assert the skills/timeline you keep.
          </p>
        </section>

        <PastePanel
          resumeText={resumeText}
          jdText={jdText}
          onResumeChange={setResumeText}
          onJdChange={setJdText}
        />

        <ModelStatus status={llmStatus} onLoad={handleLoadModel} />

        <div className="no-print flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canRun || busy}
            onClick={handleAnalyzeAndTailor}
            className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Redesigning…" : "Analyze & redesign"}
          </button>
          {error && (
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <ScoreCard ats={ats} />
          <GapList ats={ats} />
        </div>

        {tailored?.notes?.length ? (
          <ul className="list-disc space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-sm text-[var(--muted)]">
            {tailored.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}

        <ExportBar tailored={tailored} onSaved={handleSave} />
        <BeforeAfter original={original} tailored={tailored} />

        {tailored && (
          <div className="no-print grid gap-3">
            <details
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              open
            >
              <summary className="cursor-pointer text-sm font-medium">
                Jake’s Resume LaTeX (.tex)
              </summary>
              <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--muted)]">
                {resumeToJakeLatex(tailored)}
              </pre>
            </details>
            <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Markdown preview
              </summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[var(--muted)]">
                {resumeToMarkdown(tailored)}
              </pre>
            </details>
          </div>
        )}
      </main>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        entries={history}
        onRestore={(entry) => {
          setResumeText(entry.resumeText);
          setJdText(entry.jdText);
          setHistoryOpen(false);
        }}
        onDelete={async (id) => {
          await deleteHistory(id);
          await refreshHistory();
        }}
        onClear={async () => {
          await clearHistory();
          await refreshHistory();
        }}
      />
    </div>
  );
}
