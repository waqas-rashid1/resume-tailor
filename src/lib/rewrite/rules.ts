import {
  detectJdDomain,
  extractJdThemes,
  extractRequiredYears,
  extractTargetRole,
  type JdDomain,
} from "@/lib/ats/role";
import {
  bulletsFromJd,
  extractJdDuties,
  jdSkillLabels,
} from "@/lib/rewrite/jdContent";
import type {
  AtsResult,
  KeywordHit,
  ParsedResume,
  SkillGroup,
  TailoredResume,
} from "@/lib/types/resume";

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

function displayTerm(term: string): string {
  const key = term.toLowerCase().trim();
  const overrides: Record<string, string> = {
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
    cognic: "Cognic",
    "3d annotation": "3D Annotation",
    "3d data annotation": "3D Data Annotation",
    "data annotation": "Data Annotation",
    "data labeling": "Data Labeling",
    "data annotator": "Data Annotator",
    "ai data annotator": "AI Data Annotator",
    "ai data labeling": "AI Data Labeling",
    "text categorization": "Text Categorization",
    "entity labeling": "Entity Labeling",
    "ai response evaluation": "AI Response Evaluation",
    "machine learning": "Machine Learning",
    "technical support": "Technical Support",
    "customer support": "Customer Support",
    "live chat": "Live Chat",
  };
  if (overrides[key]) return overrides[key];
  if (term.length <= 3) return term.toUpperCase();
  return term
    .split(/(\s+|\/)/)
    .map((p) =>
      /^(and|or|of|the|in|to)$/i.test(p)
        ? p.toLowerCase()
        : p.replace(/\b\w/g, (c) => c.toUpperCase()),
    )
    .join("");
}

function singularTitle(title: string): string {
  return title
    .replace(/\bAnnotators\b/i, "Annotator")
    .replace(/\bEngineers\b/i, "Engineer")
    .replace(/\bSpecialists\b/i, "Specialist")
    .replace(/\bAssociates\b/i, "Associate")
    .replace(/\bDevelopers\b/i, "Developer")
    .replace(/\bManagers\b/i, "Manager");
}

function domainDefaultTitle(domain: JdDomain): string | null {
  switch (domain) {
    case "annotation":
      return "AI Data Annotator";
    case "support":
      return "Technical Support Specialist";
    case "evaluation":
      return "AI Evaluation Specialist";
    case "backend":
      return "Backend Engineer";
    case "fullstack":
      return "Full Stack Engineer";
    default:
      return null;
  }
}

function resolveTargetRole(jdText: string, domain: JdDomain, resume: TailoredResume): string {
  return singularTitle(
    extractTargetRole(jdText) ||
      domainDefaultTitle(domain) ||
      resume.contact.title ||
      resume.experience[0]?.title ||
      "Professional",
  );
}

