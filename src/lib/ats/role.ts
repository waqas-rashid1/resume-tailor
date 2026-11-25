/** Pull a likely target job title from a job description. */
export function extractTargetRole(jdText: string): string | null {
  const text = jdText.replace(/\r\n/g, "\n").trim();
  if (!text) return null;

  const patterns = [
    /(?:job\s*title|position|role)\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /we\s+are\s+(?:hiring|looking\s+for)\s+(?:an?\s+|our\s+)?([^\n.]{4,80})/i,
    /seeking\s+(?:an?\s+)?([^\n.]{4,70})/i,
    /^#{1,3}\s*([^\n]{4,80})$/m,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const cleaned = cleanTitle(m[1]);
      if (cleaned) return cleaned;
    }
  }

  // First non-empty short line that looks like a title
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8)) {
    if (line.length > 70 || line.length < 6) continue;
    if (/https?:|@|requirements|responsibilities|about\s+us|description/i.test(line))
      continue;
    if (
      /engineer|developer|specialist|manager|analyst|architect|scientist|evaluator|lead/i.test(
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
    .replace(/[,:]+$/, "")
    .trim();
  if (t.length < 4 || t.length > 70) return null;
  // Title-case soft
  if (t === t.toUpperCase() && t.length > 4) {
    t = t
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return t;
}

export function extractJdThemes(jdText: string, limit = 4): string[] {
  const themes: string[] = [];
  const lower = jdText.toLowerCase();
  const bank = [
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
    ["data pipeline", "data pipelines"],
    ["aws", "cloud (AWS)"],
    ["kubernetes", "Kubernetes"],
    ["testing", "software testing"],
  ];
  for (const [needle, label] of bank) {
    if (lower.includes(needle) && !themes.includes(label)) themes.push(label);
    if (themes.length >= limit) break;
  }
  return themes;
}
