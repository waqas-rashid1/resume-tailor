import type { KeywordHit } from "@/lib/types/resume";

const STOPWORDS = new Set(
  `
  a an the and or but if in on at to for of with by from as is are was were be been being
  this that these those it its you your we our they their i me my he she his her
  will would should could can may might must shall
  job role position team company work working experience years year
  including include includes required requirements preferred prefer responsibilities
  description about us we are looking seeking candidate applicants apply
  strong ability able using use used based related etc
  well also across new constantly launching providing clients worldwide
  various directions ranging administrative tasks overview project short
  agreement signing training paid successful start production before moving
  live would glad welcome mindy support international company
  schedule format flexible reliable capable smoothly running stable connection
  upper intermediate higher attention detail accuracy proven least
  following guidelines complete program pass internal certification
  maintain assigned key hiring flow test more wide range field best
  physical businesses employees today made while many most some such
  who what how when where why which than then that into through
  accurate issues resolution specialist operations timely manage finance
  motive banner logo back jobs hybrid islamabad lahore pakistan
  ceo cto cfo founder culture career growth diversity workplaces
  `.split(/\s+/).filter(Boolean),
);

/** Never treat these as skills/tools even if capitalized */
const BLOCKED_TOKENS = new Set(
  `
  ceo cto cfo pk us uk uae ai ml hr it ui ux
  motive banner more less better own unlock potential
  monday friday saturday sunday
  senior junior lead staff principal head
  about role title type location contractor remote hybrid
  `.split(/\s+/).filter(Boolean),
);

const SENIORITY = [
  "intern",
  "junior",
  "mid-level",
  "senior",
  "staff",
  "principal",
  "lead",
  "manager",
  "director",
  "head",
];

const VERBS = [
  "build",
  "develop",
  "design",
  "implement",
  "deliver",
  "analyze",
  "evaluate",
  "annotate",
  "label",
  "manage",
  "oversee",
  "reconcile",
  "investigate",
];

/** High-signal multi-word / tool phrases */
const PHRASE_BANK = [
  // Support
  "technical support",
  "customer support",
  "customer service",
  "live chat",
  "voice support",
  "email support",
  "support hotline",
  "technical troubleshooting",
  "bug triage",
  // Soft (kept as soft skills, not tools)
  "written communication",
  "verbal communication",
  "attention to detail",
  "quality assurance",
  // Annotation
  "3d data annotation",
  "3d annotation",
  "data annotation",
  "data labeling",
  "data labelling",
  "ai data labeling",
  "text categorization",
  "entity labeling",
  "ai response evaluation",
  "labeling guidelines",
  "content moderation",
  "computer vision",
  "cognic",
  // AI / eng
  "machine learning",
  "deep learning",
  "natural language processing",
  "large language models",
  "llm evaluation",
  "prompt engineering",
  "rest api",
  "graphql",
  "ci/cd",
  "unit testing",
  "microservices",
  "full stack",
  "react native",
  "mobile engineering",
  "push notifications",
  "offline sync",
  "secure storage",
  "native modules",
  "app store",
  "play store",
  "crash-free sessions",
  "performance profiling",
  "swe-bench",
  "terminal bench",
  "osworld",
  "harbor",
  "failure classification",
  "prompt engineering",
  "help desk",
  "first-response",
  "csat",
  "help-center",
  "design systems",
  "core web vitals",
  "wcag",
  "accessibility",
  "3d annotation",
  "entity labeling",
  "text categorization",
  "node.js",
  "next.js",
  "typescript",
  "javascript",
  "redux",
  "zustand",
  "sentry",
  "expo",
  "eas",
  "kotlin",
  "swift",
  "bluetooth",
  "aws",
  "gcp",
  "azure",
  "kubernetes",
  "docker",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "pytorch",
  "tensorflow",
  "scikit-learn",
  "fastapi",
  "django",
  "flask",
  "python",
  "selenium",
  "pytest",
  "jira",
  "zendesk",
  "salesforce",
  "kafka",
  "terraform",
  "tableau",
  "storybook",
  "jest",
  "cypress",
  "grpc",
  // Billing / finance ops
  "billing operations",
  "accounts receivable",
  "quote to cash",
  "quote-to-cash",
  "invoice generation",
  "chargebacks",
  "payment disputes",
  "account reconciliation",
  "month-end close",
  "general ledger",
  "google sheets",
  "microsoft excel",
  "financial controls",
  "sox",
  "erp",
  "zuora",
  "ach",
  "excel",
  // Product / delivery
  "product owner",
  "business analyst",
  "project management",
  "technical project manager",
  "user stories",
  "acceptance criteria",
  "product roadmap",
  "roadmap",
  "kpi dashboards",
  "stakeholder management",
  "sprint planning",
  "scope management",
  "change management",
  "ai agents",
  "web applications",
  "system design",
  "integrations",
  // Broader roles / stacks
  "kubernetes",
  "terraform",
  "machine learning",
  "data science",
  "scikit-learn",
  "pandas",
  "technical writing",
  "scrum",
  "agile",
  "incident response",
  "vulnerability management",
  "figma",
  "usability testing",
  "design systems",
  "tableau",
  "looker",
  "greenhouse",
  "linkedin recruiter",
  "b2b saas",
  "salesforce crm",
];

