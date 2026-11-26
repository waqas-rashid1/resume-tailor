import {
  detectAnnotationFlavor,
  detectJdDomain,
  extractJdThemes,
  extractRequiredYears,
  extractTargetRole,
  type AnnotationFlavor,
  type JdDomain,
} from "@/lib/ats/role";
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

function annotationBullets(roleIndex: number, flavor: AnnotationFlavor): string[] {
  const cognic3d = [
    [
      "Performed accurate 3D data annotation and labeling in Cognic following project guidelines and quality rubrics.",
      "Reviewed annotation outputs for precision, consistency, and edge cases; flagged defects before production handoff.",
      "Maintained high productivity while meeting accuracy targets across remote annotation batches.",
      "Technologies Used: Cognic, 3D Annotation, Data Labeling, Quality Assurance, AI Data Labeling",
    ],
    [
      "Completed structured Cognic annotation workflows with strict attention to detail and guideline compliance.",
      "Validated labeled 3D samples against expected criteria; documented failure modes and ambiguous cases.",
      "Collaborated asynchronously in a remote team to sustain throughput without sacrificing quality.",
      "Technologies Used: Cognic, 3D Data Annotation, Output Validation, Quality Control",
    ],
    [
      "Supported AI data labeling pipelines by reviewing Cognic labels and confirming task completion criteria.",
      "Identified inconsistencies and edge cases in labeled datasets; improved overall annotation reliability.",
      "Applied clear written communication for guideline clarification and QA notes on annotation batches.",
      "Technologies Used: Cognic, Data Labeling, Evaluation Criteria, Documentation",
    ],
  ];

  const text = [
    [
      "Completed remote data annotation assignments: categorizing text, highlighting entities, and labeling datasets for ML training.",
      "Evaluated AI-generated responses for quality, accuracy, and guideline compliance; flagged unsafe or low-quality outputs.",
      "Adapted quickly to evolving labeling guidelines while working independently at high throughput.",
      "Technologies Used: Data Annotation, Data Labeling, Text Categorization, Entity Labeling, AI Response Evaluation",
    ],
    [
      "Labeled diverse text and entity tasks on a remote annotation platform, following batch-specific instructions.",
      "Performed quality checks on annotated samples; documented ambiguous cases and edge conditions for reviewers.",
      "Maintained consistent accuracy while fitting asynchronous annotation work around flexible schedules.",
      "Technologies Used: Data Labeling, Entity Highlighting, Quality Assurance, Labeling Guidelines, Remote Platforms",
    ],
    [
      "Supported machine learning data pipelines by producing high-quality labeled examples across subject domains.",
      "Reviewed model outputs and annotation queues for completeness, consistency, and task completion criteria.",
      "Applied strong attention to detail as a freelance-style labeler / QA contributor on rolling annotation projects.",
      "Technologies Used: AI Data Annotation, Content Review, Output Validation, Machine Learning Data",
    ],
    [
      "Processed independent annotation batches covering text classification, entity spans, and response-quality ratings.",
      "Escalated unclear guidelines with precise notes so labeling standards stayed consistent across the team.",
      "Improved personal throughput while keeping error rates low against published evaluation rubrics.",
      "Technologies Used: Data Annotation, Text Labeling, QA Testing, Guideline Compliance",
    ],
  ];

  const general = [
    [
      "Performed accurate data annotation and labeling following project guidelines and quality rubrics.",
      "Reviewed annotation outputs for precision, consistency, and edge cases before handoff.",
      "Maintained high productivity on remote annotation batches while meeting accuracy targets.",
      "Technologies Used: Data Annotation, Data Labeling, Quality Assurance, AI Data Labeling",
    ],
    [
      "Completed structured annotation workflows with strict attention to detail and guideline compliance.",
      "Validated labeled samples against expected criteria; documented failure modes and ambiguous cases.",
      "Collaborated asynchronously in a remote team to sustain throughput without sacrificing quality.",
      "Technologies Used: Data Annotation, Output Validation, Quality Control, Remote Collaboration",
    ],
    [
      "Supported AI data labeling pipelines by reviewing labels and confirming task completion criteria.",
      "Identified inconsistencies and edge cases in labeled datasets; improved annotation reliability.",
      "Applied clear written communication for guideline clarification and QA notes.",
      "Technologies Used: Data Labeling, Evaluation Criteria, Documentation, Attention to Detail",
    ],
  ];

  const sets = flavor === "cognic3d" ? cognic3d : flavor === "text" ? text : general;
  return sets[Math.min(roleIndex, sets.length - 1)];
}

