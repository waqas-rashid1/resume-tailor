import { extractJdThemes, extractTargetRole } from "@/lib/ats/role";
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
  django: ["Django"],
  fastapi: ["FastAPI"],
  docker: ["Docker"],
  pytest: ["PyTest", "pytest", "unit tests"],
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

const DISPLAY_OVERRIDES: Record<string, string> = {
  "rest api": "REST APIs",
  "ci/cd": "CI/CD",
  fastapi: "FastAPI",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  graphql: "GraphQL",
  jwt: "JWT",
  aws: "AWS",
  gcp: "GCP",
  sql: "SQL",
  llm: "LLM",
  "node.js": "Node.js",
  "next.js": "Next.js",
  pytest: "PyTest",
  django: "Django",
  docker: "Docker",
  python: "Python",
  microservices: "Microservices",
};

function displayTerm(term: string): string {
  const key = term.toLowerCase().trim();
  if (DISPLAY_OVERRIDES[key]) return DISPLAY_OVERRIDES[key];
  if (term.length <= 3) return term.toUpperCase();
  if (term.includes(" ") || term.includes("/") || term.includes(".")) {
    return term
      .split(/(\s+|\/)/)
      .map((p) =>
        /^(and|or|of|the|in|to)$/i.test(p)
          ? p.toLowerCase()
          : p.replace(/\b\w/g, (c) => c.toUpperCase()),
      )
      .join("");
  }
  return term.replace(/\b\w/g, (c) => c.toUpperCase());
}

function keywordScore(text: string, keywords: KeywordHit[]): number {
  const lower = text.toLowerCase();
  return keywords.reduce((sum, k) => {
    if (lower.includes(k.term.toLowerCase())) return sum + k.weight;
    const syns = SYNONYMS[k.term.toLowerCase()] ?? [];
    if (syns.some((s) => lower.includes(s.toLowerCase()))) return sum + k.weight * 0.8;
    return sum;
  }, 0);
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
    const scored = g.items.map((item) => {
      const key = skillKey(item);
      const isMatch = matchedTerms.some(
        (t) => key.includes(skillKey(t)) || skillKey(t).includes(key),
      );
      if (isMatch) highlighted.push(item);
      return { item, score: isMatch ? 1 : 0 };
    });
    scored.sort((a, b) => b.score - a.score);
    return { category: g.category, items: scored.map((s) => s.item) };
  });

  // Put higher-overlap skill groups first
  nextGroups.sort((a, b) => {
    const score = (g: SkillGroup) =>
      g.items.reduce(
        (s, item) =>
          s +
          (matchedTerms.some(
            (t) =>
              skillKey(item).includes(skillKey(t)) ||
              skillKey(t).includes(skillKey(item)),
          )
            ? 1
            : 0),
        0,
      );
    return score(b) - score(a);
  });

  const existing = new Set(flattenGroups(nextGroups).map(skillKey));
  const added: string[] = [];
  for (const gap of gaps) {
    if (gap.category !== "skill" && gap.category !== "tool") continue;
    if (gap.weight < 2) continue;
    const display = displayTerm(gap.term);
    const key = skillKey(gap.term);
    if (existing.has(key)) continue;
    if ([...existing].some((e) => e.includes(key) || key.includes(e))) continue;
    // Skip noisy single tokens
    if (key.length < 3) continue;
    added.push(display);
    existing.add(key);
    if (added.length >= 6) break;
  }

  if (added.length) {
    const target =
      nextGroups.find((g) =>
        /ai|llm|ml|python|language|technical|engineer/i.test(g.category),
      ) ?? nextGroups[0];
    if (target) target.items = [...added, ...target.items];
    else nextGroups.unshift({ category: "Core", items: added });
    highlighted.push(...added);
  }

  return { groups: nextGroups, highlighted, added };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applySynonyms(text: string, keywords: KeywordHit[]): string {
  let result = text;
  for (const kw of keywords) {
    if (kw.category === "seniority" || kw.category === "verb") continue;
    const term = kw.term;
    if (result.toLowerCase().includes(term.toLowerCase())) continue;
    const syns = SYNONYMS[term.toLowerCase()] ?? [];
    for (const syn of syns) {
      if (syn.toLowerCase() === term.toLowerCase()) continue;
      const re = new RegExp(`\\b${escapeRegExp(syn)}\\b`, "i");
      if (re.test(result)) {
        result = result.replace(re, displayTerm(term));
        break;
      }
    }
  }
  return result;
}

function pickActionVerb(ats: AtsResult): string {
  const jdVerb = ats.keywords.find((k) => k.category === "verb");
  if (jdVerb) {
    const base = jdVerb.term.toLowerCase().replace(/ed$/i, "").replace(/ing$/i, "");
    const map: Record<string, string> = {
      build: "Built",
      develop: "Developed",
      design: "Designed",
      implement: "Implemented",
      lead: "Led",
      manage: "Managed",
      optimize: "Optimized",
      scale: "Scaled",
      deliver: "Delivered",
      analyze: "Analyzed",
      collaborate: "Collaborated on",
    };
    return map[base] ?? displayTerm(jdVerb.term);
  }
  return "Delivered";
}

function strengthenVerb(bullet: string, ats: AtsResult): string {
  if (
    !/^(helped(?:\s+with)?|worked on|responsible for|participated(?:\s+in)?|assisted(?:\s+with|\s+in)?)/i.test(
      bullet,
    )
  ) {
    return bullet;
  }
  const verb = pickActionVerb(ats);
  return bullet.replace(
    /^(helped(?:\s+with)?|worked on|responsible for|participated(?:\s+in)?|assisted(?:\s+with|\s+in)?)\s+/i,
    `${verb} `,
  );
}

