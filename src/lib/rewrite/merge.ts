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
    softSkills: [...(resume.softSkills ?? [])],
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
      // Lock company — never let the model invent/rename employers
      if (typeof item.location === "string" && item.location.trim() && !role.location) {
        role.location = item.location.trim().slice(0, 60);
      }
      if (typeof item.dates === "string" && item.dates.trim()) {
        role.dates = item.dates.trim().slice(0, 40);
      }
      if (Array.isArray(item.bullets) && item.bullets.length) {
        const hadTech = role.bullets.some((b) => /^technologies used/i.test(b));
        const nextBullets = item.bullets
          .map((b) => String(b).trim())
          .filter(Boolean)
          .slice(0, 8);
        // Preserve Technologies Used line if model dropped it
        if (hadTech && !nextBullets.some((b) => /^technologies used/i.test(b))) {
          const tech = role.bullets.find((b) => /^technologies used/i.test(b));
          if (tech) nextBullets.push(tech);
        }
        role.bullets = nextBullets;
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
      // Lock school + degree — model may only refine location/date formatting
      if (item.location?.trim() && !edu.location) {
        edu.location = item.location.trim().slice(0, 60);
      }
      if (item.dates?.trim()) edu.dates = item.dates.trim().slice(0, 40);
    }
  }

  next.highlightedSkills = next.skills.slice(0, 12);
  next.notes.push(
    "On-device model redesigned titles/bullets/skills (companies & education locked).",
  );
  return next;
}

/** Extract a balanced JSON object from model output. */
export function parseLlmJson(raw: string): LlmPatch | null {
  const trimmed = raw.trim();
  const start = trimmed.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(trimmed.slice(start, i + 1)) as LlmPatch;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