/** Short / ambiguous tokens must match as whole words (ACH ≠ each). */
const WORD_BOUNDARY_PHRASES = new Set(
  [
    "ach",
    "sox",
    "erp",
    "go",
    "r",
    "ai",
    "ml",
    "qa",
    "ci/cd",
    "aws",
    "gcp",
    "expo",
    "eas",
    "sql",
  ].map((s) => s.toLowerCase()),
);

function phraseInText(haystack: string, phrase: string): boolean {
  const p = phrase.toLowerCase();
  if (WORD_BOUNDARY_PHRASES.has(p) || p.length <= 3) {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(haystack);
  }
  return haystack.includes(p);
}

const KNOWN_TOOLS = new Set(
  `
  jira zendesk salesforce kafka terraform tableau storybook jest cypress
  cognic harbor docker python fastapi django flask redis mongodb postgresql
  postgres mysql pytorch tensorflow elasticsearch aws gcp azure nginx jenkins
  ansible figma slack labelbox selenium pytest graphql grpc golang spark
  zuora excel erp sox ach netSuite netsuite stripe adyen quickbooks
  redux zustand sentry expo eas kotlin swift typescript javascript
  `.split(/\s+/).filter(Boolean),
);

const SOFT_PHRASES = new Set([
  "written communication",
  "verbal communication",
  "attention to detail",
  "quality assurance",
  "bilingual english",
]);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function addHit(
  map: Map<string, KeywordHit>,
  term: string,
  weight: number,
  category: KeywordHit["category"],
) {
  const key = term.toLowerCase().trim();
  if (!key || BLOCKED_TOKENS.has(key) || STOPWORDS.has(key)) return;
  if (key.length <= 2 && !KNOWN_TOOLS.has(key)) return;
  const existing = map.get(key);
  if (existing) {
    existing.weight = Math.max(existing.weight, weight);
    return;
  }
  map.set(key, { term: key, weight, category });
}

/** Prefer skills/tools section of JD over company fluff. */
function focusSlice(jdText: string): string {
  const parts: string[] = [];
  for (const re of [
    /(?:what you.?ll do|what you will do|responsibilities|key duties)([\s\S]{0,3500}?)(?=\n\s*(?:your background|what you bring|what we offer|who we|requirements|qualifications|benefits|$))/i,
    /(?:your background|what you bring|requirements|qualifications|what we.?re looking for)([\s\S]{0,2500}?)(?=\n\s*(?:what we offer|benefits|equal opportunity|about us|$))/i,
  ]) {
    const m = jdText.match(re);
    if (m?.[1]) parts.push(m[1]);
  }
  return parts.length ? parts.join("\n") : jdText;
}

