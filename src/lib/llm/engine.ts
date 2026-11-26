import type { AtsResult, LlmPatch, ParsedResume } from "@/lib/types/resume";
import { parseLlmJson } from "@/lib/rewrite/merge";

export type LlmProgress = {
  progress: number;
  text: string;
};

export type LlmStatus =
  | { state: "unsupported"; reason: string }
  | { state: "idle" }
  | { state: "loading"; progress: number; text: string }
  | { state: "ready"; modelId: string }
  | { state: "error"; message: string };

/** Prefer a smaller model first (more devices succeed); fall back upward if needed */
const MODEL_CANDIDATES = [
  "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  "Qwen2.5-3B-Instruct-q4f16_1-MLC",
] as const;

const DEFAULT_MODEL = MODEL_CANDIDATES[0];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MlcEngine = any;

let enginePromise: Promise<MlcEngine> | null = null;
let activeModelId: string = DEFAULT_MODEL;

export function detectWebGpu(): { ok: boolean; reason?: string } {
  if (typeof navigator === "undefined") {
    return { ok: false, reason: "Not in browser" };
  }
  if (!("gpu" in navigator)) {
    return {
      ok: false,
      reason:
        "WebGPU required for on-device AI redesign — use Chrome/Edge 113+ (or enable WebGPU).",
    };
  }
  // Sync check only — call probeWebGpu() before loading a model
  return { ok: true };
}

/** Async probe: navigator.gpu existing ≠ a usable adapter. */
export async function probeWebGpu(): Promise<{ ok: boolean; reason?: string }> {
  const basic = detectWebGpu();
  if (!basic.ok) return basic;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gpu = (navigator as any).gpu;
    if (!gpu?.requestAdapter) {
      return { ok: false, reason: "WebGPU adapter API unavailable in this browser." };
    }
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return {
        ok: false,
        reason:
          "No WebGPU adapter (GPU blocked, remote session, or unsupported drivers). Rules redesign still works.",
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "WebGPU probe failed",
    };
  }
}

async function createEngine(
  modelId: string,
  onProgress?: (p: LlmProgress) => void,
): Promise<MlcEngine> {
  const webllm = await import("@mlc-ai/web-llm");
  return webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (report) => {
      onProgress?.({
        progress: report.progress ?? 0,
        text: report.text ?? `Loading ${modelId}…`,
      });
    },
  });
}

export async function loadEngine(
  onProgress?: (p: LlmProgress) => void,
  modelId?: string,
): Promise<MlcEngine> {
  const gpu = detectWebGpu();
  if (!gpu.ok) throw new Error(gpu.reason ?? "WebGPU required");

  const requested = modelId ?? activeModelId;
  if (enginePromise && activeModelId === requested) return enginePromise;

  enginePromise = (async () => {
    const order = modelId
      ? [modelId, ...MODEL_CANDIDATES.filter((m) => m !== modelId)]
      : [...MODEL_CANDIDATES];

    let lastErr: unknown;
    for (const id of order) {
      try {
        onProgress?.({ progress: 0.02, text: `Trying model ${id}…` });
        const engine = await createEngine(id, onProgress);
        activeModelId = id;
        return engine;
      } catch (err) {
        lastErr = err;
        onProgress?.({
          progress: 0.05,
          text: `Failed ${id}; trying next…`,
        });
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error("All on-device models failed to load");
  })();

  try {
    return await enginePromise;
  } catch (err) {
    enginePromise = null;
    throw err;
  }
}

function buildPrompt(
  resume: ParsedResume,
  ats: AtsResult,
  jdText: string,
): string {
  // Compact payload — companies/education are read-only identity anchors
  const experiencePayload = resume.experience.map((r, index) => ({
    index,
    title: r.title,
    company: r.company,
    location: r.location,
    dates: r.dates,
  }));

  const educationPayload = resume.education.map((e, index) => ({
    index,
    school: e.school,
    degree: e.degree,
    dates: e.dates,
  }));

  const skillHint = ats.keywords
    .filter((k) => k.category === "skill" || k.category === "tool")
    .slice(0, 24)
    .map((g) => g.term)
    .join(", ");

  return `Rewrite this resume for the JOB DESCRIPTION. Output JSON only.
READ-ONLY (do not change): company names, school names, degrees.
CHANGE: contact.title, summary, experience[].title, experience[].dates, experience[].bullets, skillGroups.
Rules:
- Use ONLY tools/skills found in the JD (listed below). Do not invent platforms.
- Bullets: past tense, from JD duties; 3-4 per role; keep Technologies Used only if present in input.
- If JD asks for N years: career starts N+1 years ago; each job ≥2 years; no overlaps; drop older jobs.
JD skills/tools: ${skillHint}

JOB DESCRIPTION:
"""
${jdText.slice(0, 2800)}
"""

RESUME (identity locked):
${JSON.stringify(
  {
    name: resume.contact.name,
    title: resume.contact.title,
    skillGroups: resume.skillGroups.map((g) => ({
      category: g.category,
      items: g.items.slice(0, 8),
    })),
    experience: experiencePayload,
    education: educationPayload,
  },
  null,
  0,
).slice(0, 3500)}

Schema:
{"contact":{"title":"string"},"summary":"string","skillGroups":[{"category":"string","items":["string"]}],"experience":[{"index":0,"title":"string","dates":"string","bullets":["string"]}]}`;
}

/** Full on-device redesign for the job description. */
export async function redesignWithLlm(
  resume: ParsedResume,
  ats: AtsResult,
  jdText: string,
  onProgress?: (p: LlmProgress) => void,
): Promise<LlmPatch> {
  const engine = await loadEngine(onProgress);

  const messages = [
    {
      role: "system" as const,
      content:
        "You are a resume redesign engine. Output one JSON object only. Never change company names, schools, or degrees. Never invent tools not listed in the JD.",
    },
    { role: "user" as const, content: buildPrompt(resume, ats, jdText) },
  ];

  onProgress?.({ progress: 0.95, text: "Generating redesigned resume…" });

  const reply = await engine.chat.completions.create({
    messages,
    temperature: 0.2,
    max_tokens: 2048,
  });

  const content = reply?.choices?.[0]?.message?.content ?? "";
  const patch = parseLlmJson(typeof content === "string" ? content : "");
  if (!patch) {
    throw new Error("Model returned unparseable JSON — try again");
  }
  return patch;
}

/** @deprecated use redesignWithLlm */
export async function polishWithLlm(
  resume: ParsedResume,
  ats: AtsResult,
  onProgress?: (p: LlmProgress) => void,
  jdText = "",
): Promise<LlmPatch> {
  return redesignWithLlm(resume, ats, jdText, onProgress);
}

export function getActiveModelId() {
  return activeModelId;
}

export function getDefaultModelId() {
  return activeModelId || DEFAULT_MODEL;
}
