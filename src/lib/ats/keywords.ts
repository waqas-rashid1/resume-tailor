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
  maintain assigned key hiring flow test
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
  "built",
  "building",
  "develop",
  "developed",
  "developing",
  "design",
  "designed",
  "implement",
  "implemented",
  "deliver",
  "delivered",
  "analyze",
  "analyzed",
  "evaluate",
  "evaluated",
  "annotate",
  "annotated",
  "label",
  "labeled",
  "labelling",
];

/** High-signal multi-word / tool phrases */
const PHRASE_BANK = [
  "technical support",
  "customer support",
  "customer service",
  "live chat",
  "voice support",
  "email support",
  "support hotline",
  "technical troubleshooting",
  "bug triage",
  "system evaluation",
  "bilingual english",
  "written communication",
  "verbal communication",
  "3d data annotation",
  "3d annotation",
  "data annotation",
  "data labeling",
  "data labelling",
  "data annotator",
  "ai data annotator",
  "ai data labeling",
  "text categorization",
  "entity labeling",
  "entity highlighting",
  "ai response evaluation",
  "labeling guidelines",
  "content moderation",
  "computer vision",
  "cognic",
  "quality assurance",
  "attention to detail",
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
  "cloud computing",
  "full stack",
  "react native",
  "node.js",
  "next.js",
  "typescript",
  "javascript",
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
  "graphql",
  "grpc",
  "golang",
];

/** Known single-token tools allowed even as Title Case */
const KNOWN_TOOLS = new Set(
  `
  jira zendesk salesforce kafka terraform tableau storybook jest cypress
  cognic harbor docker python fastapi django flask redis mongodb postgresql
  postgres mysql pytorch tensorflow kubernetes aws gcp azure nginx jenkins
  ansible figma slack labelbox selenium pytest graphql grpc golang spark
  `.split(/\s+/).filter(Boolean),
);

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
  const key = term.toLowerCase();
  const existing = map.get(key);
  if (existing) {
    existing.weight = Math.max(existing.weight, weight);
    return;
  }
  map.set(key, { term, weight, category });
}

function requirementsSlice(jdText: string): string {
  const m = jdText.match(
    /requirements([\s\S]{0,1800}?)(?:key responsibilities|work format|hiring|about us|$)/i,
  );
  return m?.[1] ?? jdText;
}

export function extractKeywords(jdText: string): KeywordHit[] {
  const focused = requirementsSlice(jdText);
  const text = normalizeText(focused);
  const full = normalizeText(jdText);
  const map = new Map<string, KeywordHit>();

  for (const phrase of PHRASE_BANK) {
    if (full.includes(phrase) || text.includes(phrase)) {
      const category: KeywordHit["category"] =
        phrase.split(" ").length > 1 || /[./]/.test(phrase) ? "tool" : "skill";
      addHit(map, phrase, phrase.includes(" ") ? 4 : 3, category);
    }
  }

  // Capitalized / known product tools
  for (const m of jdText.matchAll(/\b([A-Z][a-zA-Z0-9+]{1,24})\b/g)) {
    const raw = m[1];
    const lower = raw.toLowerCase();
    if (STOPWORDS.has(lower)) continue;
    if (/[a-z][A-Z]/.test(raw) && !/^gRPC$/i.test(raw)) continue;
    if (/\d$/.test(raw)) continue;
    if (
      /^(About|Project|Requirements|Overview|Remote|English|Quality|Tech|Work|Hiring|Short|Agreement|Training|Start|Perform|Complete|Maintain|Experience|Tool|Proficiency|Mandatory|Level|Mindset|Setup|Format|Schedule|Flexible|Key|Responsibilities|Certification|Flow|Data|Annotators|Annotator|Support|Artificial|Intelligence|Role|Title|Type|Location|Contractor|Who|What|How|For)$/i.test(
        raw,
      )
    ) {
      continue;
    }
    const known = KNOWN_TOOLS.has(lower) || /^gRPC$/i.test(raw);
    // Title-Case English words only if known tools
    if (/^[A-Z][a-z]+$/.test(raw) && !known) continue;
    addHit(map, lower === "cognic" ? "cognic" : lower === "golang" ? "go" : raw, 3.5, "tool");
  }

  // Explicit "Go" / "gRPC" lowercase-sensitive tokens in JD
  if (/\bgRPC\b/.test(jdText)) addHit(map, "grpc", 3.5, "tool");
  if (/\bGo\b/.test(jdText) && !/\bgo\s+(to|through|ahead|live)\b/i.test(jdText)) {
    addHit(map, "go", 3.5, "tool");
  }

  // Drop residual glued / garbage tokens
  for (const key of [...map.keys()]) {
    if (/[a-z][A-Z]/.test(key) || /^(researchingwe|worksyou|forwe|do\d+)$/i.test(key)) {
      map.delete(key);
    }
  }

  for (const s of SENIORITY) {
    if (new RegExp(`\\b${s}\\b`, "i").test(full)) {
      addHit(map, s, 1.5, "seniority");
    }
  }

  for (const v of VERBS) {
    if (new RegExp(`\\b${v}\\b`, "i").test(text)) {
      addHit(map, v, 1.2, "verb");
    }
  }

  // Only keep high-signal domain tokens (avoid "data", "tasks", "support" noise)
  const tokens = text
    .split(/[^a-z0-9+#./-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);

  const allowSingleton =
    /annotation|annotator|labeling|labelling|cognic|benchmark|fastapi|django|python|docker|kubernetes|postgres|mongodb|pytorch|tensorflow|selenium|pytest|graphql|microservices|3d/;

  const noiseTokens = new Set(["data", "remote", "project", "model", "models", "work", "batch"]);
  for (const [token, count] of freq) {
    if (map.has(token)) continue;
    if (STOPWORDS.has(token) || noiseTokens.has(token)) continue;
    if (token.length < 4 && !allowSingleton.test(token)) continue;
    if (!allowSingleton.test(token) && count < 3) continue;
    addHit(map, token, Math.min(2 + count * 0.15, 3), "domain");
  }

  // Prefer phrases over bare noisy singles when both exist
  for (const bare of ["data", "annotation", "labeling", "annotator", "labeled"]) {
    if ([...map.keys()].some((k) => k !== bare && k.includes(bare))) {
      map.delete(bare);
    }
  }

  // Drop pure title phrases from skill inventory noise
  for (const key of [...map.keys()]) {
    if (
      /^(data annotator|ai data annotator|technical support specialist|customer support specialist)$/i.test(
        key,
      )
    ) {
      map.delete(key);
    }
  }

  // For ATS chips, callers can still see verbs/seniority in keywords —
  // ScoreCard/GapList should prefer skill|tool. Keep them for rewrite hints.
  return [...map.values()].sort((a, b) => b.weight - a.weight).slice(0, 40);
}
