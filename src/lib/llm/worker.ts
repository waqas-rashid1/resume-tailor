/**
 * Dedicated Web Worker entry for on-device polish.
 * WebLLM's CreateMLCEngine already offloads GPU work; this worker keeps
 * chat completion off the UI thread when the host page uses it via engine bridge.
 *
 * Message protocol:
 *   { type: "load", modelId?: string }
 *   { type: "polish", resume, ats }
 * Responses:
 *   { type: "progress", progress, text }
 *   { type: "ready", modelId }
 *   { type: "result", patch }
 *   { type: "error", message }
 */

import type { AtsResult, TailoredResume } from "@/lib/types/resume";
import { loadEngine, polishWithLlm, getDefaultModelId } from "@/lib/llm/engine";

export type WorkerInbound =
  | { type: "load"; modelId?: string }
  | { type: "polish"; resume: TailoredResume; ats: AtsResult };

export type WorkerOutbound =
  | { type: "progress"; progress: number; text: string }
  | { type: "ready"; modelId: string }
  | { type: "result"; patch: unknown }
  | { type: "error"; message: string };

const ctx: Worker = self as unknown as Worker;

ctx.onmessage = async (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;
  try {
    if (msg.type === "load") {
      const modelId = msg.modelId ?? getDefaultModelId();
      await loadEngine(
        (p) =>
          ctx.postMessage({
            type: "progress",
            progress: p.progress,
            text: p.text,
          } satisfies WorkerOutbound),
        modelId,
      );
      ctx.postMessage({ type: "ready", modelId } satisfies WorkerOutbound);
      return;
    }

    if (msg.type === "polish") {
      const patch = await polishWithLlm(msg.resume, msg.ats, (p) =>
        ctx.postMessage({
          type: "progress",
          progress: p.progress,
          text: p.text,
        } satisfies WorkerOutbound),
      );
      ctx.postMessage({ type: "result", patch } satisfies WorkerOutbound);
    }
  } catch (err) {
    ctx.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    } satisfies WorkerOutbound);
  }
};

export {};
