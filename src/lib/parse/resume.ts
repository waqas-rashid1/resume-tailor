import type {
  ContactInfo,
  EducationEntry,
  ExperienceRole,
  ParsedResume,
  SkillGroup,
} from "@/lib/types/resume";

const SECTION_ALIASES: Record<string, string> = {
  summary: "summary",
  profile: "summary",
  "profile summary": "summary",
  "professional summary": "summary",
  "about me": "summary",
  objective: "summary",
  skills: "skills",
  "technical skills": "skills",
  "core skills": "skills",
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
  "honors & awards": "awards",
  languages: "languages",
  publications: "publications",
  "volunteer work": "volunteer",
  volunteer: "volunteer",
  "community experience": "community",
  community: "community",
  "soft skills": "soft_skills",
  "non technical skills": "soft_skills",
  "non-technical skills": "soft_skills",
  "additional skills": "skills",
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/;
const URL_RE =
  /https?:\/\/[^\s)|]+|www\.[^\s)|]+|linkedin\.com\/[^\s)|]+|github\.com\/[^\s)|]+/gi;
const DATE_RANGE_RE =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current|Now)/i;
const DATE_ONLY_RE = new RegExp(`^${DATE_RANGE_RE.source}$`, "i");

function normalizeHeading(line: string): string | null {
  const trimmed = line.trim().replace(/[:：]+$/, "");
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (SECTION_ALIASES[lower]) return SECTION_ALIASES[lower];
  // Title-Case known aliases (Volunteer Work, etc.)
  if (
    trimmed.length <= 40 &&
    /^[A-Z][A-Za-z0-9 &/]+$/.test(trimmed) &&
    SECTION_ALIASES[lower]
  ) {
    return SECTION_ALIASES[lower];
  }
  // ALL-CAPS only when it matches a known section alias — avoid treating
  // "BS CS", "MIT", "AWS", "IBM" as headings.
  if (
    trimmed.length <= 40 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed) &&
    !EMAIL_RE.test(trimmed) &&
    SECTION_ALIASES[lower]
  ) {
    return SECTION_ALIASES[lower];
  }
  return null;
}