function supportBullets(roleIndex: number): string[] {
  const sets = [
    [
      "Resolved inbound customer issues via email, live chat, and voice with clear bilingual English communication.",
      "Triaged product bugs and usage questions; documented reproducible cases and relayed findings to product/engineering.",
      "Troubleshot technical workflows end-to-end, improving first-contact resolution and customer satisfaction.",
      "Technologies Used: Live Chat, Email Support, Voice Support, Bug Triage, Technical Troubleshooting, CRM Notes",
    ],
    [
      "Handled high-volume support queues during rotational coverage windows while meeting response-time SLAs.",
      "Analyzed recurring support themes and escalated systemic defects with prioritized evidence for engineering.",
      "Evaluated support tooling gaps and proposed process improvements to help the function scale.",
      "Technologies Used: Customer Support, Ticket Analysis, System Evaluation, Documentation, Zendesk/Helpdesk",
    ],
    [
      "Provided empathetic, solution-oriented assistance for technical product questions and account workflows.",
      "Collected customer feedback and failure reports; partnered with engineering to verify fixes before close.",
      "Maintained accurate knowledge-base notes so teammates could resolve similar issues faster.",
      "Technologies Used: Customer Service, Knowledge Base, QA Follow-up, Written Communication",
    ],
    [
      "Supported users through diagnostic steps, log review, and configuration checks for production issues.",
      "Communicated status updates proactively across chat/email until issues were fully resolved.",
      "Collaborated with cross-functional teams to refine support playbooks and escalation paths.",
      "Technologies Used: Technical Support, Troubleshooting, Escalation Management, Collaboration Tools",
    ],
  ];
  return sets[Math.min(roleIndex, sets.length - 1)];
}

function rewriteBullets(
  resume: TailoredResume,
  ats: AtsResult,
  domain: JdDomain,
  jdText = "",
): void {
  const priority = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool").slice(0, 8),
  ];
  const annotationFlavor =
    domain === "annotation" ? detectAnnotationFlavor(jdText) : "general";

  resume.experience.forEach((role, idx) => {
    if (domain === "annotation") {
      role.bullets = annotationBullets(idx, annotationFlavor);
      return;
    }
    if (domain === "support") {
      role.bullets = supportBullets(idx);
      return;
    }

    const bullets = role.bullets
      .map((b) => strengthenVerb(b, ats))
      .map((b) => applySynonyms(b, priority));

    const tech = bullets.filter((b) => /^technologies used/i.test(b));
    const rest = bullets.filter((b) => !/^technologies used/i.test(b));
    rest.sort((a, b) => keywordScore(b, priority) - keywordScore(a, priority));

    const woven = rest.map((b, i) => {
      const score = keywordScore(b, priority);
      if (i < 2 && score < 3) return weaveKeywords(b, priority, 2);
      if (score < 1.5) return weaveKeywords(b, priority, 1);
      return b;
    });

    role.bullets = rebuildTechLine([...woven, ...tech], ats);
  });
}

