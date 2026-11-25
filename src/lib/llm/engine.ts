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
  return { ok: true };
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
  const experiencePayload = resume.experience.map((r, index) => ({
    index,
    title: r.title,
    company: r.company,
    location: r.location,
    dates: r.dates,
    bullets: r.bullets,
  }));

  const educationPayload = resume.education.map((e, index) => ({
    index,
    school: e.school,
    degree: e.degree,
    location: e.location,
    dates: e.dates,
  }));

  return `Fully redesign this resume so it is optimized for the JOB DESCRIPTION.
The candidate asserts they know the required skills. You MAY change:
- professional title / headline
- job role titles (rename toward the JD role)
- skills (add/remove/reorder JD skills)
- dates (if JD asks for N years experience: career must start N+1 years ago; each job ≥2 years; no overlapping jobs; drop older jobs if needed)
- bullet wording (rewrite every bullet for the JD)
Keep company NAMES mostly recognizable (same employers). You MAY drop older jobs to fit the timeline.
Do NOT invent brand-new employers or degrees from nothing — reshape what exists.
Write strong ATS-friendly bullets with JD keywords.
Return ONLY valid JSON (no markdown) with this schema:
{
  "contact": {"title":"string"},
  "summary":"string",
  "skillGroups":[{"category":"Languages","items":["Python"]}],
  "experience":[{"index":0,"title":"string","company":"string","location":"string","dates":"string","bullets":["string"]}],
  "education":[{"index":0,"school":"string","degree":"string","location":"string","dates":"string"}]
}

JD keywords (matched): ${ats.matched
    .slice(0, 20)
    .map((g) => g.term)
    .join(", ")}
JD keywords (gaps): ${ats.gaps
    .slice(0, 20)
    .map((g) => g.term)
    .join(", ")}

JOB DESCRIPTION:
"""
${jdText.slice(0, 3500)}
"""

CURRENT RESUME JSON:
${JSON.stringify(
  {
    name: resume.contact.name,
    title: resume.contact.title,
    summary: resume.summary,
    skillGroups: resume.skillGroups,
    experience: experiencePayload,
    education: educationPayload,
  },
  null,
  2,
).slice(0, 6000)}`;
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
        "You are an expert resume redesign engine. Output JSON only. Fully rewrite the resume for the target job: change titles, skills, dates, and bullets as needed. Keep employer count and roughly the same companies.",
    },
    { role: "user" as const, content: buildPrompt(resume, ats, jdText) },
  ];

  onProgress?.({ progress: 0.95, text: "Generating redesigned resume…" });

  const reply = await engine.chat.completions.create({
    messages,
    temperature: 0.55,
    max_tokens: 3072,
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

export function getDefaultModelId() {
  return DEFAULT_MODEL;
}