function flattenSkills(groups: SkillGroup[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const g of groups) {
    for (const item of g.items) {
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function parseSkillGroups(body: string): SkillGroup[] {
  const rawLines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Join wrapped skill lines onto the previous category line
  const lines: string[] = [];
  for (const line of rawLines) {
    const cleaned = line.replace(/^[-*•●▪]\s*/, "");
    const isCategory = /^[^:]{2,50}:\s*.+/.test(cleaned);
    if (
      !isCategory &&
      lines.length &&
      !cleaned.includes(":") &&
      (/^[a-z0-9]/.test(cleaned) || lines[lines.length - 1].endsWith(",") || lines[lines.length - 1].endsWith("-"))
    ) {
      lines[lines.length - 1] = `${lines[lines.length - 1].replace(/-$/, "")} ${cleaned}`;
      continue;
    }
    lines.push(cleaned);
  }

  const groups: SkillGroup[] = [];

  for (const cleaned of lines) {
    const catMatch = cleaned.match(/^([^:]{2,50}):\s*(.+)$/);
    if (catMatch) {
      const category = catMatch[1].trim();
      // Avoid treating "Skills: foo" as a category when it's a wrap artifact
      const items = catMatch[2]
        .split(/[,|•·]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !/^skills$/i.test(s));
      if (items.length) groups.push({ category, items });
      continue;
    }

    const items = cleaned
      .split(/[,|•·]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 1 && s.length < 60);
    if (!items.length) continue;
    const last = groups[groups.length - 1];
    if (last) {
      last.items.push(...items);
    } else {
      groups.push({ category: "Skills", items });
    }
  }

  return groups;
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

  let title: string | undefined;
  let location: string | undefined;

  for (const line of lines.slice(1)) {
    // Never treat long prose (summary bleed) as contact meta
    if (line.length > 90 || /[.!?].*\s/.test(line)) continue;

    if (EMAIL_RE.test(line) || PHONE_RE.test(line) || URL_RE.test(line)) {
      const parts = line
        .split(/\s*[|·•]\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      for (const p of parts) {
        if (EMAIL_RE.test(p) || PHONE_RE.test(p) || URL_RE.test(p)) continue;
        if (p.length > 60) continue;
        if (/engineer|developer|specialist|manager|scientist|analyst|evaluator/i.test(p)) {
          title = p;
        } else if (!location && p.length < 40 && !/\b(with|and|the|systems|knowledge)\b/i.test(p)) {
          location = p;
        }
      }
      continue;
    }
    if (
      !title &&
      line.length <= 60 &&
      /engineer|developer|specialist|manager|scientist|analyst|evaluator/i.test(line)
    ) {
      title = line;
    } else if (
      !location &&
      line.length < 40 &&
      !/\b(with|and|the|systems|knowledge|experience)\b/i.test(line)
    ) {
      location = line;
    }
  }

  return {
    name,
    email,
    phone,
    location,
    title,
    links: [...new Set(links)],
    raw: headerBlock.trim(),
  };
}

function isBullet(line: string): boolean {
  // Jake PDFs often use en/em dashes (–/—) as bullets, not ASCII hyphen
  return /^[-*•●▪–—]/.test(line.trim()) || /^\d+\.\s+/.test(line.trim());
}

function stripBullet(line: string): string {
  return line
    .trim()
    .replace(/^[-*•●▪–—]\s*/, "")
    .replace(/^\d+\.\s+/, "")
    .trim();
}

function isDateOnlyLine(line: string): boolean {
  return DATE_ONLY_RE.test(line.trim());
}

function looksLikeCompanyLine(line: string): boolean {
  if (isBullet(line) || isDateOnlyLine(line)) return false;
  if (line.endsWith(".")) return false;
  if (/^technologies used/i.test(line)) return false;
  // "Company, City" or "Company, Remote"
  if (/,/.test(line) && line.length < 80) return true;
  if (/remote|lahore|karachi|islamabad|london|new york|san francisco/i.test(line))
    return true;
  if (line.length < 50 && !/\s{2,}/.test(line)) return true;
  return false;
}

function splitCompanyLocation(line: string): { company: string; location: string } {
  // Jake layout: "Self Employed — Fiverr          Lahore, PK"
  const jake = line.split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);
  if (jake.length >= 2 && jake[0]!.length < 70) {
    return { company: jake[0]!, location: jake.slice(1).join(", ") };
  }
  const parts = line.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return {
      company: parts[0]!,
      location: parts.slice(1).join(", "),
    };
  }
  return { company: line.replace(/\s{2,}/g, " ").trim(), location: "" };
}

function parseExperience(body: string): ExperienceRole[] {
  const rawLines = body.split("\n").map((l) => l.trimEnd());
  // Soft-join wrapped lines that continue mid-sentence (no bullet, lowercase start or hyphen end)
  const lines: string[] = [];
  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) {
      lines.push("");
      continue;
    }
    const prev = lines[lines.length - 1];
    if (
      prev &&
      prev !== "" &&
      !isBullet(line) &&
      !isDateOnlyLine(line) &&
      !isBullet(prev) &&
      !isDateOnlyLine(prev) &&
      !DATE_RANGE_RE.test(line) &&
      (prev.endsWith("-") ||
        prev.endsWith(",") ||
        (/[a-z,]$/.test(prev) && /^[a-z]/.test(line)))
    ) {
      lines[lines.length - 1] = `${prev.replace(/-$/, "")}${prev.endsWith("-") ? "" : " "}${line}`;
      continue;
    }
    // Continue a bullet onto next non-bullet wrap
    if (
      prev &&
      isBullet(prev) &&
      !isBullet(line) &&
      !isDateOnlyLine(line) &&
      !looksLikeNewRoleTitle(line, rawLines) &&
      (/^[a-z]/.test(line) || prev.endsWith("-") || prev.endsWith(","))
    ) {
      lines[lines.length - 1] = `${prev.replace(/-$/, "")}${prev.endsWith("-") ? "" : " "}${line}`;
      continue;
    }
    lines.push(line);
  }

  const roles: ExperienceRole[] = [];
  let current: ExperienceRole | null = null;
  let expectingCompany = false;

  const flush = () => {
    if (current) {
      // Drop duplicate date-only bullets accidentally captured
      current.bullets = current.bullets.filter(
        (b) => !isDateOnlyLine(b) && b.toLowerCase() !== current!.dates.toLowerCase(),
      );
      roles.push(current);
    }
    current = null;
    expectingCompany = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    if (isDateOnlyLine(line)) {
      if (current && !current.dates) {
        current.dates = line;
        expectingCompany = !current.company;
      } else if (current && current.dates && !current.company) {
        // stray duplicate date — ignore
      } else if (!current) {
        // date before title (rare) — hold in a stub
        current = {
          title: "",
          company: "",
          location: "",
          dates: line,
          bullets: [],
          rawHeader: line,
        };
      }
      continue;
    }

    if (isBullet(line) || /^technologies used/i.test(line)) {
      if (!current) {
        current = {
          title: "Experience",
          company: "",
          location: "",
          dates: "",
          bullets: [],
          rawHeader: "",
        };
      }
      current.bullets.push(stripBullet(line));
      expectingCompany = false;
      continue;
    }

    if (expectingCompany && current && !current.company && looksLikeCompanyLine(line)) {
      const { company, location } = splitCompanyLocation(line);
      current.company = company;
      current.location = location;
      expectingCompany = false;
      continue;
    }

    if (current && !current.company && !current.bullets.length && looksLikeCompanyLine(line)) {
      const { company, location } = splitCompanyLocation(line);
      current.company = company;
      current.location = location;
      expectingCompany = false;
      continue;
    }

    // New role title
    if (looksLikeNewRoleTitle(line, lines.slice(i))) {
      flush();
      let title = line;
      let company = "";
      let location = "";
      let dates = "";

      const inlineDate = line.match(DATE_RANGE_RE);
      if (inlineDate) {
        dates = inlineDate[0];
        title = line
          .replace(inlineDate[0], "")
          .replace(/\(\s*\)/g, "")
          .replace(/[|·•\-–—,/]+$/g, "")
          .replace(/\s{2,}/g, " ")
          .trim();
      }

      // Title | Company  OR  Title — Company  OR  Title at Company
      const dashParts = title
        .split(/\s+[|]\s+|\s+[·•]\s+|\s+[–—]\s+|\s+-\s+|\s+at\s+/i)
        .map((p) => p.trim())
        .filter(Boolean);
      if (dashParts.length >= 2 && !DATE_RANGE_RE.test(dashParts[1])) {
        title = dashParts[0].replace(/,+\s*$/, "").trim();
        const cl = splitCompanyLocation(dashParts.slice(1).join(", "));
        company = cl.company.replace(/^\(+|\)+$/g, "").trim();
        location = cl.location;
      } else {
        // "Analyst Intern, Initech (Jun 2020 – Dec 2020)" already stripped date → "Analyst Intern, Initech"
        const commaCo = title.match(/^([^,()]{3,60}),\s*([^,()]{2,60})\s*$/);
        if (commaCo && !/engineer|developer|specialist|analyst|manager|intern/i.test(commaCo[2])) {
          title = commaCo[1].trim();
          company = commaCo[2].trim();
        }
      }

      const next = lines[i + 1]?.trim() ?? "";
      // Jake: company left, location right-aligned with spaces
      if (!company && next && !isBullet(next) && !isDateOnlyLine(next) && !DATE_RANGE_RE.test(next)) {
        const jakeCo = next.split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);
        if (jakeCo.length >= 1 && jakeCo[0]!.length < 60 && !looksLikeNewRoleTitle(next, lines.slice(i + 1))) {
          company = jakeCo[0]!;
          if (jakeCo.length >= 2) location = jakeCo.slice(1).join(", ");
          i += 1; // consume company line
          expectingCompany = false;
        }
      }
      if (!dates && next && isDateOnlyLine(next)) {
        dates = next;
        expectingCompany = true;
      } else if (!company) {
        expectingCompany = true;
      }

      current = {
        title,
        company,
        location,
        dates,
        bullets: [],
        rawHeader: line,
      };
      continue;
    }

    // Continuation of last bullet
    if (current?.bullets.length) {
      current.bullets[current.bullets.length - 1] += ` ${line}`;
      continue;
    }

    if (!current) {
      current = {
        title: line,
        company: "",
        location: "",
        dates: "",
        bullets: [],
        rawHeader: line,
      };
      expectingCompany = true;
    }
  }

  flush();
  return roles.filter((r) => r.title || r.company || r.bullets.length);
}

