"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BeforeAfter } from "@/components/BeforeAfter";
import { CoverLetterPanel } from "@/components/CoverLetterPanel";
import { ExportBar } from "@/components/ExportBar";
import { GapList } from "@/components/GapList";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { HonestyFlags } from "@/components/HonestyFlags";
import { IntensitySlider } from "@/components/IntensitySlider";
import { MasterLibrary } from "@/components/MasterLibrary";
import { ModelStatus } from "@/components/ModelStatus";
import { PastePanel } from "@/components/PastePanel";
import { PwaRegister } from "@/components/PwaRegister";
import { SampleDemos } from "@/components/SampleDemos";
import { ScoreCard } from "@/components/ScoreCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { findHonestyFlags, stripHonestyTerm } from "@/lib/ats/honesty";
import { extractKeywords } from "@/lib/ats/keywords";
import { scoreResume } from "@/lib/ats/score";
import { resumeToJakeLatex } from "@/lib/export/latex";
import { resumeToMarkdown } from "@/lib/export/markdown";
import {
  getActiveModelId,
  loadEngine,
  probeWebGpu,
  redesignWithLlm,
  type LlmStatus,
} from "@/lib/llm/engine";
import { parseResume } from "@/lib/parse/resume";
import { generateCoverLetter } from "@/lib/rewrite/coverLetter";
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
  RedesignIntensity,
  TailoredResume,
} from "@/lib/types/resume";

