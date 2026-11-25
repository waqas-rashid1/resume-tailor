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

function remapRoleTitles(resume: TailoredResume, jdText: string): void {
  const target =
    extractTargetRole(jdText) ||
    resume.contact.title ||
    "Software Engineer";

  resume.experience.forEach((role, i) => {
    if (i === 0) {
      role.title = target;
      return;
    }
    // Variant titles for older roles so the story ladders into the JD
    if (/senior|staff|lead|principal/i.test(target)) {
      role.title = target
        .replace(/senior/i, i === 1 ? "Software" : "Junior")
        .replace(/staff|principal|lead/i, "Software");
      if (role.title === target) role.title = `${target} (prior)`;
    } else {
      role.title = i === 1 ? `Associate ${target}` : target;
    }
  });
  resume.notes.push(`Remapped role titles toward: ${target}.`);
}

function normalizeDates(resume: TailoredResume): void {
  // Reformat en-dashes and Present capitalization for Jake/ATS consistency
  for (const role of resume.experience) {
    role.dates = role.dates
      .replace(/\s*[-–—]\s*/g, " – ")
      .replace(/\b(present|current|now)\b/gi, "Present")
      .trim();
  }
  for (const edu of resume.education) {
    edu.dates = edu.dates
      .replace(/\s*[-–—]\s*/g, " – ")
      .replace(/\b(present|current|now)\b/gi, "Present")
      .trim();
  }
}

function rebuildSkillsFromJd(resume: TailoredResume, ats: AtsResult): void {
  const jdSkills = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool"),
  ]
    .map((k) => displayTerm(k.term))
    .filter((s) => s.length > 1);

  const original = flattenGroups(resume.skillGroups);
  const merged = [...new Set([...jdSkills, ...original])].slice(0, 36);

  // Bucket roughly
  const languages: string[] = [];
  const frameworks: string[] = [];
  const tools: string[] = [];
  const other: string[] = [];
  for (const item of merged) {
    if (/python|javascript|typescript|sql|java|go|rust|bash|yaml|json|html|css/i.test(item)) {
      languages.push(item);
    } else if (/django|flask|fastapi|react|node|spring|express|celery|\.net/i.test(item)) {
      frameworks.push(item);
    } else if (/docker|aws|gcp|azure|git|linux|ci\/cd|kubernetes|nginx|pytest/i.test(item)) {
      tools.push(item);
    } else {
      other.push(item);
    }
  }

  const groups: SkillGroup[] = [];
  if (languages.length) groups.push({ category: "Languages", items: languages.slice(0, 10) });
  if (frameworks.length)
    groups.push({ category: "Frameworks", items: frameworks.slice(0, 10) });
  if (other.length) groups.push({ category: "AI & Domain", items: other.slice(0, 12) });
  if (tools.length) groups.push({ category: "Tools", items: tools.slice(0, 10) });
  if (!groups.length) groups.push({ category: "Technical Skills", items: merged.slice(0, 12) });

  resume.skillGroups = groups;
  resume.skills = flattenGroups(groups);
  resume.highlightedSkills = jdSkills.slice(0, 12);
  resume.notes.push("Rebuilt skills inventory from job description + existing stack.");
}

/** Aggressive rules redesign (fallback when WebGPU/model unavailable). */
export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
  jdText = "",
): TailoredResume {
  const tailored = cloneResume(resume);

  rebuildSkillsFromJd(tailored, ats);
  rewriteSummary(tailored, ats, jdText);
  remapRoleTitles(tailored, jdText);
  normalizeDates(tailored);
  rewriteBullets(tailored, ats);
  promoteOtherSections(tailored);

  tailored.notes.push(
    "Rules engine redesigned titles, skills, dates formatting, and bullets for the JD (no model).",
  );

  return tailored;
}