function scrubNegatedSpans(s: string): string {
  return s
    .replace(
      /(?:what you will not do|you will not do|we do not want|we don't want|do not want|not do\s*\|)[^.!\n|]{0,220}/gi,
      " ",
    )
    .replace(
      /(?:don'?t apply if|different lane|irrelevant|billing specialists? separately|not a billing)[^.!\n]{0,160}/gi,
      " ",
    );
}

export function extractKeywords(jdText: string): KeywordHit[] {
  const scrubbed = scrubNegatedSpans(jdText);
  const focused = scrubNegatedSpans(focusSlice(jdText));
  const text = normalizeText(focused);
  const full = normalizeText(scrubbed);
  const map = new Map<string, KeywordHit>();

  for (const phrase of PHRASE_BANK) {
    if (phraseInText(full, phrase) || phraseInText(text, phrase)) {
      let category: KeywordHit["category"] = "skill";
      if (SOFT_PHRASES.has(phrase)) category = "domain";
      else if (
        KNOWN_TOOLS.has(phrase) ||
        phrase.includes(".") ||
        /excel|sheets|zuora|salesforce|erp|sox|docker|python|aws|jira/.test(phrase)
      )
        category = "tool";
      else if (phrase.split(" ").length > 1) category = "skill";
      // ACH only when positive payment-rail context (not only inside NOT-do lines)
      if (phrase === "ach") {
        const payCtx =
          /\b(ach\s+(return|transfer|payment|debit)|model ach|ach return codes|payment webhooks?)\b/i.test(
            scrubbed,
          );
        if (!payCtx) continue;
      }
      addHit(map, phrase, phrase.includes(" ") ? 4 : 3.2, category);
    }
  }

  // Known tools only from Title Case / ALL CAPS tokens in focused text
  for (const m of focused.matchAll(/\b([A-Z][A-Za-z0-9+]{1,24})\b/g)) {
    const raw = m[1];
    const lower = raw.toLowerCase();
    if (BLOCKED_TOKENS.has(lower) || STOPWORDS.has(lower)) continue;
    if (/[a-z][A-Z]/.test(raw) && !/^gRPC$/i.test(raw)) continue;
    if (!(KNOWN_TOOLS.has(lower) || /^gRPC$/i.test(raw) || /^SOX$|^ACH$|^ERP$/i.test(raw))) {
      continue;
    }
    if (
      lower === "ach" &&
      !/\b(ach\s+(return|transfer|payment|debit)|model ach|ach return codes|payment webhooks?)\b/i.test(
        scrubbed,
      )
    ) {
      continue;
    }
    addHit(map, lower === "golang" ? "go" : lower, 3.8, "tool");
  }

  if (/\bgRPC\b/.test(focused) || /\bgRPC\b/.test(scrubbed)) addHit(map, "grpc", 3.8, "tool");
  if (/\bZuora\b/i.test(scrubbed)) addHit(map, "zuora", 4, "tool");
  if (/\bExcel\b/i.test(scrubbed)) addHit(map, "excel", 3.8, "tool");
  if (/google sheets/i.test(scrubbed)) addHit(map, "google sheets", 3.8, "tool");
  if (/\b(?:Airflow|dbt|BigQuery|Looker|Terraform|Figma|HubSpot)\b/i.test(scrubbed)) {
    for (const tool of ["airflow", "dbt", "bigquery", "looker", "terraform", "figma", "hubspot"]) {
      if (new RegExp(`\\b${tool}\\b`, "i").test(scrubbed)) addHit(map, tool, 3.8, "tool");
    }
  }
  // Mobile / RN stack often lowercase in JDs
  for (const tool of [
    "redux",
    "zustand",
    "sentry",
    "expo",
    "eas",
    "kotlin",
    "swift",
    "typescript",
    "graphql",
  ]) {
    if (new RegExp(`\\b${tool}\\b`, "i").test(scrubbed)) addHit(map, tool, 3.8, "tool");
  }
  if (/react\s*native|\brn\s+apps?\b/i.test(scrubbed)) addHit(map, "react native", 4.2, "skill");
  if (/push\s+notifications?/i.test(scrubbed)) addHit(map, "push notifications", 3.6, "skill");
  if (/offline\s+sync/i.test(scrubbed)) addHit(map, "offline sync", 3.6, "skill");
  if (/secure\s+storage/i.test(scrubbed)) addHit(map, "secure storage", 3.4, "skill");
  if (/native\s+modules?/i.test(scrubbed)) addHit(map, "native modules", 3.4, "skill");
  if (/app\s+store|play\s+store|play\s+release/i.test(scrubbed)) {
    addHit(map, "app store", 3.4, "skill");
    addHit(map, "play store", 3.4, "skill");
  }
  if (/\bmaps?\b/i.test(scrubbed) && /react native|mobile|routing|driver/i.test(scrubbed)) {
    addHit(map, "maps", 3.2, "skill");
  }
  if (/bluetooth/i.test(scrubbed)) addHit(map, "bluetooth", 3.2, "tool");
  if (/performance\s+profil/i.test(scrubbed))
    addHit(map, "performance profiling", 3.2, "skill");
  if (/\bREST\b|\bREST\/GraphQL\b/i.test(scrubbed)) addHit(map, "rest api", 3.5, "skill");
  if (/swe-?bench/i.test(scrubbed)) addHit(map, "swe-bench", 4, "skill");
  if (/terminal[-\s]?bench/i.test(scrubbed)) addHit(map, "terminal bench", 4, "skill");
  if (/\bharbor\b/i.test(scrubbed)) addHit(map, "harbor", 3.6, "tool");
  if (/\bosworld\b/i.test(scrubbed)) addHit(map, "osworld", 3.6, "tool");
  if (/prompt engineering|task specs|edge-case coverage/i.test(scrubbed))
    addHit(map, "prompt engineering", 3.6, "skill");
  if (/failure classification|classify failures/i.test(scrubbed))
    addHit(map, "failure classification", 3.5, "skill");
  if (/\bzendesk\b/i.test(scrubbed)) addHit(map, "zendesk", 4, "tool");
  if (/\bcsat\b/i.test(scrubbed)) addHit(map, "csat", 3.4, "domain");
  if (/help[-\s]?desk/i.test(scrubbed)) addHit(map, "help desk", 3.4, "domain");
  if (/first[-\s]?response/i.test(scrubbed)) addHit(map, "first-response", 3.2, "domain");
  if (/storybook/i.test(scrubbed)) addHit(map, "storybook", 3.8, "tool");
  if (/playwright/i.test(scrubbed)) addHit(map, "playwright", 3.6, "tool");
  if (/vitest/i.test(scrubbed)) addHit(map, "vitest", 3.4, "tool");
  if (/core web vitals|lcp|cls/i.test(scrubbed)) addHit(map, "core web vitals", 3.5, "skill");
  if (/\bwcag\b|accessibility/i.test(scrubbed)) addHit(map, "accessibility", 3.5, "skill");
  if (/design[-\s]?system/i.test(scrubbed)) addHit(map, "design systems", 3.5, "skill");
  if (/attention to detail/i.test(scrubbed))
    addHit(map, "attention to detail", 3.8, "domain");
  if (/written communication/i.test(scrubbed))
    addHit(map, "written communication", 3.8, "domain");
  if (/3d\s+(and\s+)?image|3d\s+annot/i.test(scrubbed))
    addHit(map, "3d annotation", 3.8, "skill");
  if (/categorize text|text categor/i.test(scrubbed))
    addHit(map, "text categorization", 3.6, "skill");
  if (/highlight entit|entit(?:y|ies)/i.test(scrubbed))
    addHit(map, "entity labeling", 3.6, "skill");
  if (/\bcognic\b/i.test(scrubbed)) addHit(map, "cognic", 4, "tool");
  if (/labeling tools|labelling tools|guideline updates/i.test(scrubbed))
    addHit(map, "data labeling", 3.4, "skill");

  for (const s of SENIORITY) {
    if (new RegExp(`\\b${s}\\b`, "i").test(text)) addHit(map, s, 1.2, "seniority");
  }
  for (const v of VERBS) {
    if (new RegExp(`\\b${v}\\b`, "i").test(text)) addHit(map, v, 1.0, "verb");
  }

  // Drop title phrases and blocked leftovers
  for (const key of [...map.keys()]) {
    if (BLOCKED_TOKENS.has(key)) map.delete(key);
    if (
      /^(data annotator|ai data annotator|technical support specialist|customer support specialist|senior billing specialist|billing specialist|react native engineer|mobile engineer)$/i.test(
        key,
      )
    ) {
      map.delete(key);
    }
  }

  return [...map.values()].sort((a, b) => b.weight - a.weight).slice(0, 36);
}