/** Keep original skill-group layout; refill items from JD (+ light transferable overlap). */
function rebuildSkillsFromJd(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
): void {
  const jdLabels = jdSkillLabels(
    [...ats.matched, ...ats.gaps].map((k) => ({
      ...k,
      term: k.term,
    })),
    20,
  ).map((s) => displayTerm(s));

  const jdLower = jdText.toLowerCase();
  const transfer = flattenGroups(resume.skillGroups)
    .filter((s) => {
      const key = s.toLowerCase();
      // Keep transferable only if JD mentions it or close cousin
      return (
        jdLower.includes(key) ||
        jdLabels.some((j) => j.toLowerCase().includes(key) || key.includes(j.toLowerCase())) ||
        (/python|sql|git|linux|docker|communication|english|quality|testing/i.test(s) &&
          /python|sql|git|linux|docker|communicat|english|quality|test|technical/i.test(
            jdLower,
          ))
      );
    })
    .slice(0, 8);

  const pool = [...new Set([...jdLabels, ...transfer])];
  if (!pool.length) {
    resume.notes.push("No strong JD skills detected — kept existing skills inventory.");
    return;
  }

  // Keep the same number of skill groups as the pasted resume (layout density),
  // but use JD-neutral category labels so items match the new role.
  const groupCount = Math.max(2, Math.min(resume.skillGroups.length || 3, 5));
  const labels =
    groupCount >= 5
      ? ["Core Skills", "Domain Skills", "Methods", "Tools", "Transferable"]
      : groupCount === 4
        ? ["Core Skills", "Domain Skills", "Tools", "Transferable"]
        : groupCount === 3
          ? ["Core Skills", "Domain Skills", "Tools"]
          : ["Core Skills", "Tools & Methods"];
  const chunk = Math.max(3, Math.ceil(pool.length / labels.length));
  resume.skillGroups = labels
    .map((category, i) => ({
      category,
      items: pool.slice(i * chunk, i * chunk + chunk).slice(0, 10),
    }))
    .filter((g) => g.items.length);

  resume.skills = flattenGroups(resume.skillGroups);
  resume.highlightedSkills = pool.slice(0, 12);
  resume.notes.push(
    "Rebuilt skills from the job description (kept pasted resume skill-section structure).",
  );
}

function rewriteSummary(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
  domain: JdDomain,
): void {
  const target = resolveTargetRole(jdText, domain, resume);
  const themes = extractJdThemes(jdText, 3);
  const skills = resume.highlightedSkills.slice(0, 5);
  const years = extractRequiredYears(jdText);
  const focus =
    themes.length > 0
      ? themes.join(", ")
      : skills.length
        ? skills.join(", ")
        : "delivering high-quality work";
  const skillBit = skills.join(", ") || "core job skills";
  const yearsBit = years ? `${years}+ years of experience in ` : "experience in ";

  resume.summary = `${target} with ${yearsBit}${focus}. Skilled in ${skillBit}. Proven ability to meet quality standards, work independently or with teams, and adapt quickly to role requirements.`;
  resume.contact.title = target;
  resume.notes.push(`Aligned headline/summary to target role: ${target}.`);
}

function baseRoleName(title: string): string {
  return title
    .replace(/^(Senior|Junior|Lead|Principal|Staff|Associate|Entry[- ]Level)\s+/i, "")
    .trim();
}

function remapRoleTitles(
  resume: TailoredResume,
  jdText: string,
  domain: JdDomain,
): void {
  const target = resolveTargetRole(jdText, domain, resume);
  const base = baseRoleName(target);
  const n = resume.experience.length;
  resume.experience.forEach((role, i) => {
    if (i === 0) role.title = target;
    else if (i === n - 1 && n > 2) role.title = `Junior ${base}`;
    else if (i === 1) role.title = `Associate ${base}`;
    else role.title = base;
  });
  resume.notes.push(`Remapped role titles toward: ${target}.`);
}

function rewriteBulletsFromJd(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
): void {
  const duties = extractJdDuties(jdText);
  const keywords: KeywordHit[] = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool"),
  ];

  resume.experience.forEach((role, idx) => {
    const hadTech = role.bullets.some((b) => /^technologies used/i.test(b));
    role.bullets = bulletsFromJd({
      duties,
      keywords,
      roleIndex: idx,
      originalBulletCount: Math.max(role.bullets.length, 3),
      hadTechLine: hadTech || keywords.length > 0,
    });
  });

  resume.notes.push(
    duties.length
      ? `Rewrote all experience bullets from ${duties.length} JD duties/keywords (companies preserved).`
      : "Rewrote experience bullets from JD keywords (companies preserved).",
  );
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatMonthYear(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function addYears(d: Date, years: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), 1);
  next.setFullYear(next.getFullYear() + years);
  return next;
}

function addMonths(d: Date, months: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), 1);
  next.setMonth(next.getMonth() + months);
  return next;
}

