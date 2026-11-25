import type { LlmPatch, TailoredResume } from "@/lib/types/resume";

/**
 * Safely apply LLM JSON patches. Never invent employers/titles/dates —
 * only summary, skills order/content, and bullet wording for existing roles.
 */
export function applyLlmPatch(
  resume: TailoredResume,
  patch: LlmPatch,
): TailoredResume {
  const next: TailoredResume = {
    ...resume,
    contact: { ...resume.contact, links: [...resume.contact.links] },
    skills: [...resume.skills],
    experience: resume.experience.map((r) => ({
      ...r,
      bullets: [...r.bullets],
    })),
    education: resume.education.map((e) => ({
      ...e,
      details: [...e.details],
    })),
    otherSections: resume.otherSections.map((s) => ({ ...s })),
    highlightedSkills: [...resume.highlightedSkills],
    notes: [...resume.notes],
  };

  if (typeof patch.summary === "string" && patch.summary.trim()) {
    next.summary = patch.summary.trim();
  }

  if (Array.isArray(patch.skills) && patch.skills.length) {
    const cleaned = patch.skills
      .map((s) => String(s).trim())
      .filter((s) => s.length > 0 && s.length < 80)
      .slice(0, 40);
    if (cleaned.length) next.skills = cleaned;
  }

  if (Array.isArray(patch.experience)) {
    for (const item of patch.experience) {
      if (
        typeof item?.index !== "number" ||
        item.index < 0 ||
        item.index >= next.experience.length
      ) {
        continue;
      }
      if (!Array.isArray(item.bullets) || !item.bullets.length) continue;
      const role = next.experience[item.index];
      // Keep bullet count roughly similar; allow modest expansion
      const max = Math.max(role.bullets.length, 2) + 2;
      role.bullets = item.bullets
        .map((b) => String(b).trim())
        .filter(Boolean)
        .slice(0, max);
    }
  }

  next.notes.push("Applied on-device AI polish to wording (roles/dates unchanged).");
  return next;
}

export function parseLlmJson(raw: string): LlmPatch | null {
  const trimmed = raw.trim();
  // Extract first JSON object if model wrapped it in markdown/prose
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(start, end + 1)) as LlmPatch;
    return parsed;
  } catch {
    return null;
  }
}
