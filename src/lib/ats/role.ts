/** Pull a likely target job title from a job description. */
export function extractTargetRole(jdText: string): string | null {
  const text = jdText.replace(/\r\n/g, "\n").trim();
  if (!text) return null;

  const patterns = [
    /(?:job\s*title|position|role)\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /about the role:\s*as (?:an?\s+)?([A-Za-z0-9][^\n,]{3,70}?)(?:,|\s+you\b)/i,
    /as (?:an?\s+)?([A-Za-z][A-Za-z0-9 /&+-]{3,60}?),\s+you will/i,
    /looking for (?:experienced\s+)?([A-Za-z0-9][^\n.,]{3,70}?)(?:\s+for\s+a|\s+with\s|\.|$)/i,
    /hiring (?:an?\s+|our\s+)?([^\n.]{4,70})/i,
    /we\s+are\s+(?:hiring|looking\s+for)\s+(?:an?\s+|our\s+)?([^\n.]{4,80})/i,
    /seeking\s+(?:an?\s+)?([^\n.]{4,70})/i,
    /\b((?:\d+[Dd]\s+)?Data\s+Annotators?)\b/i,
    /\b(Technical Support Specialists?)\b/i,
    /\b(Customer Support Specialists?)\b/i,
    /\b((?:\d+[Dd]\s+)?Annotators?)\b/i,
    /^#{1,3}\s*([^\n]{4,80})$/m,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const cleaned = cleanTitle(m[1]);
      if (cleaned) return cleaned;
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
      /https?:|@|requirements|responsibilities|about\s+(us|the\s+role)|description|overview|who we are|what you|location|pakistan|remote/i.test(
        line,
      )
    ) {
      continue;
    }
    if (
      /engineer|developer|specialist|manager|analyst|architect|scientist|evaluator|lead|annotator|annotation|labeler|labeller|coordinator|operator|support|associate/i.test(
        line,
      )
    ) {
      return cleanTitle(line);
    }
  }

  return null;
}

function cleanTitle(raw: string): string | null {
  let t = raw
    .replace(/\s+/g, " ")
    .replace(/[|·•].*$/, "")
    .replace(/\s+[-–—]\s+.*$/, "")
    .replace(/\(.*?\)/g, "")
    .replace(/^(experienced|an|a|our)\s+/i, "")
    .replace(/[,:]+$/, "")
    .trim();
  t = t.replace(/\s+(for a remote project|to join.*)$/i, "").trim();
  if (t.length < 4 || t.length > 70) return null;
  if (t === t.toUpperCase() && t.length > 4) {
    t = t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  t = t.replace(/\b3d\b/gi, "3D");
  return t;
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
    ["data annotation", "AI data annotation"],
    ["data labeling", "AI data labeling"],
    ["cognic", "Cognic annotation workflows"],
    ["annotat", "annotation quality and precision"],
    ["llm evaluation", "LLM evaluation"],
    ["benchmark", "AI benchmarking"],
    ["troubleshoot", "technical troubleshooting"],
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
  const text = jdText.replace(/\s+/g, " ");
  const patterns = [
    /(\d+)\s*\+\s*years?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*[-–—]\s*\d+\s*years?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(?:minimum|at least|min\.?)\s*(?:of\s*)?(\d+)\s*\+?\s*years?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*\+?\s*years?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /experience\s*(?:of|:)?\s*(\d+)\s*\+?\s*years?/i,
    /(\d+)\s*\+?\s*years?(?:\s+of)?\s+(?:professional\s+)?(?:work\s+)?experience/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 40) return n;
    }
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
