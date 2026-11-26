import type { KeywordHit } from "@/lib/types/resume";

/** Pull concrete duty / responsibility lines from a JD. */
export function extractJdDuties(jdText: string, limit = 12): string[] {
  const text = jdText.replace(/\r\n/g, "\n");
  const duties: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    let d = raw
      .replace(/\s+/g, " ")
      .replace(/^[\d]+[\).:\-]\s*/, "")
      .replace(/^[-•*·]\s*/, "")
      .replace(/^(what you.?ll do|responsibilities|requirements)\s*[:\-–—]?\s*/i, "")
      .trim();
    d = d.replace(/^(you will|you'll|you might|you may|you are expected to)\s+/i, "").trim();
    if (d.length < 20 || d.length > 220) return;
    if (
      /^(who we are|about (the )?(job|role|us)|what we|location|role type|role title|job title|position)\b/i.test(
        d,
      )
    ) {
      return;
    }
    if (
      /\b(looking for|years of experience|bachelor|degree required|who this is for)\b/i.test(d) &&
      !/\b(annotat|label|support|develop|design|build|implement|evaluat)\b/i.test(d)
    ) {
      return;
    }
    // Prefer action-like duties over headings
    if (/^(role title|job title|requirements)\b/i.test(d)) return;
    const key = d.toLowerCase().slice(0, 80);
    if (seen.has(key)) return;
    seen.add(key);
    duties.push(d);
  };

  // Numbered / bulleted lines
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (/^(\d+[\).]|[-•*·])\s+\S/.test(t)) push(t);
  }

  // "You will ..." sentences anywhere
  for (const m of text.matchAll(
    /\b(?:you will|you'll|you might|you may)\s+([^.!?\n]{15,180})[.!?]?/gi,
  )) {
    push(m[1]);
  }

  // Responsibility-style fragments after common headers
  const section = text.match(
    /(?:what you.?ll do|responsibilities|how it works|day[- ]to[- ]day|key duties)[:\s]*([\s\S]{0,2500}?)(?:\n\s*(?:who |what we|requirements|qualifications|about |benefits|$))/i,
  );
  if (section?.[1]) {
    for (const chunk of section[1].split(/(?<=[.!;])\s+|\n+/)) {
      const c = chunk.trim();
      if (c.length >= 25) push(c);
    }
  }

  // "X - description" duty lines (support-style)
  for (const m of text.matchAll(
    /^([A-Z][^:\n-]{3,60})\s*[-–—:]\s*([^\n]{20,180})$/gm,
  )) {
    if (/title|location|type|salary/i.test(m[1])) continue;
    push(`${m[1].trim()}: ${m[2].trim()}`);
  }

  // Dedupe near-duplicates
  const compact: string[] = [];
  for (const d of duties) {
    const stem = d.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 60);
    if (compact.some((c) => c.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().startsWith(stem.slice(0, 40)))) {
      continue;
    }
    compact.push(d);
  }
  return compact.slice(0, limit);
}

const VERB_MAP: [RegExp, string][] = [
  [/^answer\b/i, "Answered"],
  [/^provide\b/i, "Provided"],
  [/^collect\b/i, "Collected"],
  [/^evaluate\b/i, "Evaluated"],
  [/^develop\b/i, "Developed"],
  [/^design\b/i, "Designed"],
  [/^implement\b/i, "Implemented"],
  [/^build\b/i, "Built"],
  [/^manage\b/i, "Managed"],
  [/^support\b/i, "Supported"],
  [/^review\b/i, "Reviewed"],
  [/^analyze\b/i, "Analyzed"],
  [/^identify\b/i, "Identified"],
  [/^create\b/i, "Created"],
  [/^maintain\b/i, "Maintained"],
  [/^perform\b/i, "Performed"],
  [/^complete\b/i, "Completed"],
  [/^work\b/i, "Worked"],
  [/^log\b/i, "Logged"],
  [/^categorize\b/i, "Categorized"],
  [/^highlight\b/i, "Highlighted"],
  [/^label\b/i, "Labeled"],
  [/^annotate\b/i, "Annotated"],
  [/^triage\b/i, "Triaged"],
  [/^troubleshoot\b/i, "Troubleshot"],
  [/^relay\b/i, "Relayed"],
  [/^serve\b/i, "Served"],
  [/^define\b/i, "Defined"],
  [/^scale\b/i, "Scaled"],
  [/^access\b/i, "Accessed"],
];

function pastifyVerbPhrase(d: string): string {
  let out = d;
  for (const [re, past] of VERB_MAP) {
    if (re.test(out)) {
      out = out.replace(re, past);
      break;
    }
  }
  // "Designed and implement" → "Designed and implemented"
  out = out.replace(
    /\band\s+(implement|design|build|develop|manage|review|analyze|evaluate|support|create|maintain|test|deploy)(s|es)?\b/gi,
    (_, v: string) => {
      const base = v.toLowerCase();
      const map: Record<string, string> = {
        implement: "implemented",
        design: "designed",
        build: "built",
        develop: "developed",
        manage: "managed",
        review: "reviewed",
        analyze: "analyzed",
        evaluate: "evaluated",
        support: "supported",
        create: "created",
        maintain: "maintained",
        test: "tested",
        deploy: "deployed",
      };
      return `and ${map[base] ?? base}`;
    },
  );
  out = out.replace(/^own\b/i, "Owned");
  return out;
}