function weaveKeywords(bullet: string, missing: KeywordHit[], max = 2): string {
  if (/^technologies used/i.test(bullet)) return bullet;
  const lower = bullet.toLowerCase();
  const toWeave = missing
    .filter((k) => k.category === "skill" || k.category === "tool")
    .filter((k) => !lower.includes(k.term.toLowerCase()))
    .slice(0, max);
  if (!toWeave.length) return bullet;

  const labels = toWeave.map((k) => displayTerm(k.term));
  // Append a natural clause without inventing employers
  const trimmed = bullet.replace(/\.$/, "");
  return `${trimmed}, with emphasis on ${labels.join(" and ")}.`;
}

function rebuildTechLine(
  bullets: string[],
  ats: AtsResult,
): string[] {
  const techIdx = bullets.findIndex((b) => /^technologies used/i.test(b));
  const existing =
    techIdx >= 0
      ? bullets[techIdx]
          .replace(/^technologies used:\s*/i, "")
          .split(/[,|]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const preferred = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool").slice(0, 4),
  ].map((k) => displayTerm(k.term));

  const merged: string[] = [];
  const seen = new Set<string>();
  for (const item of [...preferred, ...existing]) {
    const key = skillKey(item);
    if (seen.has(key) || key.length < 2) continue;
    seen.add(key);
    merged.push(item);
    if (merged.length >= 10) break;
  }

  const body = bullets.filter((_, i) => i !== techIdx);
  if (merged.length) body.push(`Technologies Used: ${merged.join(", ")}`);
  else if (techIdx >= 0) body.push(bullets[techIdx]);
  return body;
}

function rewriteBullets(resume: TailoredResume, ats: AtsResult): void {
  const priority = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool").slice(0, 8),
  ];

  for (const role of resume.experience) {
    let bullets = role.bullets
      .map((b) => strengthenVerb(b, ats))
      .map((b) => applySynonyms(b, priority));

    // Reorder non-tech bullets by JD relevance
    const tech = bullets.filter((b) => /^technologies used/i.test(b));
    const rest = bullets.filter((b) => !/^technologies used/i.test(b));
    rest.sort((a, b) => keywordScore(b, priority) - keywordScore(a, priority));

    // Weave JD keywords into the top 2 weaker bullets
    const woven = rest.map((b, i) => {
      const score = keywordScore(b, priority);
      if (i < 2 && score < 3) return weaveKeywords(b, priority, 2);
      if (score < 1.5) return weaveKeywords(b, priority, 1);
      return b;
    });

    bullets = rebuildTechLine([...woven, ...tech], ats);
    role.bullets = bullets;
  }
  // Keep original role order (typically most-recent first)
}

function rewriteSummary(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
): void {
  const target =
    extractTargetRole(jdText) ||
    resume.contact.title ||
    resume.experience[0]?.title ||
    "Software Engineer";

  const themes = extractJdThemes(jdText, 3);
  const topSkills = [
    ...resume.highlightedSkills.slice(0, 5),
    ...ats.matched
      .filter((k) => k.category === "skill" || k.category === "tool")
      .map((k) => displayTerm(k.term)),
  ];
  const uniqueSkills = [...new Set(topSkills.map((s) => s.trim()).filter(Boolean))].slice(
    0,
    5,
  );

  const seniorityRaw =
    ats.keywords.find((k) => k.category === "seniority")?.term ?? "Experienced";
  const seniorityLabel = /senior|staff|principal|lead|junior|intern/i.test(target)
    ? ""
    : `${displayTerm(seniorityRaw)} `;

  const companies = resume.experience
    .map((r) => r.company)
    .filter(Boolean)
    .slice(0, 2);

  const focus =
    themes.length > 0
      ? themes.join(", ")
      : uniqueSkills.length
        ? uniqueSkills.join(", ")
        : "software delivery";

  const companyBit = companies.length
    ? ` Impact at ${companies.join(" and ")}.`
    : "";

  const skillBit = uniqueSkills.slice(0, 5).join(", ") || "Python and related tooling";
  resume.summary = `${seniorityLabel}${target} focused on ${focus}. Skilled in ${skillBit}.${companyBit}`;

  resume.contact.title = target;
  resume.notes.push(`Aligned headline/summary to target role: ${target}.`);
}

function promoteOtherSections(resume: TailoredResume): void {
  // Convert dense "LLM & AI Benchmarking" style sections into skill groups when possible
  const kept: { heading: string; body: string }[] = [];
  for (const section of resume.otherSections) {
    const lines = section.body
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    let converted = false;
    for (const line of lines) {
      const m = line.match(/^([^:]{2,50}):\s*(.+)$/);
      if (!m) continue;
      resume.skillGroups.push({
        category: m[1].trim(),
        items: m[2]
          .split(/[,|•·]/)
          .map((s) => s.trim())
          .filter(Boolean),
      });
      converted = true;
    }
    if (!converted) kept.push(section);
  }
  resume.otherSections = kept;
  resume.skills = flattenGroups(resume.skillGroups);
}

export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
  jdText = "",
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
      `Added JD-aligned skills (asserted knowledge): ${added.join(", ")}.`,
    );
  }

  rewriteSummary(tailored, ats, jdText);
  rewriteBullets(tailored, ats);
  promoteOtherSections(tailored);

  // Re-score highlights after promotion
  const matchedTerms = ats.matched.map((k) => k.term.toLowerCase());
  tailored.highlightedSkills = tailored.skills.filter((s) =>
    matchedTerms.some(
      (t) => skillKey(s).includes(skillKey(t)) || skillKey(t).includes(skillKey(s)),
    ),
  );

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
    "Bullets, skills, and summary were rewritten toward the job description (roles/dates unchanged).",
  );

  return tailored;
}
