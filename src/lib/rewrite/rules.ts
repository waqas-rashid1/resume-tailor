import type {
  AtsResult,
  KeywordHit,
  ParsedResume,
  SkillGroup,
  TailoredResume,
} from "@/lib/types/resume";

const SYNONYMS: Record<string, string[]> = {
  react: ["React", "React.js", "ReactJS"],
  "node.js": ["Node.js", "NodeJS", "Node"],
  javascript: ["JavaScript", "JS", "ECMAScript"],
  typescript: ["TypeScript", "TS"],
  python: ["Python", "Python3"],
  aws: ["AWS", "Amazon Web Services"],
  gcp: ["GCP", "Google Cloud"],
  azure: ["Azure", "Microsoft Azure"],
  kubernetes: ["Kubernetes", "K8s"],
  postgresql: ["PostgreSQL", "Postgres"],
  mongodb: ["MongoDB", "Mongo"],
  "machine learning": ["machine learning", "ML"],
  "ci/cd": ["CI/CD", "continuous integration", "continuous delivery"],
  "rest api": ["REST API", "RESTful APIs", "REST APIs"],
  microservices: ["microservices", "microservice architecture"],
  agile: ["Agile", "Scrum"],
};

function cloneResume(resume: ParsedResume): TailoredResume {
  return {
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
    highlightedSkills: [],
    notes: [],
  };
}

function skillKey(s: string): string {
  return s.toLowerCase().replace(/\.js$/i, "").replace(/\s+/g, " ").trim();
}

function flattenGroups(groups: SkillGroup[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const g of groups) {
    for (const item of g.items) {
      const key = skillKey(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function reorderSkillGroups(
  groups: SkillGroup[],
  matched: KeywordHit[],
  gaps: KeywordHit[],
): { groups: SkillGroup[]; highlighted: string[]; added: string[] } {
  const matchedTerms = matched
    .filter((k) => k.category === "skill" || k.category === "tool")
    .map((k) => k.term);

  const highlighted: string[] = [];
  const nextGroups = groups.map((g) => {
    const front: string[] = [];
    const rest: string[] = [];
    for (const item of g.items) {
      const key = skillKey(item);
      const isMatch = matchedTerms.some(
        (t) => key.includes(skillKey(t)) || skillKey(t).includes(key),
      );
      if (isMatch) {
        front.push(item);
        highlighted.push(item);
      } else {
        rest.push(item);
      }
    }
    return { category: g.category, items: [...front, ...rest] };
  });

  const existing = new Set(flattenGroups(nextGroups).map(skillKey));
  const added: string[] = [];
  for (const gap of gaps) {
    if (gap.category !== "skill" && gap.category !== "tool") continue;
    if (gap.weight < 2.2) continue;
    const display =
      gap.term.length <= 3
        ? gap.term.toUpperCase()
        : gap.term.replace(/\b\w/g, (c) => c.toUpperCase());
    const key = skillKey(gap.term);
    if (existing.has(key)) continue;
    if ([...existing].some((e) => e.includes(key) || key.includes(e))) continue;
    added.push(display);
    existing.add(key);
    if (added.length >= 5) break;
  }

  if (added.length) {
    const target =
      nextGroups.find((g) => /ai|llm|ml|python|language|technical/i.test(g.category)) ??
      nextGroups[0];
    if (target) {
      target.items = [...added, ...target.items];
    } else {
      nextGroups.push({ category: "Additional", items: added });
    }
    highlighted.push(...added);
  }

  return { groups: nextGroups, highlighted, added };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function polishBullet(bullet: string, keywords: KeywordHit[]): string {
  if (/^technologies used/i.test(bullet)) return bullet;
  let result = bullet;
  const lower = bullet.toLowerCase();

  for (const kw of keywords) {
    if (kw.category === "seniority" || kw.category === "verb") continue;
    const term = kw.term;
    if (lower.includes(term.toLowerCase())) continue;
    const syns = SYNONYMS[term.toLowerCase()] ?? [];
    for (const syn of syns) {
      if (syn.toLowerCase() === term.toLowerCase()) continue;
      const re = new RegExp(`\\b${escapeRegExp(syn)}\\b`, "i");
      if (re.test(result)) {
        const preferred =
          term.length <= 3
            ? term.toUpperCase()
            : term.replace(/\b\w/g, (c) => c.toUpperCase());
        result = result.replace(re, preferred);
        break;
      }
    }
  }
  return result;
}

function rewriteBullets(resume: TailoredResume, ats: AtsResult): void {
  const priority = ats.matched.filter(
    (k) => k.category === "skill" || k.category === "tool",
  );
  for (const role of resume.experience) {
    role.bullets = role.bullets.map((b) => polishBullet(b, priority));
  }
}

function lightTouchSummary(resume: TailoredResume, ats: AtsResult): void {
  const original = resume.summary.trim();
  if (!original) {
    // Jake's template usually has no summary — leave empty unless user had one
    return;
  }

  const missing = ats.gaps
    .filter((g) => g.category === "skill" || g.category === "tool")
    .slice(0, 3)
    .map((g) => g.term);
  if (!missing.length) {
    resume.summary = original;
    return;
  }

  // Only append a short focus clause if keywords are absent from summary
  const lower = original.toLowerCase();
  const toAdd = missing.filter((m) => !lower.includes(m.toLowerCase()));
  if (!toAdd.length) {
    resume.summary = original;
    return;
  }
  resume.summary = `${original.replace(/\.$/, "")}; experienced with ${toAdd.join(", ")}.`;
}

export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
): TailoredResume {
  const tailored = cloneResume(resume);

  const { groups, highlighted, added } = reorderSkillGroups(
    tailored.skillGroups,
    ats.matched,
    ats.gaps,
  );
  tailored.skillGroups = groups;
  tailored.skills = flattenGroups(groups);
  tailored.highlightedSkills = highlighted;
  if (added.length) {
    tailored.notes.push(
      `Surfaced JD skills (asserted knowledge): ${added.join(", ")}.`,
    );
  }

  lightTouchSummary(tailored, ats);
  rewriteBullets(tailored, ats);

  const remainingGaps = ats.gaps
    .filter((g) => g.category === "skill" || g.category === "tool")
    .slice(0, 8)
    .map((g) => g.term);
  if (remainingGaps.length) {
    tailored.notes.push(
      `Still underrepresented vs JD (review manually): ${remainingGaps.join(", ")}.`,
    );
  }

  tailored.notes.push(
    "Formatted with Jake’s Resume layout — download .tex for Overleaf/LaTeX PDF.",
  );

  return tailored;
}
