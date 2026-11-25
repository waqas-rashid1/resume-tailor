/**
 * Dedicated Web Worker entry for on-device redesign.
 * Message protocol:
 *   { type: "load", modelId?: string }
 *   { type: "redesign", resume, ats, jdText }
 */

import type { AtsResult, ParsedResume } from "@/lib/types/resume";
import {
  loadEngine,
  redesignWithLlm,
  getDefaultModelId,
} from "@/lib/llm/engine";

export type WorkerInbound =
  | { type: "load"; modelId?: string }
  | {
      type: "redesign";
      resume: ParsedResume;
      ats: AtsResult;
      jdText: string;
    };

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

    if (msg.type === "redesign") {
      const patch = await redesignWithLlm(
        msg.resume,
        msg.ats,
        msg.jdText,
        (p) =>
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
