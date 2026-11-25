import type {
  ContactInfo,
  EducationEntry,
  ExperienceRole,
  ParsedResume,
} from "@/lib/types/resume";

const SECTION_ALIASES: Record<string, string> = {
  summary: "summary",
  profile: "summary",
  "professional summary": "summary",
  "about me": "summary",
  objective: "summary",
  skills: "skills",
  "technical skills": "skills",
  "core competencies": "skills",
  technologies: "skills",
  "tech stack": "skills",
  experience: "experience",
  work: "experience",
  "work experience": "experience",
  employment: "experience",
  "professional experience": "experience",
  education: "education",
  academics: "education",
  projects: "projects",
  certifications: "certifications",
  awards: "awards",
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/;
const URL_RE = /https?:\/\/[^\s)]+|www\.[^\s)]+|linkedin\.com\/[^\s)]+|github\.com\/[^\s)]+/gi;
const DATE_RANGE_RE =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current|Now)/i;

function normalizeHeading(line: string): string | null {
  const trimmed = line.trim().replace(/[:：]+$/, "");
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (SECTION_ALIASES[lower]) return SECTION_ALIASES[lower];
  // ALL CAPS short headings
  if (
    trimmed.length <= 40 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed) &&
    !EMAIL_RE.test(trimmed)
  ) {
    return SECTION_ALIASES[lower] ?? lower;
  }
  // Title Case short headings ending with optional colon
  if (
    trimmed.length <= 40 &&
    /^[A-Z][A-Za-z &/]+$/.test(trimmed) &&
    SECTION_ALIASES[lower]
  ) {
    return SECTION_ALIASES[lower];
  }
  return null;
}

function splitSkills(body: string): string[] {
  const parts = body
    .split(/[\n,•·|/]+/)
    .map((s) => s.replace(/^[-*]\s*/, "").trim())
    .filter((s) => s.length > 1 && s.length < 60);
  // de-dupe case-insensitively
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

function parseContact(headerBlock: string): ContactInfo {
  const lines = headerBlock
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const name = lines[0] ?? "Candidate";
  const joined = headerBlock;
  const email = joined.match(EMAIL_RE)?.[0];
  const phone = joined.match(PHONE_RE)?.[0];
  const links = Array.from(joined.matchAll(URL_RE)).map((m) => m[0]);
  const locationLine = lines.find(
    (l) =>
      !EMAIL_RE.test(l) &&
      !PHONE_RE.test(l) &&
      !URL_RE.test(l) &&
      l !== name &&
      /[A-Za-z]/.test(l) &&
      l.length < 80,
  );
  return {
    name,
    email,
    phone,
    location: locationLine,
    links: [...new Set(links)],
    raw: headerBlock.trim(),
  };
}

function parseExperience(body: string): ExperienceRole[] {
  const lines = body.split("\n").map((l) => l.trimEnd());
  const roles: ExperienceRole[] = [];
  let current: ExperienceRole | null = null;

  const flush = () => {
    if (current) roles.push(current);
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const isBullet = /^[-*•●▪]/.test(line) || /^\d+\.\s+/.test(line);
    const dateMatch = line.match(DATE_RANGE_RE);
    const looksLikeHeader =
      !isBullet &&
      (dateMatch ||
        / at | @ |\|/.test(line) ||
        (line.length < 100 && /[A-Z]/.test(line) && !line.endsWith(".")));

    if (looksLikeHeader && !isBullet) {
      flush();
      let title = line;
      let company = "";
      const dates = dateMatch ? dateMatch[0] : "";
      const cleaned = dates ? line.replace(dates, "").trim() : line;
      const parts = cleaned
        .split(/\s+[|@]\s+|\s+[-–—]\s+|\s+at\s+/i)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        title = parts[0];
        company = parts.slice(1).join(" — ");
      } else if (parts.length === 1) {
        title = parts[0];
      }
      current = {
        title,
        company,
        dates,
        bullets: [],
        rawHeader: line,
      };
      continue;
    }

    if (!current) {
      current = {
        title: "Experience",
        company: "",
        dates: "",
        bullets: [],
        rawHeader: "",
      };
    }

    const bullet = line.replace(/^[-*•●▪]\s*/, "").replace(/^\d+\.\s+/, "");
    if (bullet) current.bullets.push(bullet);
  }
  flush();
  return roles;
}

function parseEducation(body: string): EducationEntry[] {
  const chunks = body
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);
  if (chunks.length === 0 && body.trim()) chunks.push(body.trim());

  return chunks.map((chunk) => {
    const lines = chunk
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const dateMatch = chunk.match(DATE_RANGE_RE);
    return {
      school: lines[0] ?? "",
      degree: lines[1] ?? "",
      dates: dateMatch?.[0] ?? "",
      details: lines.slice(2),
      raw: chunk,
    };
  });
}

export function parseResume(text: string): ParsedResume {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const lines = normalized.split("\n");

  type Section = { key: string; heading: string; lines: string[] };
  const sections: Section[] = [];
  const headerLines: string[] = [];
  let current: Section | null = null;
  let seenSection = false;

  for (const line of lines) {
    const headingKey = normalizeHeading(line);
    if (headingKey && line.trim().length <= 40) {
      seenSection = true;
      if (current) sections.push(current);
      current = { key: headingKey, heading: line.trim(), lines: [] };
      continue;
    }
    if (!seenSection) {
      headerLines.push(line);
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);

  // If no sections detected, treat whole body as experience-ish free text
  if (sections.length === 0) {
    const contact = parseContact(headerLines.slice(0, 4).join("\n") || normalized.slice(0, 200));
    return {
      contact,
      summary: "",
      skills: [],
      experience: parseExperience(normalized),
      education: [],
      otherSections: [],
      raw: normalized,
    };
  }

  const contact = parseContact(headerLines.join("\n") || sections[0]?.lines.slice(0, 3).join("\n") || "");
  let summary = "";
  let skills: string[] = [];
  let experience: ExperienceRole[] = [];
  let education: EducationEntry[] = [];
  const otherSections: { heading: string; body: string }[] = [];

  for (const section of sections) {
    const body = section.lines.join("\n").trim();
    switch (section.key) {
      case "summary":
        summary = body;
        break;
      case "skills":
        skills = splitSkills(body);
        break;
      case "experience":
        experience = parseExperience(body);
        break;
      case "education":
        education = parseEducation(body);
        break;
      default:
        otherSections.push({ heading: section.heading, body });
    }
  }

  return {
    contact,
    summary,
    skills,
    experience,
    education,
    otherSections,
    raw: normalized,
  };
}