function toPastBullet(duty: string): string {
  let d = duty.replace(/\s+/g, " ").replace(/\.$/, "").trim();
  // "Email, Chat and Voice Support - Answer inbound..." → use the action part
  const dash = d.match(/^[^:]{3,50}:\s*(.+)$/) || d.match(/^.{3,50}\s[-–—]\s*(.+)$/);
  if (dash?.[1] && dash[1].length > 15) d = dash[1].trim();

  d = pastifyVerbPhrase(d);
  if (/^[A-Z][a-z]+ed\b|^[A-Z][a-z]+[^a-z]/.test(d) && VERB_MAP.some(([re]) => re.test(duty))) {
    return `${d}.`;
  }
  for (const [re] of VERB_MAP) {
    if (re.test(duty.replace(/^[^:]{3,50}:\s*/, ""))) return `${d}.`;
  }
  if (/^(Answered|Provided|Collected|Evaluated|Developed|Designed|Implemented|Built|Managed|Supported|Reviewed|Analyzed|Identified|Created|Maintained|Performed|Completed|Worked|Logged|Categorized|Highlighted|Labeled|Annotated|Triaged|Troubleshot|Relayed|Served|Defined|Scaled|Accessed|Owned|Delivered|Executed)\b/.test(d)) {
    return `${d}.`;
  }
  if (/ing\b/.test(d.slice(0, 40))) {
    return `Delivered ${d.charAt(0).toLowerCase()}${d.slice(1)}.`;
  }
  return `Executed ${d.charAt(0).toLowerCase()}${d.slice(1)}.`;
}

const OPENERS = [
  (d: string) => toPastBullet(d),
  (d: string) => {
    const core = toPastBullet(d).replace(/\.$/, "");
    return `${core} while meeting quality and turnaround expectations.`;
  },
  (d: string) => {
    const core = toPastBullet(d).replace(/\.$/, "");
    return `${core}; documented outcomes and adapted to evolving guidelines.`;
  },
];

function displayKw(term: string): string {
  const key = term.toLowerCase().trim();
  const overrides: Record<string, string> = {
    "rest api": "REST APIs",
    "ci/cd": "CI/CD",
    "machine learning": "Machine Learning",
    "data annotation": "Data Annotation",
    "data labeling": "Data Labeling",
    "data annotator": "Data Annotator",
    "ai data annotator": "AI Data Annotator",
    "live chat": "Live Chat",
    "technical support": "Technical Support",
    "customer support": "Customer Support",
    python: "Python",
    cognic: "Cognic",
    fastapi: "FastAPI",
    django: "Django",
    docker: "Docker",
    postgresql: "PostgreSQL",
  };
  if (overrides[key]) return overrides[key];
  return term
    .split(/(\s+|\/)/)
    .map((p) =>
      /^(and|or|of|the|in|to)$/i.test(p) ? p.toLowerCase() : p.replace(/\b\w/g, (c) => c.toUpperCase()),
    )
    .join("");
}

/**
 * Build experience bullets from JD duties + keywords.
 * Preserves original bullet count when possible (including Technologies Used).
 */
export function bulletsFromJd(opts: {
  duties: string[];
  keywords: KeywordHit[];
  roleIndex: number;
  originalBulletCount: number;
  hadTechLine: boolean;
}): string[] {
  const { duties, keywords, roleIndex, originalBulletCount, hadTechLine } = opts;
  const contentSlots = Math.max(
    2,
    Math.min(4, (hadTechLine ? originalBulletCount - 1 : originalBulletCount) || 3),
  );

  const pool =
    duties.length > 0
      ? duties
      : keywords
          .filter((k) => k.category === "skill" || k.category === "tool")
          .slice(0, 6)
          .map((k) => `apply ${k.term} in day-to-day project work`);

  const bullets: string[] = [];
  for (let i = 0; i < contentSlots; i++) {
    const duty = pool[(roleIndex * 2 + i) % pool.length];
    const opener = OPENERS[(roleIndex + i) % OPENERS.length];
    let bullet = opener(duty);
    // Soft-inject a JD keyword if missing
    const kw = keywords
      .filter((k) => k.category === "skill" || k.category === "tool")
      .find((k) => !bullet.toLowerCase().includes(k.term.toLowerCase()));
    if (kw && i === 0 && bullet.length < 160) {
      bullet = bullet.replace(/\.$/, ` using ${displayKw(kw.term)}.`);
    }
    bullets.push(bullet);
  }

  if (hadTechLine || keywords.length) {
    const tech = keywords
      .filter((k) => k.category === "skill" || k.category === "tool")
      .slice(0, 8)
      .map((k) => displayKw(k.term));
    // Rotate tech emphasis slightly per role
    const rotated = [...tech.slice(roleIndex % Math.max(1, tech.length)), ...tech].slice(
      0,
      7,
    );
    const unique = [...new Set(rotated)];
    if (unique.length) bullets.push(`Technologies Used: ${unique.join(", ")}`);
  }

  return bullets;
}

/** JD skill labels for inventory (no invented stack). */
export function jdSkillLabels(keywords: KeywordHit[], limit = 18): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const k of keywords) {
    if (k.category !== "skill" && k.category !== "tool") continue;
    const label = displayKw(k.term);
    const key = label.toLowerCase();
    if (seen.has(key) || label.length < 2) continue;
    if (/^(Data|Project|Remote|Support|Model|Models)$/i.test(label)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= limit) break;
  }
  return out;
}