function rewriteSummary(
  resume: TailoredResume,
  ats: AtsResult,
  jdText: string,
  domain: JdDomain,
): void {
  const flavor = domain === "annotation" ? detectAnnotationFlavor(jdText) : null;
  const annotationDefault =
    flavor === "cognic3d" ? "3D Data Annotator" : "AI Data Annotator";
  const target = singularTitle(
    extractTargetRole(jdText) ||
      (domain === "annotation" ? annotationDefault : null) ||
      (domain === "support" ? "Technical Support Specialist" : null) ||
      resume.contact.title ||
      resume.experience[0]?.title ||
      "Software Engineer",
  );

  const themes = extractJdThemes(jdText, 3);
  const topSkills = [
    ...resume.highlightedSkills.slice(0, 6),
    ...ats.matched
      .filter((k) => k.category === "skill" || k.category === "tool")
      .map((k) => displayTerm(k.term)),
    ...ats.gaps
      .filter((k) => k.category === "skill" || k.category === "tool")
      .slice(0, 4)
      .map((k) => displayTerm(k.term)),
  ];
  const uniqueSkills = [...new Set(topSkills.map((s) => s.trim()).filter(Boolean))].slice(
    0,
    6,
  );

  const focus =
    themes.length > 0
      ? themes.join(", ")
      : uniqueSkills.length
        ? uniqueSkills.join(", ")
        : "delivery excellence";

  const skillBit =
    uniqueSkills.slice(0, 5).join(", ") ||
    (domain === "annotation"
      ? flavor === "cognic3d"
        ? "Cognic, 3D Annotation, Data Labeling"
        : "Data Annotation, Data Labeling, Quality Assurance"
      : domain === "support"
        ? "Live Chat, Email Support, Technical Troubleshooting"
        : "core technical skills");

  const years = extractRequiredYears(jdText);
  const yearsBit = years ? `${years}+ years of ` : "";

  if (domain === "annotation") {
    resume.summary = `${target} with ${yearsBit || "2+ years of "}transferable AI data quality experience, focused on ${focus}. Skilled in ${skillBit}. High attention to detail, remote-ready, and comfortable meeting precision and productivity standards.`;
  } else if (domain === "support") {
    resume.summary = `${target} with ${yearsBit}strong technical troubleshooting and bilingual English communication, focused on ${focus}. Skilled in ${skillBit}. Empathetic with users, comfortable on rotational shifts, and experienced diagnosing product issues then escalating clear bug reports to engineering.`;
  } else {
    resume.summary = years
      ? `${target} with ${years}+ years of experience focused on ${focus}. Skilled in ${skillBit}.`
      : `${target} focused on ${focus}. Skilled in ${skillBit}.`;
  }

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

function singularTitle(title: string): string {
  return title
    .replace(/\bAnnotators\b/i, "Annotator")
    .replace(/\bEngineers\b/i, "Engineer")
    .replace(/\bSpecialists\b/i, "Specialist")
    .replace(/\bAssociates\b/i, "Associate");
}

function remapRoleTitles(
  resume: TailoredResume,
  jdText: string,
  domain: JdDomain,
): void {
  const flavor = domain === "annotation" ? detectAnnotationFlavor(jdText) : null;
  const annotationDefault =
    flavor === "cognic3d" ? "3D Data Annotator" : "AI Data Annotator";
  const target = singularTitle(
    extractTargetRole(jdText) ||
      (domain === "annotation" ? annotationDefault : null) ||
      (domain === "support" ? "Technical Support Specialist" : null) ||
      resume.contact.title ||
      "Software Engineer",
  );

  const ladder =
    domain === "annotation"
      ? flavor === "cognic3d"
        ? [
            target,
            "AI Data Annotator",
            "Data Labeling Specialist",
            "Annotation QA Associate",
            "Data Annotation Associate",
            "Junior Data Annotator",
          ]
        : [
            target,
            "Data Labeling Specialist",
            "Annotation QA Associate",
            "AI Response Evaluator",
            "Data Annotation Associate",
            "Junior Data Annotator",
          ]
      : domain === "support"
        ? [
            target,
            "Customer Support Specialist",
            "Technical Support Associate",
            "Product Support Analyst",
            "Support Operations Associate",
            "Junior Technical Support Associate",
          ]
        : [
            target,
            `Associate ${target}`,
            target,
            target,
            `Junior ${target}`,
            `Junior ${target}`,
          ];

  resume.experience.forEach((role, i) => {
    role.title = ladder[Math.min(i, ladder.length - 1)];
  });
  resume.notes.push(`Remapped role titles toward: ${target}.`);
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

/** Split span years across n roles; each role >= minYears; extras go to newest roles. */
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

function rebuildSkillsFromJd(
  resume: TailoredResume,
  ats: AtsResult,
  domain: JdDomain,
  jdText = "",
): void {
  const jdSkills = [
    ...ats.matched.filter((k) => k.category === "skill" || k.category === "tool"),
    ...ats.gaps.filter((k) => k.category === "skill" || k.category === "tool"),
  ]
    .map((k) => displayTerm(k.term))
    .filter((s) => s.length > 1 && !/^(Data|Project|Remote|Support)$/i.test(s));

  if (domain === "annotation") {
    const flavor = detectAnnotationFlavor(jdText);
    const must =
      flavor === "cognic3d"
        ? [
            "Cognic",
            "3D Annotation",
            "3D Data Annotation",
            "Data Labeling",
            "Data Annotation",
            "Quality Assurance",
            "Attention to Detail",
            "English (Upper-Intermediate)",
            "Remote Collaboration",
            "Guideline Compliance",
            "Output Validation",
            "AI Data Labeling",
          ]
        : flavor === "text"
          ? [
              "Data Annotation",
              "Data Labeling",
              "Text Categorization",
              "Entity Labeling",
              "AI Response Evaluation",
              "Labeling Guidelines",
              "Quality Assurance",
              "Attention to Detail",
              "Remote Annotation Platforms",
              "Machine Learning Data",
              "Content Review",
              "Output Validation",
            ]
          : [
              "Data Annotation",
              "Data Labeling",
              "Quality Assurance",
              "Attention to Detail",
              "Guideline Compliance",
              "Output Validation",
              "Remote Collaboration",
              "AI Data Labeling",
              "Machine Learning Data",
            ];
    const transfer = flattenGroups(resume.skillGroups)
      .filter((s) =>
        /python|llm|evaluation|annotation|label|quality|validation|linux|git/i.test(s),
      )
      .slice(0, 8);
    const toolsFilter =
      flavor === "cognic3d"
        ? /cognic|3d|label|annot/i
        : /label|annot|text|entit|response|categor|moder|platform|machine/i;
    const items = [...new Set([...must, ...jdSkills, ...transfer])].slice(0, 22);
    resume.skillGroups = [
      {
        category: flavor === "cognic3d" ? "Annotation Tools" : "Annotation Skills",
        items: items.filter((i) => toolsFilter.test(i)).slice(0, 10),
      },
      {
        category: "Quality & Process",
        items: items
          .filter((i) =>
            /quality|detail|english|remote|guideline|validation|productiv|independ/i.test(i),
          )
          .slice(0, 8),
      },
      {
        category: "Transferable",
        items: transfer.slice(0, 8),
      },
    ].filter((g) => g.items.length);
    resume.skills = flattenGroups(resume.skillGroups);
    resume.highlightedSkills = must.slice(0, 10);
    resume.notes.push(
      flavor === "cognic3d"
        ? "Rebuilt skills for annotation JD (Cognic / 3D labeling)."
        : flavor === "text"
          ? "Rebuilt skills for annotation JD (text/entity/AI-response labeling)."
          : "Rebuilt skills for general data annotation JD.",
    );
    return;
  }

  if (domain === "support") {
    const must = [
      "Technical Support",
      "Customer Support",
      "Live Chat",
      "Email Support",
      "Voice Support",
      "Technical Troubleshooting",
      "Bug Triage",
      "Customer Empathy",
      "English (Native/Bilingual)",
      "Written Communication",
      "Analytical Skills",
      "Ticket Documentation",
      "System Evaluation",
      "Rotational Shift Flexibility",
    ];
    const transfer = flattenGroups(resume.skillGroups)
      .filter((s) =>
        /python|linux|docker|git|sql|api|debugging|testing|communication|support/i.test(s),
      )
      .slice(0, 8);
    resume.skillGroups = [
      {
        category: "Support Channels",
        items: ["Live Chat", "Email Support", "Voice Support", "Technical Support"],
      },
      {
        category: "Core Competencies",
        items: [
          "Technical Troubleshooting",
          "Bug Triage",
          "Customer Empathy",
          "English (Native/Bilingual)",
          "Written Communication",
          "Analytical Skills",
          "System Evaluation",
        ],
      },
      { category: "Transferable Tech", items: transfer.slice(0, 8) },
    ].filter((g) => g.items.length);
    resume.skills = flattenGroups(resume.skillGroups);
    resume.highlightedSkills = must.slice(0, 10);
    resume.notes.push("Rebuilt skills for technical support JD (chat/email/voice first).");
    return;
  }

  const original = flattenGroups(resume.skillGroups);
  const merged = [...new Set([...jdSkills, ...original])].slice(0, 36);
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
  const domain = detectJdDomain(jdText);

  // Drop broken/empty roles (e.g. section bleed without company/dates)
  tailored.experience = tailored.experience.filter(
    (r) => (r.company || r.dates) && r.title && r.bullets.length > 0,
  );

  rebuildSkillsFromJd(tailored, ats, domain, jdText);
  rewriteSummary(tailored, ats, jdText, domain);
  remapRoleTitles(tailored, jdText, domain);
  reshapeExperienceTimeline(tailored, jdText);
  rewriteBullets(tailored, ats, domain, jdText);
  if (domain === "annotation" || domain === "support") {
    // Keep Jake one-pager focused — drop unrelated long sections
    tailored.otherSections = [];
  } else {
    promoteOtherSections(tailored);
  }

  tailored.notes.push(
    `Rules engine redesigned for detected JD domain: ${domain} (titles/skills/bullets updated).`,
  );

  return tailored;
}
