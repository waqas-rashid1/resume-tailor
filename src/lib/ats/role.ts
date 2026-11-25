/** Pull a likely target job title from a job description. */
export function extractTargetRole(jdText: string): string | null {
  const text = jdText.replace(/\r\n/g, "\n").trim();
  if (!text) return null;

  const patterns = [
    /(?:job\s*title|position|role)\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /looking for (?:experienced\s+)?([A-Za-z0-9][^\n.,]{3,70}?)(?:\s+for\s+a|\s+with\s|\.|$)/i,
    /hiring (?:an?\s+|our\s+)?([^\n.]{4,70})/i,
    /we\s+are\s+(?:hiring|looking\s+for)\s+(?:an?\s+|our\s+)?([^\n.]{4,80})/i,
    /seeking\s+(?:an?\s+)?([^\n.]{4,70})/i,
    /\b((?:\d+[Dd]\s+)?Data\s+Annotators?)\b/i,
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

  // Prefer lines that look like role titles (broader than engineer-only)
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20)) {
    if (line.length > 70 || line.length < 6) continue;
    if (
      /https?:|@|requirements|responsibilities|about\s+us|description|overview|schedule|format/i.test(
        line,
      )
    ) {
      continue;
    }
    if (
      /engineer|developer|specialist|manager|analyst|architect|scientist|evaluator|lead|annotator|annotation|labeler|labeller|coordinator|operator/i.test(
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
  // Drop trailing fluff
  t = t.replace(/\s+(for a remote project|to join.*)$/i, "").trim();
  if (t.length < 4 || t.length > 70) return null;
  if (t === t.toUpperCase() && t.length > 4) {
    t = t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  // Normalize "3d" -> "3D"
  t = t.replace(/\b3d\b/gi, "3D");
  return t;
}

export function extractJdThemes(jdText: string, limit = 4): string[] {
  const themes: string[] = [];
  const lower = jdText.toLowerCase();
  const bank = [
    ["3d annotation", "3D data annotation"],
    ["data annotation", "AI data annotation"],
    ["data labeling", "AI data labeling"],
    ["cognic", "Cognic annotation workflows"],
    ["annotat", "annotation quality and precision"],
    ["llm evaluation", "LLM evaluation"],
    ["benchmark", "AI benchmarking"],
    ["agent", "AI agents"],
    ["fastapi", "FastAPI services"],
    ["django", "Django backends"],
    ["python", "Python engineering"],
    ["docker", "containerized workflows"],
    ["ci/cd", "CI/CD automation"],
    ["microservices", "microservices"],
    ["rest api", "REST APIs"],
    ["prompt", "prompt engineering"],
    ["customer support", "customer support operations"],
    ["quality", "quality and accuracy standards"],
  ];
  for (const [needle, label] of bank) {
    if (lower.includes(needle) && !themes.includes(label)) themes.push(label);
    if (themes.length >= limit) break;
  }
  return themes;
}

export type JdDomain =
  | "annotation"
  | "evaluation"
  | "backend"
  | "fullstack"
  | "generic";

export function detectJdDomain(jdText: string): JdDomain {
  const t = jdText.toLowerCase();
  if (/annotat|labeling|labelling|cognic|data label/.test(t)) return "annotation";
  if (/benchmark|llm evaluation|model evaluation|swe-bench|terminal bench/.test(t))
    return "evaluation";
  if (/fastapi|django|backend|api|microservice/.test(t)) return "backend";
  if (/react|frontend|full.?stack|next\.js/.test(t)) return "fullstack";
  return "generic";
}
