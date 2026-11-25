import type { LlmPatch, SkillGroup, TailoredResume } from "@/lib/types/resume";

function flattenGroups(groups: SkillGroup[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const g of groups) {
    for (const item of g.items) {
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

/**
 * Safely apply LLM JSON patches. Never invent employers/titles/dates —
 * only summary, skills, and bullet wording for existing roles.
 */
export function applyLlmPatch(
  resume: TailoredResume,
  patch: LlmPatch,
): TailoredResume {
  const next: TailoredResume = {
    ...resume,
    contact: { ...resume.contact, links: [...resume.contact.links] },
    skills: [...resume.skills],
    skillGroups: resume.skillGroups.map((g) => ({
      category: g.category,
      items: [...g.items],
    })),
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

  if (Array.isArray(patch.skillGroups) && patch.skillGroups.length) {
    next.skillGroups = patch.skillGroups
      .map((g) => ({
        category: String(g.category ?? "").trim(),
        items: (g.items ?? [])
          .map((s) => String(s).trim())
          .filter((s) => s.length > 0 && s.length < 80)
          .slice(0, 30),
      }))
      .filter((g) => g.items.length);
    next.skills = flattenGroups(next.skillGroups);
  } else if (Array.isArray(patch.skills) && patch.skills.length) {
    const cleaned = patch.skills
      .map((s) => String(s).trim())
      .filter((s) => s.length > 0 && s.length < 80)
      .slice(0, 40);
    if (cleaned.length) {
      // Keep categories; refresh flat list only when groups absent
      if (!next.skillGroups.length) {
        next.skillGroups = [{ category: "Technical Skills", items: cleaned }];
      }
      next.skills = cleaned;
    }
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
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1)) as LlmPatch;
  } catch {
    return null;
  }
}
