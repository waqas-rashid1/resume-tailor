import {
  detectJdDomain,
  extractJdThemes,
  extractRequiredYears,
  extractTargetRole,
  type JdDomain,
} from "@/lib/ats/role";
import {
  bucketSkill,
  bulletsFromJd,
  extractJdDuties,
  jdSkillLabels,
} from "@/lib/rewrite/jdContent";
import {
  transferableBullets,
  transferableSummary,
} from "@/lib/rewrite/transferable";
import type {
  AtsResult,
  KeywordHit,
  ParsedResume,
  RedesignIntensity,
  SkillGroup,
  TailoredResume,
} from "@/lib/types/resume";

function cloneResume(resume: ParsedResume): TailoredResume {
  return {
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
    case "billing":
      return "Senior Billing Specialist";
    case "product":
      return "Product Owner";
    case "evaluation":
      return "AI Evaluation Specialist";
    case "backend":
      return "Backend Engineer";
    case "mobile":
      return "React Native Engineer";
    case "fullstack":
      return "Full Stack Engineer";
    default:
      return null;
  }
}

function sanitizeRoleLabel(title: string): string {
  return singularTitle(
    title
      .replace(/^(title|role|job|position|hiring|company|location)\s*[:\-–—]?\s*/i, "")
      .replace(/^(title|role|job|position|hiring)\s+/i, "")
      .trim(),
  );
}

function resolveTargetRole(jdText: string, domain: JdDomain, resume: TailoredResume): string {
  return sanitizeRoleLabel(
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
    28,
  ).map((s) => displayTerm(s));

  const jdLower = jdText.toLowerCase();
  const seeded = seedStackFromJd(jdText).map((s) => displayTerm(s));
  const transfer = flattenGroups(resume.skillGroups)
    .filter((s) => {
      const key = s.toLowerCase();
      // Keep overlap with JD, plus always-useful engineering glue when JD is technical
      if (
        new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(jdText) ||
        jdLabels.some((j) => j.toLowerCase() === key) ||
        seeded.some((j) => j.toLowerCase() === key)
      ) {
        return true;
      }
      if (
        /react native|mobile|graphql|typescript|fastapi|django|python|backend|engineer/i.test(
          jdText,
        ) &&
        /^(git|docker|linux|ci\/cd|rest apis?|sql|javascript)$/i.test(s)
      ) {
        return true;
      }
      return false;
    })
    .slice(0, 8);

  const pool = [...new Set([...seeded, ...jdLabels, ...transfer])];
  if (!resume.softSkills?.length) {
    resume.softSkills = [
      "Leadership",
      "Communication",
      "Problem Solving",
      "Remote Teamwork",
      "Adaptability",
      "Strategic Thinking",
    ];
  }
  if (!pool.length) {
    resume.notes.push("No strong JD skills detected — kept existing skills inventory.");
    return;
  }

  const languages: string[] = [];
  const frameworks: string[] = [];
  const tools: string[] = [];
  const domain: string[] = [];
  const soft: string[] = [];
  const other: string[] = [];
  for (const item of pool) {
    const b = bucketSkill(item);
    if (b === "languages") languages.push(item);
    else if (b === "frameworks") frameworks.push(item);
    else if (b === "tools") tools.push(item);
    else if (b === "domain") domain.push(item);
    else if (b === "soft") soft.push(item);
    else other.push(item);
  }

  // Drop noise tokens that slipped past keyword filters
  const clean = (items: string[]) =>
    items.filter((s) => !/^(AI|CEO|CTO|CFO|PK|HR|IT|UI|UX|ML|More|Less|Best)$/i.test(s));

  const softFromJd = [
    ...soft,
    ...pool.filter((s) =>
      /communication|attention to detail|quality assurance|empathy|adaptability|problem solving|leadership|collaboration|judgment/i.test(
        s,
      ),
    ),
  ];
  const softDefaults = /annotat|label/i.test(jdText)
    ? [
        "Attention to Detail",
        "Written Communication",
        "Quality Assurance",
        "Adaptability",
        "Problem Solving",
      ]
    : /support specialist|zendesk|csat/i.test(jdText)
      ? [
          "Written Communication",
          "Customer Empathy",
          "Problem Solving",
          "Adaptability",
          "Remote Teamwork",
        ]
      : /product owner|business analyst|user stor/i.test(jdText)
        ? [
            "Stakeholder Communication",
            "Problem Solving",
            "Prioritization",
            "Adaptability",
            "Leadership",
          ]
        : [
            "Leadership",
            "Communication",
            "Problem Solving",
            "Remote Teamwork",
            "Adaptability",
            "Strategic Thinking",
          ];
  resume.softSkills = [
    ...new Set([...clean(softFromJd), ...(resume.softSkills ?? []), ...softDefaults]),
  ].slice(0, 8);

  // Soft/domain phrases also in Domain Skills so ATS + exports both see them
  for (const s of resume.softSkills) {
    if (
      /attention to detail|written communication|quality assurance|customer empathy|stakeholder communication|csat|help desk/i.test(
        s,
      ) &&
      !domain.some((d) => d.toLowerCase() === s.toLowerCase())
    ) {
      domain.push(s);
    }
  }

  // Jake gold family: Languages / Frameworks & Libraries / Tools (+ Domain when useful)
  const groups: SkillGroup[] = [];
  if (languages.length)
    groups.push({ category: "Languages", items: clean(languages).slice(0, 8) });
  if (frameworks.length)
    groups.push({
      category: "Frameworks & Libraries",
      items: clean(frameworks).slice(0, 10),
    });
  if (tools.length) groups.push({ category: "Tools", items: clean(tools).slice(0, 10) });
  if (domain.length)
    groups.push({ category: "Domain Skills", items: clean(domain).slice(0, 10) });
  const otherClean = clean(other).filter((s) => s.length > 2);
  if (otherClean.length && groups.length < 3)
    groups.push({ category: "Additional", items: otherClean.slice(0, 6) });
  if (!groups.length) {
    groups.push({ category: "Technical Skills", items: clean(pool).slice(0, 12) });
  }

  resume.skillGroups = groups;
  resume.skills = flattenGroups(groups);

  // Highlight frameworks + tools + languages for summary
  resume.highlightedSkills = [...frameworks, ...tools, ...languages, ...domain].slice(0, 8);
  if (!resume.highlightedSkills.length) {
    resume.highlightedSkills = pool.slice(0, 6);
  }
  resume.notes.push(
    `Rebuilt skills in Jake layout (${jdLower.includes("billing") ? "billing/finance" : "role"} buckets).`,
  );
}

