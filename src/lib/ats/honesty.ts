import type { HonestyFlag, ParsedResume, TailoredResume } from "@/lib/types/resume";

function blobOf(resume: ParsedResume): string {
  return [
    resume.summary,
    resume.skills.join(" "),
    ...(resume.softSkills ?? []),
    ...resume.experience.flatMap((r) => [r.title, ...r.bullets]),
    ...resume.skillGroups.flatMap((g) => g.items),
  ]
    .join(" \n ")
    .toLowerCase();
}

function hasTerm(blob: string, term: string): boolean {
  const t = term.toLowerCase().trim();
  if (!t || t.length < 2) return false;
  if (t.includes(" ") || /[+#./]/.test(t)) return blob.includes(t);
  return new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(blob);
}

/** Soft / meta labels that are fine to introduce without flagging. */
const ALLOW = new Set(
  [
    "leadership",
    "communication",
    "problem solving",
    "remote teamwork",
    "adaptability",
    "strategic thinking",
    "prioritization",
    "stakeholder communication",
    "customer empathy",
    "written communication",
    "attention to detail",
    "quality assurance",
    "rest apis",
    "ci/cd",
    "git",
    "linux",
    "docker",
    "sql",
    "javascript",
    "agile",
  ].map((s) => s.toLowerCase()),
);

/**
 * Yellow-flag stack that appears in the tailored resume but not the original.
 * Gaps (missing JD keywords) are different — those are in GapList.
 */
export function findHonestyFlags(
  original: ParsedResume,
  tailored: TailoredResume,
): HonestyFlag[] {
  const origin = blobOf(original);
  const flags = new Map<string, HonestyFlag>();

  const mark = (
    term: string,
    location: HonestyFlag["locations"][number],
    reason: string,
  ) => {
    const key = term.toLowerCase().trim();
    if (!key || ALLOW.has(key) || key.length < 3) return;
    if (hasTerm(origin, key)) return;
    const existing = flags.get(key);
    if (existing) {
      if (!existing.locations.includes(location)) existing.locations.push(location);
      return;
    }
    flags.set(key, { term, reason, locations: [location] });
  };

  for (const item of tailored.skills) {
    mark(item, "skills", "Added to skills but not found on your original resume");
  }
  for (const g of tailored.skillGroups) {
    for (const item of g.items) {
      mark(item, "skills", "Added to skills but not found on your original resume");
    }
  }

  if (tailored.contact.title) {
    // Flag title tokens that look like stack (React Native, etc.) only when whole title is novel tech
    const title = tailored.contact.title;
    for (const part of title.split(/[/,|–—-]+/)) {
      const p = part.trim();
      if (
        /engineer|developer|specialist|analyst|manager|owner|annotator|support/i.test(p) &&
        p.split(/\s+/).length <= 4
      ) {
        // role titles are expected to change — skip pure role words
        continue;
      }
    }
  }

  const techInText = (text: string, loc: HonestyFlag["locations"][number]) => {
    const candidates = [
      ...text.matchAll(
        /\b(React Native|React|Next\.?js|TypeScript|GraphQL|Redux|Zustand|Sentry|EAS|Expo|Kotlin|Swift|Zuora|Salesforce|Storybook|Playwright|Vitest|FastAPI|Django|Kafka|Terraform|Flutter|Angular|Vue)\b/gi,
      ),
    ];
    for (const m of candidates) {
      mark(m[0]!, loc, "Mentioned after redesign but not on your original resume");
    }
  };

  techInText(tailored.summary, "summary");
  for (const role of tailored.experience) {
    techInText(role.title, "title");
    for (const b of role.bullets) techInText(b, "bullets");
  }

  return [...flags.values()].sort((a, b) => a.term.localeCompare(b.term));
}

export function stripHonestyTerm(
  resume: TailoredResume,
  term: string,
): TailoredResume {
  const key = term.toLowerCase();
  const next: TailoredResume = {
    ...resume,
    contact: { ...resume.contact },
    skills: resume.skills.filter((s) => s.toLowerCase() !== key),
    softSkills: [...(resume.softSkills ?? [])],
    skillGroups: resume.skillGroups.map((g) => ({
      ...g,
      items: g.items.filter((s) => s.toLowerCase() !== key),
    })),
    experience: resume.experience.map((r) => ({
      ...r,
      bullets: r.bullets
        .map((b) =>
          b
            .replace(new RegExp(`\\b${escapeRe(term)}\\b`, "gi"), "")
            .replace(/\s{2,}/g, " ")
            .replace(/\s+,/g, ",")
            .replace(/,\s*,/g, ",")
            .replace(/:\s*$/g, "")
            .replace(/\s+with\s*\./gi, ".")
            .trim(),
        )
        .filter((b) => b.length > 8 && !/^technologies used:\s*$/i.test(b)),
    })),
    honestyFlags: (resume.honestyFlags ?? []).filter(
      (f) => f.term.toLowerCase() !== key,
    ),
    notes: [...resume.notes],
  };

  // Clean summary mentions
  next.summary = next.summary
    .replace(new RegExp(`\\b${escapeRe(term)}\\b`, "gi"), "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .trim();

  next.skills = next.skillGroups.flatMap((g) => g.items);
  next.notes.push(`Stripped honesty flag: ${term}`);
  return next;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
