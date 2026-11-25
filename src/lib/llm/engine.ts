import type { AtsResult, LlmPatch, TailoredResume } from "@/lib/types/resume";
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

const DEFAULT_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MlcEngine = any;

let enginePromise: Promise<MlcEngine> | null = null;
let activeModelId = DEFAULT_MODEL;

export function detectWebGpu(): { ok: boolean; reason?: string } {
  if (typeof navigator === "undefined") {
    return { ok: false, reason: "Not in browser" };
  }
  if (!("gpu" in navigator)) {
    return {
      ok: false,
      reason: "WebGPU unavailable — use Chrome/Edge 113+ for AI polish",
    };
  }
  return { ok: true };
}

export async function loadEngine(
  onProgress?: (p: LlmProgress) => void,
  modelId: string = DEFAULT_MODEL,
): Promise<MlcEngine> {
  const gpu = detectWebGpu();
  if (!gpu.ok) throw new Error(gpu.reason ?? "WebGPU required");

  if (enginePromise && activeModelId === modelId) return enginePromise;

  activeModelId = modelId;
  enginePromise = (async () => {
    const webllm = await import("@mlc-ai/web-llm");
    const engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (report) => {
        onProgress?.({
          progress: report.progress ?? 0,
          text: report.text ?? "Loading model…",
        });
      },
    });
    return engine;
  })();

  try {
    return await enginePromise;
  } catch (err) {
    enginePromise = null;
    throw err;
  }
}

function buildPrompt(resume: TailoredResume, ats: AtsResult): string {
  const experiencePayload = resume.experience.map((r, index) => ({
    index,
    title: r.title,
    company: r.company,
    dates: r.dates,
    bullets: r.bullets,
  }));

  return `You polish a resume for a job description. Soft honesty rules:
- Keep every employer, job title, and date EXACTLY as given.
- Do NOT invent employers, degrees, or employment dates.
- You MAY rephrase bullets and summary using JD vocabulary.
- You MAY reorder/add skill labels from the JD gaps list (candidate asserts knowledge).
- Return ONLY valid JSON matching this schema:
{"summary":"string","skills":["string"],"experience":[{"index":0,"bullets":["string"]}]}

JD keyword gaps: ${ats.gaps
    .slice(0, 15)
    .map((g) => g.term)
    .join(", ")}
Matched keywords: ${ats.matched
    .slice(0, 15)
    .map((g) => g.term)
    .join(", ")}

Current resume JSON:
${JSON.stringify(
  {
    summary: resume.summary,
    skills: resume.skills,
    experience: experiencePayload,
  },
  null,
  2,
)}`;
}

export async function polishWithLlm(
  resume: TailoredResume,
  ats: AtsResult,
  onProgress?: (p: LlmProgress) => void,
): Promise<LlmPatch> {
  const engine = await loadEngine(onProgress);

  const messages = [
    {
      role: "system" as const,
      content:
        "You are a resume editor. Output JSON only. Never invent employers, titles, or dates.",
    },
    { role: "user" as const, content: buildPrompt(resume, ats) },
  ];

  const reply = await engine.chat.completions.create({
    messages,
    temperature: 0.4,
    max_tokens: 2048,
  });

  const content = reply?.choices?.[0]?.message?.content ?? "";
  const patch = parseLlmJson(typeof content === "string" ? content : "");
  if (!patch) {
    throw new Error("Model returned unparseable JSON");
  }
  return patch;
}

export function getDefaultModelId() {
  return DEFAULT_MODEL;
}