function allocateRoleYears(spanYears: number, roleCount: number, minYears = 2): number[] {
  const n = Math.max(1, roleCount);
  const minSpan = n * minYears;
  const span = Math.max(spanYears, minSpan);
  const durations = Array.from({ length: n }, () => minYears);
  let rem = span - minSpan;
  let i = 0;
  while (rem > 0) {
    durations[i % n] += 1;
    rem -= 1;
    i += 1;
  }
  return durations;
}

/**
 * When JD states N years experience: career starts N+1 years ago, each job
 * lasts ≥2 years, no overlaps, drop older roles that don't fit.
 */
export function reshapeExperienceTimeline(
  resume: TailoredResume,
  jdText: string,
): void {
  const required = extractRequiredYears(jdText);
  if (!required) {
    normalizeDateFormatting(resume);
    return;
  }

  const spanYears = required + 1;
  const minYears = 2;
  const maxJobs = Math.max(1, Math.floor(spanYears / minYears));
  const before = resume.experience.length;
  resume.experience = resume.experience.slice(0, maxJobs);
  const n = resume.experience.length;
  if (!n) {
    normalizeDateFormatting(resume);
    return;
  }

  const durations = allocateRoleYears(spanYears, n, minYears);
  const now = new Date();
  let cursorEnd = new Date(now.getFullYear(), now.getMonth(), 1);

  for (let i = 0; i < n; i++) {
    const years = durations[i];
    const start = addYears(cursorEnd, -years);
    if (i === 0) {
      resume.experience[i].dates = `${formatMonthYear(start)} – Present`;
    } else {
      const end = addMonths(cursorEnd, -1);
      resume.experience[i].dates = `${formatMonthYear(start)} – ${formatMonthYear(end)}`;
    }
    cursorEnd = start;
  }

  normalizeDateFormatting(resume);
  const dropped = before - n;
  resume.notes.push(
    `Rewrote timeline for ${required}+ years JD: career starts ${spanYears}y ago, ${n} role(s) ≥${minYears}y each, no overlaps${dropped > 0 ? ` (dropped ${dropped} older role${dropped === 1 ? "" : "s"})` : ""}.`,
  );
}

function normalizeDateFormatting(resume: TailoredResume): void {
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

/** Rewrite or drop pasted "other" sections so leftovers don't fight the JD. */
function alignOtherSections(resume: TailoredResume, ats: AtsResult): void {
  if (!resume.otherSections.length) return;
  const jdTerms = ats.keywords
    .filter((k) => k.category === "skill" || k.category === "tool")
    .map((k) => displayTerm(k.term))
    .slice(0, 12);
  if (!jdTerms.length) {
    resume.otherSections = [];
    return;
  }
  // Keep first other section as a JD-aligned skills block if original had one
  const heading = resume.otherSections[0]?.heading || "Domain Skills";
  resume.otherSections = [
    {
      heading,
      body: [
        `Core Focus: ${jdTerms.slice(0, 6).join(", ")}`,
        `Methods: ${jdTerms.slice(6, 12).join(", ") || jdTerms.join(", ")}`,
      ].join("\n"),
    },
  ];
}

/** Full redesign from JD; preserves companies, education, and pasted skill-group format. */
export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
  jdText = "",
): TailoredResume {
  const tailored = cloneResume(resume);
  const domain = detectJdDomain(jdText);

  tailored.experience = tailored.experience.filter(
    (r) => (r.company || r.dates) && r.title && r.bullets.length > 0,
  );

  rebuildSkillsFromJd(tailored, ats, jdText);
  rewriteSummary(tailored, ats, jdText, domain);
  remapRoleTitles(tailored, jdText, domain);
  reshapeExperienceTimeline(tailored, jdText);
  rewriteBulletsFromJd(tailored, ats, jdText);
  alignOtherSections(tailored, ats);

  tailored.notes.push(
    `Full JD redesign complete (domain hint: ${domain}). Companies/education kept; titles, bullets, skills, summary updated from the job description.`,
  );

  return tailored;
}
