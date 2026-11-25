import type {
  AtsResult,
  KeywordHit,
  ParsedResume,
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

function reorderSkills(
  skills: string[],
  matched: KeywordHit[],
  gaps: KeywordHit[],
): { skills: string[]; highlighted: string[]; added: string[] } {
  const matchedTerms = matched
    .filter((k) => k.category === "skill" || k.category === "tool")
    .map((k) => k.term);

  const existingKeys = new Set(skills.map(skillKey));
  const highlighted: string[] = [];
  const front: string[] = [];
  const rest: string[] = [];

  for (const skill of skills) {
    const key = skillKey(skill);
    const isMatch = matchedTerms.some(
      (t) => key.includes(skillKey(t)) || skillKey(t).includes(key),
    );
    if (isMatch) {
      front.push(skill);
      highlighted.push(skill);
    } else {
      rest.push(skill);
    }
  }

  // Soft honesty: surface gap skills the user asserts they know (from JD tools/skills)
  const added: string[] = [];
  for (const gap of gaps) {
    if (gap.category !== "skill" && gap.category !== "tool") continue;
    if (gap.weight < 2) continue;
    const display =
      gap.term.length <= 3
        ? gap.term.toUpperCase()
        : gap.term.replace(/\b\w/g, (c) => c.toUpperCase());
    const key = skillKey(gap.term);
    if (existingKeys.has(key)) continue;
    if ([...existingKeys].some((e) => e.includes(key) || key.includes(e))) continue;
    added.push(display);
    existingKeys.add(key);
    if (added.length >= 8) break;
  }

  const merged = [...front, ...added, ...rest];
  highlighted.push(...added);
  return { skills: merged, highlighted, added };
}

function injectKeywordsIntoBullet(
  bullet: string,
  keywords: KeywordHit[],
): string {
  let result = bullet;
  const lower = bullet.toLowerCase();

  for (const kw of keywords) {
    if (kw.category === "seniority") continue;
    const term = kw.term;
    if (lower.includes(term.toLowerCase())) continue;

    // Synonym swap if a synonym already appears
    const syns = SYNONYMS[term.toLowerCase()] ?? [];
    let swapped = false;
    for (const syn of syns) {
      if (syn.toLowerCase() === term.toLowerCase()) continue;
      const re = new RegExp(`\\b${escapeRegExp(syn)}\\b`, "i");
      if (re.test(result)) {
        // Prefer JD phrasing
        const preferred =
          term.length <= 3
            ? term.toUpperCase()
            : term.replace(/\b\w/g, (c) => c.toUpperCase());
        result = result.replace(re, preferred);
        swapped = true;
        break;
      }
    }
    if (swapped) continue;
  }

  // Light weave: if bullet mentions building/developing and JD has a matching tool gap-ish term already related
  return result;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rewriteBullets(
  resume: TailoredResume,
  ats: AtsResult,
): void {
  const priority = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool").slice(0, 5),
  ];

  for (const role of resume.experience) {
    role.bullets = role.bullets.map((b) => {
      let next = injectKeywordsIntoBullet(b, priority);
      // Prefer strong action verbs from JD when bullet starts weakly
      const jdVerb = ats.keywords.find((k) => k.category === "verb");
      if (jdVerb && /^(helped|worked on|responsible for|participated)/i.test(next)) {
        const verb =
          jdVerb.term.charAt(0).toUpperCase() + jdVerb.term.slice(1).replace(/ed$/, "");
        next = next.replace(
          /^(helped|worked on|responsible for|participated(?: in)?)\s+/i,
          `${verb} `,
        );
      }
      return next;
    });

    // Reorder bullets: those mentioning matched keywords first
    role.bullets.sort((a, b) => {
      const score = (text: string) =>
        ats.matched.reduce(
          (s, k) => (text.toLowerCase().includes(k.term.toLowerCase()) ? s + k.weight : s),
          0,
        );
      return score(b) - score(a);
    });
  }
}

function rewriteSummary(
  resume: TailoredResume,
  ats: AtsResult,
): void {
  const topSkills = [
    ...resume.highlightedSkills.slice(0, 6),
    ...ats.matched
      .filter((k) => k.category === "skill" || k.category === "tool")
      .map((k) => k.term)
      .slice(0, 6),
  ];
  const uniqueSkills = [...new Set(topSkills.map((s) => s.trim()).filter(Boolean))].slice(
    0,
    6,
  );

  const seniority =
    ats.keywords.find((k) => k.category === "seniority")?.term ?? "experienced";

  const titleHint =
    resume.experience[0]?.title ||
    ats.keywords.find((k) => k.category === "domain")?.term ||
    "professional";

  const focus = uniqueSkills.length
    ? uniqueSkills.join(", ")
    : "the technologies and responsibilities highlighted in the role";

  if (!resume.summary.trim()) {
    resume.summary = `${capitalize(seniority)} ${titleHint} with hands-on experience across ${focus}. Proven track record delivering results aligned with the job’s priorities while keeping impact measurable.`;
    resume.notes.push("Generated a summary from your experience + JD themes.");
    return;
  }

  // Lead with JD overlap while keeping original substance
  const original = resume.summary.trim().replace(/\s+/g, " ");
  const lead = `${capitalize(seniority)} professional focused on ${focus}.`;
  if (original.toLowerCase().startsWith(lead.toLowerCase().slice(0, 20))) {
    resume.summary = original;
  } else {
    resume.summary = `${lead} ${original}`;
  }
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
): TailoredResume {
  const tailored = cloneResume(resume);

  const { skills, highlighted, added } = reorderSkills(
    tailored.skills,
    ats.matched,
    ats.gaps,
  );
  tailored.skills = skills;
  tailored.highlightedSkills = highlighted;
  if (added.length) {
    tailored.notes.push(
      `Surfaced JD skills you may want to keep (asserted knowledge): ${added.join(", ")}.`,
    );
  }

  rewriteSummary(tailored, ats);
  rewriteBullets(tailored, ats);

  const remainingGaps = ats.gaps
    .filter((g) => g.category === "skill" || g.category === "tool")
    .slice(0, 10)
    .map((g) => g.term);
  if (remainingGaps.length) {
    tailored.notes.push(
      `Still underrepresented vs JD (review manually): ${remainingGaps.join(", ")}.`,
    );
  }

  return tailored;
}
