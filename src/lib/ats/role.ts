/** Pull a likely target job title from a job description. */
export function extractTargetRole(jdText: string): string | null {
  const text = jdText.replace(/\r\n/g, "\n").trim();
  if (!text) return null;

  const patterns = [
    /(?:role|job|position)\s*title\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /(?:job\s*title|position)\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /about the role:\s*as (?:an?\s+)?([A-Za-z0-9][^\n,]{3,70}?)(?:,|\s+you\b)/i,
    /as (?:an?\s+)?([A-Za-z][A-Za-z0-9 /&+-]{3,60}?),\s+you will/i,
    /^#{1,3}\s*([^\n]{4,80})$/m,
    // Specific titles only when near Role/Title/hiring context — not buried mentions
    /(?:^|\n)\s*((?:AI\s+)?(?:\d+[Dd]\s+)?Data\s+Annotators?)\b/im,
    /(?:^|\n)\s*(Technical Support Specialists?)\b/im,
    /(?:^|\n)\s*(Customer Support Specialists?)\b/im,
    /looking for (?:an?\s+|experienced\s+)?([A-Za-z0-9][^\n.,]{3,70}?)(?:\s+for\s+a|\s+with\s|\.|$)/i,
    /hiring (?:an?\s+|our\s+)?([^\n.]{4,70})/i,
    /we\s+are\s+(?:hiring|looking\s+for)\s+(?:an?\s+|our\s+)?([^\n.]{4,80})/i,
    /seeking\s+(?:an?\s+)?([^\n.]{4,70})/i,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const cleaned = cleanTitle(m[1]);
      if (cleaned && isPlausibleTitle(cleaned)) return cleaned;
    }
  }

  // First short line often is the job title (Motive-style posts)
  const firstLines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8);
  for (const line of firstLines) {
    if (line.length > 60 || line.length < 6) continue;
    if (
      /https?:|@|requirements|responsibilities|about\s+(us|the\s+(role|job))|description|overview|who (we|this)|what you|location|pakistan|remote|contractor|role type/i.test(
        line,
      )
    ) {
      continue;
    }
    const cleaned = cleanTitle(line);
    if (cleaned && isPlausibleTitle(cleaned)) return cleaned;
  }

  return null;
}

