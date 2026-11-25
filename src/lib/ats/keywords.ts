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
  "designing",
  "architect",
  "lead",
  "led",
  "manage",
  "managed",
  "own",
  "owned",
  "ship",
  "shipped",
  "optimize",
  "optimized",
  "scale",
  "scaled",
  "collaborate",
  "collaborated",
  "implement",
  "implemented",
  "implementing",
  "deliver",
  "delivered",
  "analyze",
  "analyzed",
  "mentor",
  "mentored",
  "evaluate",
  "evaluated",
  "evaluating",
];

/** Multi-word tech / domain phrases to prefer over single tokens */
const PHRASE_BANK = [
  "machine learning",
  "deep learning",
  "computer vision",
  "natural language processing",
  "large language models",
  "distributed systems",
  "system design",
  "rest api",
  "graphql",
  "ci/cd",
  "unit testing",
  "test driven development",
  "agile",
  "scrum",
  "product management",
  "project management",
  "data structures",
  "algorithms",
  "object oriented",
  "microservices",
  "cloud computing",
  "full stack",
  "front end",
  "back end",
  "react native",
  "node.js",
  "next.js",
  "type script",
  "typescript",
  "java script",
  "javascript",
  "c++",
  "c#",
  ".net",
  "aws",
  "gcp",
  "azure",
  "kubernetes",
  "docker",
  "terraform",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "elasticsearch",
  "kafka",
  "spark",
  "hadoop",
  "pytorch",
  "tensorflow",
  "scikit-learn",
  "pandas",
  "numpy",
  "fastapi",
  "django",
  "flask",
  "spring boot",
  "express",
  "tailwind",
  "figma",
  "jira",
  "git",
  "linux",
  "python",
  "java",
  "golang",
  "go",
  "rust",
  "ruby",
  "php",
  "swift",
  "kotlin",
  "scala",
  "sql",
  "nosql",
  "html",
  "css",
  "sass",
  "webpack",
  "vite",
  "redux",
  "vue",
  "angular",
  "svelte",
  "react",
  "nextjs",
  "nodejs",
];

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

export function extractKeywords(jdText: string): KeywordHit[] {
  const text = normalizeText(jdText);
  const map = new Map<string, KeywordHit>();

  for (const phrase of PHRASE_BANK) {
    if (text.includes(phrase)) {
      const category: KeywordHit["category"] =
        phrase.split(" ").length > 1 || phrase.includes(".") || phrase.includes("/")
          ? "tool"
          : "skill";
      addHit(map, phrase, phrase.includes(" ") ? 3 : 2.5, category);
    }
  }

  for (const s of SENIORITY) {
    if (new RegExp(`\\b${s}\\b`, "i").test(text)) {
      addHit(map, s, 1.5, "seniority");
    }
  }

  for (const v of VERBS) {
    if (new RegExp(`\\b${v}\\b`, "i").test(text)) {
      addHit(map, v, 1.2, "verb");
    }
  }

  // Token / bigram harvest for remaining technical-looking words
  const tokens = text
    .split(/[^a-z0-9+#./-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);

  for (const [token, count] of freq) {
    if (map.has(token)) continue;
    const technical =
      /[+#.]/.test(token) ||
      (token.length >= 3 && count >= 2) ||
      /^[a-z]+(?:\.js|sql|db)$/.test(token);
    if (!technical && count < 2) continue;
    if (STOPWORDS.has(token)) continue;
    addHit(map, token, Math.min(2 + count * 0.2, 3), "domain");
  }

  // Bigrams
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
    const bigram = `${a} ${b}`;
    if (map.has(bigram)) continue;
    if (PHRASE_BANK.includes(bigram)) continue;
    const count = (freq.get(a) ?? 0) + (freq.get(b) ?? 0);
    if (count >= 3 && bigram.length <= 40) {
      addHit(map, bigram, 2.2, "domain");
    }
  }

  return [...map.values()].sort((a, b) => b.weight - a.weight).slice(0, 60);
}