function looksLikeNewRoleTitle(line: string, upcoming: string[]): boolean {
  if (!line || isBullet(line) || isDateOnlyLine(line)) return false;
  if (/^technologies used/i.test(line)) return false;
  // Jake PDFs pad titles with spaces before right-aligned dates — measure compact length
  const compact = line.replace(/\s{2,}/g, " ").trim();
  if (compact.length > 100) return false;
  if (compact.endsWith(".") && compact.length > 40) return false;

  const next = upcoming.find((l, idx) => idx > 0 && l.trim())?.trim() ?? "";
  // Classic Jake/stack layout: Title \n Dates \n Company
  if (next && isDateOnlyLine(next)) return true;
  // Title with inline dates (incl. Jake right-aligned dates after spaces)
  if (DATE_RANGE_RE.test(line) && compact.length < 110) return true;
  // Job-title-ish words
  if (
    /engineer|developer|specialist|manager|analyst|architect|intern|consultant|evaluator|lead|scientist|director/i.test(
      line,
    ) &&
    line.length < 80
  ) {
    return true;
  }
  return false;
}

function parseEducation(body: string): EducationEntry[] {
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: EducationEntry[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const dateMatch = line.match(DATE_RANGE_RE);
    // "MS Computer Science (2020 – 2022)"
    if (dateMatch && /bachelor|master|bs|ms|ba|phd|b\.|m\.|degree|science|arts/i.test(line)) {
      const degree = line.replace(dateMatch[0], "").replace(/[()]/g, "").trim();
      const school = lines[i + 1] && !DATE_ONLY_RE.test(lines[i + 1]) ? lines[i + 1] : "";
      const location = "";
      if (school.includes(",")) {
        const parts = school.split(",").map((p) => p.trim());
        entries.push({
          school: parts[0],
          degree,
          location: parts.slice(1).join(", "),
          dates: dateMatch[0],
          details: [],
          raw: `${line}\n${school}`,
        });
        i += school ? 2 : 1;
        // skip duplicate date line
        while (i < lines.length && isDateOnlyLine(lines[i])) i++;
        continue;
      }
      entries.push({
        school,
        degree,
        location,
        dates: dateMatch[0],
        details: [],
        raw: line,
      });
      i += school ? 2 : 1;
      while (i < lines.length && isDateOnlyLine(lines[i])) i++;
      continue;
    }

    // School first
    const schoolLine = line;
    const next = lines[i + 1] ?? "";
    const nextDate = next.match(DATE_RANGE_RE);
    entries.push({
      school: schoolLine.split(",")[0].trim(),
      degree: next && !isDateOnlyLine(next) && !nextDate ? next : "",
      location: schoolLine.includes(",")
        ? schoolLine.split(",").slice(1).join(",").trim()
        : "",
      dates: nextDate?.[0] ?? "",
      details: [],
      raw: line,
    });
    i += 1;
    if (next && !isDateOnlyLine(next)) i += 1;
    while (i < lines.length && isDateOnlyLine(lines[i])) i++;
  }

  return entries.filter((e) => e.school || e.degree);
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
    if (headingKey && line.trim().length <= 48) {
      seenSection = true;
      if (current) sections.push(current);
      current = { key: headingKey, heading: line.trim(), lines: [] };
      continue;
    }
    if (!seenSection) headerLines.push(line);
    else if (current) current.lines.push(line);
  }
  if (current) sections.push(current);

  if (sections.length === 0) {
    const contact = parseContact(
      headerLines.slice(0, 4).join("\n") || normalized.slice(0, 200),
    );
    return {
      contact,
      summary: "",
      skillGroups: [],
      skills: [],
      softSkills: [],
      experience: parseExperience(normalized),
      education: [],
      otherSections: [],
      raw: normalized,
    };
  }

  const contact = parseContact(
    headerLines.join("\n") || sections[0]?.lines.slice(0, 3).join("\n") || "",
  );
  let summary = "";
  let skillGroups: SkillGroup[] = [];
  let softSkills: string[] = [];
  let experience: ExperienceRole[] = [];
  let education: EducationEntry[] = [];
  const otherSections: { heading: string; body: string }[] = [];

  for (const section of sections) {
    const body = section.lines.join("\n").trim();
    switch (section.key) {
      case "summary":
        summary = body.replace(/\s+/g, " ").trim();
        break;
      case "skills":
        skillGroups = parseSkillGroups(body);
        break;
      case "soft_skills":
        softSkills = body
          .split(/[,•\n]/)
          .map((s) => s.replace(/^[-–—]\s*/, "").trim())
          .filter((s) => s.length > 1 && s.length < 60);
        break;
      case "experience":
        experience = parseExperience(body);
        break;
      case "education":
        education = parseEducation(body);
        break;
      case "community":
        otherSections.push({ heading: "Community Experience", body });
        break;
      case "projects":
        otherSections.push({ heading: "Projects", body });
        break;
      default:
        otherSections.push({ heading: section.heading, body });
    }
  }

  return {
    contact,
    summary,
    skillGroups,
    skills: flattenSkills(skillGroups),
    softSkills,
    experience,
    education,
    otherSections,
    raw: normalized,
  };
}