function cleanTitle(raw: string): string | null {
  let t = raw
    .replace(/\s+/g, " ")
    .replace(/[|·•].*$/, "")
    .replace(/\s+[-–—]\s+.*$/, "")
    .replace(/\(.*?\)/g, "")
    .replace(/^(experienced|an|a|our|the)\s+/i, "")
    .replace(/[,:]+$/, "")
    .trim();
  t = t
    .replace(/\s+(for a remote project|to join.*|with prior.*|to build.*|to help.*|who can.*)$/i, "")
    .trim();
  if (t.length < 4 || t.length > 70) return null;
  if (t === t.toUpperCase() && t.length > 4) {
    t = t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  t = t.replace(/\b3d\b/gi, "3D").replace(/\bAi\b/g, "AI");
  return t;
}

/** Reject prose fragments mistaken for job titles. */
function isPlausibleTitle(title: string): boolean {
  const t = title.trim();
  if (
    /\b(individuals?|people|candidates?|someone|applicants?|talent|folks|professionals)\b/i.test(
      t,
    )
  ) {
    return false;
  }
  if (
    /^(detail[- ]oriented|experienced|motivated|passionate|reliable|flexible|independent|\d+\+?\s*years?)\b/i.test(
      t,
    )
  ) {
    return false;
  }
  if (/\byears?\s+of\s+experience\b/i.test(t)) return false;
  if (t.split(/\s+/).length > 6) return false;
  return /engineer|developer|specialist|manager|analyst|architect|scientist|evaluator|annotator|labeler|labeller|coordinator|operator|support|associate|designer|consultant|lead|intern|officer|writer|moderator|tester|nurse|salesperson|recruiter|accountant|\bqa\b|annotat/i.test(
    t,
  );
}

export function extractJdThemes(jdText: string, limit = 4): string[] {
  const themes: string[] = [];
  const lower = jdText.toLowerCase();
  const bank = [
    ["technical support", "technical customer support"],
    ["customer support", "customer support operations"],
    ["live chat", "live chat support"],
    ["support hotline", "voice/hotline support"],
    ["email", "email support"],
    ["3d annotation", "3D data annotation"],
    ["categorize text", "text categorization and labeling"],
    ["highlight", "entity highlighting and labeling"],
    ["ai-generated", "AI response quality evaluation"],
    ["entit", "entity labeling"],
    ["data annotation", "AI data annotation"],
    ["data labeling", "AI data labeling"],
    ["cognic", "Cognic annotation workflows"],
    ["annotat", "annotation quality and precision"],
    ["llm evaluation", "LLM evaluation"],
    ["benchmark", "AI benchmarking"],
    ["troubleshoot", "technical troubleshooting"],
    ["machine learning", "machine learning data quality"],
    ["fastapi", "FastAPI services"],
    ["django", "Django backends"],
    ["python", "Python engineering"],
    ["quality", "quality and accuracy standards"],
  ];
  for (const [needle, label] of bank) {
    if (lower.includes(needle) && !themes.includes(label)) themes.push(label);
    if (themes.length >= limit) break;
  }
  return themes;
}

/** Pull required years of experience from a JD, if stated. */
export function extractRequiredYears(jdText: string): number | null {
  const text = jdText.replace(/\s+/g, " ").replace(/[’']/g, "'");
  // Prefer candidate-facing requirement context
  const wordMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };
  const patterns = [
    /(?:you have|candidate|applicants?|requirements?|qualifications?|looking for|must have|minimum|at least)[^\n.]{0,80}?(\d+)\s*\+?\s*(?:years?|yrs?)(?:\s*'?s)?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)(?:\s*'?s)?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*[-–—]\s*(\d+)\s*(?:years?|yrs?)(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(?:minimum|at least|min\.?)\s*(?:of\s*)?(\d+)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*\+?\s*(?:years?|yrs?)(?:\s*'?s)?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /experience\s*(?:of|:)?\s*(\d+)\s*\+?\s*(?:years?|yrs?)/i,
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+years?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m?.[1]) continue;
    // Skip company-age phrasing: "We have 20 years of experience serving…"
    const idx = m.index ?? 0;
    const before = text.slice(Math.max(0, idx - 30), idx);
    if (/\b(we have|our company|serving|in business)\b/i.test(before)) continue;
    let n: number;
    if (wordMap[m[1].toLowerCase()]) n = wordMap[m[1].toLowerCase()];
    else n = Number.parseInt(m[1], 10);
    // Ranges: use lower bound; treat 0 as no constraint
    if (m[2] && /^\d+$/.test(m[2])) {
      const lo = Number.parseInt(m[1], 10);
      n = Number.isFinite(lo) ? lo : n;
    }
    if (Number.isFinite(n) && n >= 1 && n <= 40) return n;
  }
  return null;
}

export type JdDomain =
  | "annotation"
  | "support"
  | "evaluation"
  | "backend"
  | "fullstack"
  | "generic";

export type AnnotationFlavor = "cognic3d" | "text" | "general";

/** Subtype for annotation JDs — drives skills/bullets from JD content. */
export function detectAnnotationFlavor(jdText: string): AnnotationFlavor {
  const t = jdText.toLowerCase();
  if (/cognic|3d\s*data\s*annot|3d\s*annot/.test(t)) return "cognic3d";
  if (
    /categorize text|text categor|highlight\s+(?:specific\s+)?entit|entit(?:y|ies)|ai-generated response|evaluate ai|nlp|natural language|content moderat/.test(
      t,
    )
  ) {
    return "text";
  }
  return "general";
}

export function detectJdDomain(jdText: string): JdDomain {
  const t = jdText.toLowerCase();
  if (/annotat|labeling|labelling|cognic|data label/.test(t)) return "annotation";
  if (
    /technical support|customer support|help\s*desk|support specialist|inbound inquir|live chat|support hotline|support email|voice support|chat and voice/.test(
      t,
    )
  ) {
    return "support";
  }
  if (/benchmark|llm evaluation|model evaluation|swe-bench|terminal bench/.test(t))
    return "evaluation";
  if (/fastapi|django|backend engineer|microservices|rest api/.test(t)) return "backend";
  if (/react|frontend|full.?stack|next\.js/.test(t)) return "fullstack";
  return "generic";
}