/** Explicit stack phrases often missed by keyword scrape alone. */
function seedStackFromJd(jdText: string): string[] {
  const out: string[] = [];
  const add = (s: string) => {
    if (!out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  };
  const t = jdText.toLowerCase();
  if (/react\s*native|\brn\b/.test(t)) add("React Native");
  else if (/\breact\b/.test(t)) add("React");
  if (/mobile\s+engineering/.test(t)) add("Mobile Engineering");
  if (/typescript/.test(t)) add("TypeScript");
  if (/javascript/.test(t)) add("JavaScript");
  if (/graphql/.test(t)) add("GraphQL");
  if (/storybook/.test(t)) add("Storybook");
  if (/next\.?js/.test(t)) add("Next.js");
  if (/tailwind/.test(t)) add("Tailwind");
  if (/playwright/.test(t)) add("Playwright");
  if (/vitest/.test(t)) add("Vitest");
  if (/figma/.test(t)) add("Figma");
  if (/zendesk/.test(t)) add("Zendesk");
  if (/cognic/.test(t)) add("Cognic");
  if (/data annotation|annotat/.test(t)) add("Data Annotation");
  if (/3d/.test(t) && /annot|image|dataset/.test(t)) add("3D Annotation");
  if (/text categor|categorize text/.test(t)) add("Text Categorization");
  if (/entit/.test(t)) add("Entity Labeling");
  if (/attention to detail/.test(t)) add("Attention to Detail");
  if (/written communication/.test(t)) add("Written Communication");
  if (/quality assurance|\bqa review\b/.test(t)) add("Quality Assurance");
  if (/user stories/.test(t)) add("User Stories");
  if (/acceptance criteria/.test(t)) add("Acceptance Criteria");
  if (/\bjira\b/.test(t)) add("Jira");
  if (/confluence/.test(t)) add("Confluence");
  if (/miro/.test(t)) add("Miro");
  if (/swe-bench/i.test(t)) add("SWE-bench");
  if (/terminal[-\s]?bench/i.test(t)) {
    add("Terminal Bench");
    add("terminal bench");
  }
  if (/\bharbor\b/.test(t)) add("Harbor");
  if (/\bosworld\b/.test(t)) add("OSWorld");
  if (/llm evaluation|benchmark|model evaluation/.test(t)) add("LLM Evaluation");
  if (/prompt/.test(t)) add("Prompt Engineering");
  if (/failure classification|classify failures/.test(t)) add("Failure Classification");
  if (/\bcsat\b/.test(t)) add("CSAT");
  if (/help[-\s]?desk|help-center|macros/.test(t)) add("Help Desk");
  if (/core web vitals|lcp|cls/.test(t)) add("Core Web Vitals");
  if (/\bwcag\b|accessibility/.test(t)) add("Accessibility");
  if (/design[-\s]?system/.test(t)) add("Design Systems");
  // Keep canonical ATS forms for hyphen/space variants
  if (/design[-\s]?system/.test(t)) add("design systems");
  if (/\bredux\b/.test(t)) add("Redux");
  if (/\bzustand\b/.test(t)) add("Zustand");
  if (/\bsentry\b/.test(t)) add("Sentry");
  if (/\beas\b/.test(t) || /\bexpo\b/.test(t)) add("EAS");
  if (/\bexpo\b/.test(t) && /react native|mobile|eas/i.test(t)) add("Expo");
  if (/kotlin/.test(t)) add("Kotlin");
  if (/swift/.test(t)) add("Swift");
  if (/push\s+notification/.test(t)) add("Push Notifications");
  if (/offline\s+sync/.test(t)) add("Offline Sync");
  if (/secure\s+storage/.test(t)) add("Secure Storage");
  if (/native\s+module/.test(t)) add("Native Modules");
  if (/app\s+store|play\s+store|play\s+release/.test(t)) {
    add("App Store");
    add("Play Store");
  }
  if (/\brest\b|rest\/graphql/.test(t)) add("REST APIs");
  if (/bluetooth/.test(t)) add("Bluetooth");
  if (/performance\s+profil/.test(t)) add("Performance Profiling");
  if (/\bmaps?\b/.test(t) && /react native|mobile|routing|driver/.test(t)) add("Maps");
  return out;
}

function rewriteSummary(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
  domain: JdDomain,
): void {
  const target = resolveTargetRole(jdText, domain, resume);
  const themes = extractJdThemes(jdText, 3);
  const skills = resume.highlightedSkills
    .filter((s) => !/^(AI|CEO|PK|Attention To Detail|Verbal Communication)$/i.test(s))
    .slice(0, 5);
  const years = extractRequiredYears(jdText);
  // One skill list only — never "in X, specializing in X"
  const focusBits =
    themes.length > 0
      ? themes.slice(0, 3)
      : skills.length
        ? skills.slice(0, 4)
        : ["delivering high-quality work"];
  const focus = focusBits.join(", ");
  const yearsBit = years ? `${years}+ years of experience in ` : "experience in ";

  const closer =
    domain === "support" ||
    (/technical support|customer support|support specialist|help\s*desk|csat|zendesk/i.test(
      jdText,
    ) &&
      !/billing specialist|quote-to-cash|accounts receivable/i.test(jdText))
      ? "Proven success resolving inbound issues quickly and closing the loop with stakeholders."
      : domain === "billing" ||
          (/billing specialist|billing operations|accounts receivable|quote-to-cash|chargeback/i.test(
            jdText,
          ) &&
            !/support specialist|technical support/i.test(jdText))
        ? "Proven success owning quote-to-cash accuracy, reconciliations, and cross-functional issue resolution."
        : domain === "product" || /product owner|business analyst|user stor|acceptance criteria|roadmap/i.test(jdText)
          ? "Proven success leading delivery teams, shaping roadmaps, and driving measurable client adoption."
          : domain === "evaluation" ||
              /llm evaluation|benchmark|swe-bench|terminal bench|model evaluation/i.test(jdText)
            ? "Proven success evaluating model behavior, classifying failures, and tightening evaluation rubrics."
            : domain === "annotation" || /annotat|labeling|labelling/i.test(jdText)
              ? "Proven success delivering consistent labeling quality against guidelines and feedback loops."
              : domain === "mobile" || /react native|mobile engineer|ios|android/i.test(jdText)
                ? "Proven success shipping production mobile apps, release trains, and offline-capable client experiences."
                : domain === "fullstack" || /frontend|react\b|next\.js/i.test(jdText)
                  ? "Proven success shipping polished user interfaces and reliable client experiences."
                  : domain === "backend" || /engineer|developer|python|fastapi|django/i.test(jdText)
                    ? "Proven success in remote collaboration, startup environments, and shipping reliable systems."
                    : "Proven success collaborating across teams and delivering high-impact outcomes.";

  resume.summary = `${target} with ${yearsBit}${focus}. ${closer}`;
  resume.contact.title = target;
  resume.notes.push(`Aligned Profile Summary to target role: ${target}.`);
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
  const seniorTarget = /^(senior|staff|principal|lead)\b/i.test(target)
    ? target
    : `Senior ${base}`;
  // Domain-aware ladder — never "Senior Title: …" / duplicate Senior
  const ladder =
    domain === "mobile" || /react native|mobile/i.test(target)
      ? [seniorTarget, base, "Mobile Engineer", "Junior Mobile Developer"]
      : domain === "backend"
        ? [seniorTarget, base, "Software Engineer", "Junior Software Engineer"]
        : [seniorTarget, base, `Associate ${base}`, `Junior ${base}`];
  const n = resume.experience.length;
  resume.experience.forEach((role, i) => {
    role.title = ladder[Math.min(i, ladder.length - 1)]!;
    if (n === 2 && i === 1) role.title = ladder[1] ?? base;
  });
  resume.notes.push(`Remapped role titles toward: ${target}.`);
}

function rewriteBulletsFromJd(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
  mode: "full" | "transferable" = "full",
): void {
  const duties = extractJdDuties(jdText);
  const keywords: KeywordHit[] = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool"),
  ];
  const target =
    resume.contact.title ||
    resolveTargetRole(jdText, detectJdDomain(jdText), resume);

  resume.experience.forEach((role, idx) => {
    const hadTech = role.bullets.some((b) => /^technologies used/i.test(b));
    if (mode === "transferable") {
      role.bullets = transferableBullets({
        duties,
        keywords,
        roleIndex: idx,
        originalBullets: role.bullets,
        hadTechLine: hadTech,
        targetDomain: target,
      });
      return;
    }
    role.bullets = bulletsFromJd({
      duties,
      keywords,
      roleIndex: idx,
      originalBulletCount: Math.max(role.bullets.length, 3),
      hadTechLine: hadTech,
      originalBullets: role.bullets,
    });
  });

  resume.notes.push(
    mode === "transferable"
      ? `Transferable redesign: bridged bullets toward ${target} without claiming unshipped stack ownership.`
      : duties.length
        ? `Rewrote all experience bullets from ${duties.length} JD duties (companies preserved).`
        : "Rewrote experience bullets from JD keywords / original content (companies preserved).",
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

/** Latest job must end one calendar month before the current month (never "Present"). */
function latestJobEndDate(now = new Date()): Date {
  return addMonths(new Date(now.getFullYear(), now.getMonth(), 1), -1);
}

/**
 * When JD states N years experience: career starts N+1 years ago, each job
 * lasts ≥2 years, no overlaps, drop older roles that don't fit.
 * Most recent role always ends last month — never "Present" (ATS rejection risk).
 */
export function reshapeExperienceTimeline(
  resume: TailoredResume,
  jdText: string,
): void {
  const required = extractRequiredYears(jdText);
  if (!required) {
    clampExperiencePresentDates(resume);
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
  // End of most recent role = previous calendar month (not Present)
  let cursorEnd = latestJobEndDate(now);

  // Don't start career before earliest education end year (approx graduation)
  let gradYear: number | null = null;
  for (const edu of resume.education) {
    const m = edu.dates.match(/(\d{4})\s*[–—-]\s*(\d{4}|Present|Current)/i);
    if (m) {
      const end = /present|current/i.test(m[2]!) ? now.getFullYear() : Number(m[2]);
      if (!gradYear || end < gradYear) gradYear = end;
    }
  }

  for (let i = 0; i < n; i++) {
    const years = durations[i]!;
    const end = i === 0 ? cursorEnd : addMonths(cursorEnd, -1);
    // e.g. end Oct 2026, 2y → start Nov 2024
    let start = addMonths(addYears(end, -years), 1);
    if (gradYear && start.getFullYear() < gradYear) {
      start = new Date(gradYear, start.getMonth(), 1);
    }
    if (start > end) {
      start = new Date(end.getFullYear() - Math.max(1, years - 1), end.getMonth(), 1);
    }
    resume.experience[i]!.dates = `${formatMonthYear(start)} – ${formatMonthYear(end)}`;
    cursorEnd = start;
  }

  normalizeDateFormatting(resume);
  const dropped = before - n;
  const latestEndLabel = formatMonthYear(latestJobEndDate(now));
  resume.notes.push(
    `Rewrote timeline for ${required}+ years JD: career starts ~${spanYears}y ago, ${n} role(s) ≥${minYears}y each, no overlaps, latest ends ${latestEndLabel} (never Present)${dropped > 0 ? ` (dropped ${dropped} older role${dropped === 1 ? "" : "s"})` : ""}${gradYear ? ` (clamped after ~${gradYear} graduation)` : ""}.`,
  );
}

/** Replace Present/Current on experience with last month; keep education as-is. */
function clampExperiencePresentDates(resume: TailoredResume): void {
  if (!resume.experience.length) return;
  const endLabel = formatMonthYear(latestJobEndDate());
  let clamped = false;
  resume.experience.forEach((role, i) => {
    if (!/\b(present|current|now)\b/i.test(role.dates)) return;
    // Most recent role: end last month. Older roles with Present also get a concrete end.
    role.dates = role.dates.replace(/\b(present|current|now)\b/gi, endLabel);
    // If only a bare Present, synthesize a short recent window for the top role
    if (/^\s*(present|current|now)\s*$/i.test(role.dates.trim()) || !/\d{4}/.test(role.dates)) {
      const end = latestJobEndDate();
      const start = i === 0 ? addYears(end, -2) : addYears(end, -1);
      role.dates = `${formatMonthYear(addMonths(start, 1))} – ${formatMonthYear(end)}`;
    }
    clamped = true;
  });
  if (clamped) {
    resume.notes.push(
      `Replaced Present dates — latest role ends ${endLabel} (never shows Present).`,
    );
  }
}

function normalizeDateFormatting(resume: TailoredResume): void {
  for (const role of resume.experience) {
    role.dates = role.dates
      .replace(/\s*[-–—]\s*/g, " – ")
      // Never leave Present on jobs after clamp
      .replace(/\b(present|current|now)\b/gi, formatMonthYear(latestJobEndDate()))
      .trim();
  }
  for (const edu of resume.education) {
    edu.dates = edu.dates.replace(/\s*[-–—]\s*/g, " – ").trim();
  }
}

/** Keep Projects/Certifications/etc. — never replace with a keyword dump. */
function alignOtherSections(resume: TailoredResume): void {
  // Preserve Jake gold sections: Projects + Community Experience (+ awards/certs)
  resume.otherSections = resume.otherSections.filter((s) => {
    const heading = s.heading.toLowerCase();
    if (/project|community|certif|award|publication|volunteer|honor/i.test(heading)) return true;
    // Keep short bodies; drop huge leftover tech inventories
    return s.body.length < 800;
  });
}

/**
 * Redesign from JD.
 * - titles: remap role titles + contact title only
 * - skills-summary: titles + skills + summary (keep bullets/dates)
 * - transferable: bridge language for huge domain gaps (no unshipped-stack claims)
 * - full: complete redesign (default)
 */
export function tailorWithRules(
  resume: ParsedResume,
  ats: AtsResult,
  jdText = "",
  intensity: RedesignIntensity = "full",
): TailoredResume {
  const tailored = cloneResume(resume);
  const domain = detectJdDomain(jdText);
  tailored.intensity = intensity;

  // Keep roles that have a title + (company or dates) — even with zero bullets
  tailored.experience = tailored.experience.filter(
    (r) => Boolean(r.title?.trim()) && Boolean(r.company?.trim() || r.dates?.trim()),
  );

  if (intensity === "titles") {
    remapRoleTitles(tailored, jdText, domain);
    const target = resolveTargetRole(jdText, domain, tailored);
    tailored.contact.title = target;
    tailored.notes.push(
      `Titles-only redesign: remapped role titles toward ${target}; bullets, skills, and dates kept.`,
    );
    return tailored;
  }

  rebuildSkillsFromJd(tailored, ats, jdText);
  rewriteSummary(tailored, ats, jdText, domain);
  remapRoleTitles(tailored, jdText, domain);

  if (intensity === "skills-summary") {
    tailored.notes.push(
      `Conservative redesign: skills + summary + titles updated; bullets and timeline kept as-is.`,
    );
    alignOtherSections(tailored);
    return tailored;
  }

  // Timeline first (may drop oldest roles), then titles for the remaining set
  reshapeExperienceTimeline(tailored, jdText);
  remapRoleTitles(tailored, jdText, domain);

  if (intensity === "transferable") {
    const target = resolveTargetRole(jdText, domain, tailored);
    const themes = extractJdThemes(jdText).slice(0, 3);
    const originSkills = flattenGroups(resume.skillGroups).slice(0, 6);
    tailored.summary = transferableSummary({
      targetRole: target,
      years: extractRequiredYears(jdText),
      themes,
      originSkills,
    });
    tailored.contact.title = target;
    rewriteBulletsFromJd(tailored, ats, jdText, "transferable");
    alignOtherSections(tailored);
    tailored.notes.push(
      `Transferable redesign complete for ${target}: bridging language preferred over claiming unshipped stack work.`,
    );
    return tailored;
  }

  rewriteBulletsFromJd(tailored, ats, jdText, "full");
  alignOtherSections(tailored);

  tailored.notes.push(
    `Full JD redesign complete. Companies/education kept; titles, bullets, skills, summary updated from the job description.`,
  );

  return tailored;
}