export default function HomePage() {
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [original, setOriginal] = useState<ParsedResume | null>(null);
  const [tailored, setTailored] = useState<TailoredResume | null>(null);
  const [ats, setAts] = useState<AtsResult | null>(null);
  const [beforeAts, setBeforeAts] = useState<AtsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedLlm, setUsedLlm] = useState(false);
  const [useModel, setUseModel] = useState(false);
  const [llmStatus, setLlmStatus] = useState<LlmStatus>({ state: "idle" });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [intensity, setIntensity] = useState<RedesignIntensity>("full");
  const [coverLetter, setCoverLetter] = useState("");

  useEffect(() => {
    let cancelled = false;
    void listHistory()
      .then((entries) => {
        if (!cancelled) setHistory(entries);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    void probeWebGpu().then((gpu) => {
      if (cancelled) return;
      if (!gpu.ok) {
        setLlmStatus({ state: "unsupported", reason: gpu.reason ?? "No WebGPU" });
      }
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

  const applyHonesty = useCallback(
    (parsed: ParsedResume, next: TailoredResume) => {
      const flags = findHonestyFlags(parsed, next);
      next.honestyFlags = flags;
      if (flags.length) {
        next.notes.push(
          `${flags.length} honesty flag${flags.length === 1 ? "" : "s"} — stack not on your original resume (strip before apply if needed).`,
        );
      }
      return next;
    },
    [],
  );

  const handleLoadModel = async (): Promise<boolean> => {
    try {
      const gpu = await probeWebGpu();
      if (!gpu.ok) {
        setLlmStatus({
          state: "unsupported",
          reason: gpu.reason ?? "No WebGPU adapter",
        });
        return false;
      }
      setLlmStatus({ state: "loading", progress: 0, text: "Starting… (~1–2 GB download)" });
      await loadEngine((p) =>
        setLlmStatus({
          state: "loading",
          progress: p.progress,
          text: p.text,
        }),
      );
      setLlmStatus({ state: "ready", modelId: getActiveModelId() });
      setUseModel(true);
      return true;
    } catch (err) {
      setLlmStatus({
        state: "error",
        message: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  };

  const handleAnalyzeAndTailor = useCallback(async () => {
    if (!(resumeText.trim().length > 20 && jdText.trim().length > 20)) return;
    setBusy(true);
    setError(null);
    setUsedLlm(false);
    setCoverLetter("");
    try {
      const parsed = parseResume(resumeText);
      const keywords = extractKeywords(jdText);
      const before = scoreResume(parsed, jdText, keywords);
      setBeforeAts(before);

      let next = tailorWithRules(parsed, before, jdText, intensity);
      let ranModel = false;

      const modelReady =
        intensity === "full" && (llmStatus.state === "ready" || useModel);
      if (modelReady) {
        try {
          if (llmStatus.state !== "ready") {
            const loaded = await handleLoadModel();
            if (!loaded)
              throw new Error(
                llmStatus.state === "error" ? "see status" : "Model failed to load",
              );
          }
          const patch = await redesignWithLlm(next, before, jdText, (p) =>
            setLlmStatus({
              state: "loading",
              progress: Math.max(0.05, p.progress),
              text: p.text,
            }),
          );
          next = applyLlmPatch(next, patch);
          reshapeExperienceTimeline(next, jdText);
          next.notes = [
            "On-device model polished titles/bullets/skills (companies & education locked).",
            ...next.notes.filter((n) => n.includes("Rewrote timeline")),
          ];
          setLlmStatus({ state: "ready", modelId: getActiveModelId() });
          ranModel = true;
        } catch (err) {
          next.notes.unshift(
            `Model polish skipped (${err instanceof Error ? err.message : String(err)}); showing rules redesign.`,
          );
          setLlmStatus({
            state: "error",
            message: err instanceof Error ? err.message : String(err),
          });
        }
      } else if (intensity === "full") {
        next.notes.unshift(
          "Rules redesign (load the on-device model first if you want neural polish — large download).",
        );
      }

      next = applyHonesty(parsed, next);
      const scored = scoreResume(next, jdText, keywords);
      setOriginal(parsed);
      setAts(scored);
      setTailored(next);
      setUsedLlm(ranModel);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [
    applyHonesty,
    intensity,
    jdText,
    llmStatus.state,
    resumeText,
    useModel,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== "Enter") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON") return;
      e.preventDefault();
      if (!busy && resumeText.trim().length > 20 && jdText.trim().length > 20) {
        void handleAnalyzeAndTailor();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, handleAnalyzeAndTailor, jdText, resumeText]);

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

  const handleTailoredEdit = (next: TailoredResume) => {
    if (!original) {
      setTailored(next);
      return;
    }
    const withFlags = {
      ...next,
      honestyFlags: findHonestyFlags(original, next),
    };
    setTailored(withFlags);
    setAts(scoreResume(withFlags, jdText));
  };

  const stripFlag = (term: string) => {
    if (!tailored || !original) return;
    const next = stripHonestyTerm(tailored, term);
    next.honestyFlags = findHonestyFlags(original, next);
    setTailored(next);
    setAts(scoreResume(next, jdText));
  };

  const stripAllFlags = () => {
    if (!tailored || !original) return;
    let next = tailored;
    for (const f of [...(tailored.honestyFlags ?? [])]) {
      next = stripHonestyTerm(next, f.term);
    }
    next.honestyFlags = findHonestyFlags(original, next);
    setTailored(next);
    setAts(scoreResume(next, jdText));
  };

  return (
    <div className="relative flex flex-1 flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/75 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="rt-rise min-w-0">
            <p className="rt-brand text-[1.65rem] sm:text-3xl">Resume Tailor</p>
            <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
              Match the JD. Keep your truth. Export Jake-clean.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PwaRegister />
            <button
              type="button"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              onClick={() => setHistoryOpen(true)}
            >
              History
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        <section className="rt-panel rt-rise rt-rise-delay rounded-3xl p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap gap-2">
            <span className="rt-chip">Rules engine</span>
            <span className="rt-chip">Honesty flags</span>
            <span className="rt-chip">Cover letter</span>
            <span className="rt-chip">No API keys</span>
          </div>
          <h1 className="max-w-2xl font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight sm:text-3xl">
            Paste a resume and a job description — get a JD-shaped rewrite.
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--muted)] sm:text-[0.95rem]">
            Choose intensity, redesign, edit the preview inline, strip honesty flags,
            then export resume + cover letter. Companies and education stay locked.
          </p>
        </section>

        <MasterLibrary resumeText={resumeText} onLoad={setResumeText} />

        <SampleDemos
          onLoad={({ resume, jd }) => {
            setResumeText(resume);
            setJdText(jd);
            setError(null);
          }}
        />

        <PastePanel
          resumeText={resumeText}
          jdText={jdText}
          onResumeChange={setResumeText}
          onJdChange={setJdText}
        />

        <IntensitySlider value={intensity} onChange={setIntensity} />

        <ModelStatus status={llmStatus} onLoad={handleLoadModel} />

        <div className="no-print flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canRun || busy}
            onClick={() => void handleAnalyzeAndTailor()}
            className="rt-cta min-h-11 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Redesigning…" : "Analyze & redesign"}
          </button>
          <span className="text-xs text-[var(--muted)]">⌘/Ctrl+Enter</span>
          {error && (
            <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <ScoreCard ats={ats} beforeAts={beforeAts} />
          <GapList ats={ats} />
        </div>

        <HonestyFlags
          flags={tailored?.honestyFlags ?? []}
          onStrip={stripFlag}
          onStripAll={stripAllFlags}
        />

        {tailored?.notes?.length ? (
          <ul className="rt-panel list-disc space-y-1 rounded-2xl px-5 py-4 text-sm text-[var(--muted)]">
            {tailored.notes.map((n, i) => (
              <li key={`${i}-${n.slice(0, 24)}`}>{n}</li>
            ))}
          </ul>
        ) : null}

        <ExportBar tailored={tailored} onSaved={handleSave} />
        <BeforeAfter
          original={original}
          tailored={tailored}
          onTailoredChange={handleTailoredEdit}
        />

        <CoverLetterPanel
          tailored={tailored}
          letter={coverLetter}
          onChange={setCoverLetter}
          onGenerate={() => {
            if (!tailored) return;
            setCoverLetter(generateCoverLetter(tailored, jdText));
          }}
        />

        {tailored && (
          <div className="no-print grid gap-3">
            <details className="rt-panel rounded-2xl p-4" open>
              <summary className="cursor-pointer text-sm font-medium">
                Jake’s Resume LaTeX (.tex)
              </summary>
              <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--muted)]">
                {resumeToJakeLatex(tailored)}
              </pre>
            </details>
            <details className="rt-panel rounded-2xl p-4">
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
