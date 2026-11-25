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

/** Apply a full redesign patch from the on-device model (titles/skills/dates allowed). */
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

  if (patch.contact?.title?.trim()) {
    next.contact.title = patch.contact.title.trim().slice(0, 80);
  }
  if (patch.contact?.location?.trim()) {
    next.contact.location = patch.contact.location.trim().slice(0, 80);
  }

  if (typeof patch.summary === "string" && patch.summary.trim()) {
    next.summary = patch.summary.trim().slice(0, 600);
  }

  if (Array.isArray(patch.skillGroups) && patch.skillGroups.length) {
    next.skillGroups = patch.skillGroups
      .map((g) => ({
        category: String(g.category ?? "Skills").trim().slice(0, 40),
        items: (g.items ?? [])
          .map((s) => String(s).trim())
          .filter((s) => s.length > 0 && s.length < 80)
          .slice(0, 24),
      }))
      .filter((g) => g.items.length)
      .slice(0, 10);
    next.skills = flattenGroups(next.skillGroups);
  } else if (Array.isArray(patch.skills) && patch.skills.length) {
    const cleaned = patch.skills
      .map((s) => String(s).trim())
      .filter((s) => s.length > 0 && s.length < 80)
      .slice(0, 40);
    if (cleaned.length) {
      next.skillGroups = [
        { category: "Technical Skills", items: cleaned },
        ...next.skillGroups.filter((g) => g.category !== "Technical Skills"),
      ];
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
      const role = next.experience[item.index];
      if (typeof item.title === "string" && item.title.trim()) {
        role.title = item.title.trim().slice(0, 90);
      }
      if (typeof item.company === "string" && item.company.trim()) {
        role.company = item.company.trim().slice(0, 90);
      }
      if (typeof item.location === "string" && item.location.trim()) {
        role.location = item.location.trim().slice(0, 60);
      }
      if (typeof item.dates === "string" && item.dates.trim()) {
        role.dates = item.dates.trim().slice(0, 40);
      }
      if (Array.isArray(item.bullets) && item.bullets.length) {
        role.bullets = item.bullets
          .map((b) => String(b).trim())
          .filter(Boolean)
          .slice(0, 8);
      }
    }
  }

  if (Array.isArray(patch.education)) {
    for (const item of patch.education) {
      if (
        typeof item?.index !== "number" ||
        item.index < 0 ||
        item.index >= next.education.length
      ) {
        continue;
      }
      const edu = next.education[item.index];
      if (item.school?.trim()) edu.school = item.school.trim().slice(0, 100);
      if (item.degree?.trim()) edu.degree = item.degree.trim().slice(0, 100);
      if (item.location?.trim()) edu.location = item.location.trim().slice(0, 60);
      if (item.dates?.trim()) edu.dates = item.dates.trim().slice(0, 40);
    }
  }

  next.highlightedSkills = next.skills.slice(0, 12);
  next.notes.push(
    "On-device model fully redesigned resume for the JD (titles, skills, dates may change).",
  );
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
