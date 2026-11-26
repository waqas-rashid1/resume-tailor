import type { KeywordHit } from "@/lib/types/resume";

const REQUIREMENT_NOISE =
  /\b(years?(?:\s+of)?\s+experience|yrs?\b|bachelor|master|degree|diploma|phd|excellent|proficiency|familiar(?:ity)?|nice to have|is a plus|must have|preferred|required|english\b|internet|mbps|connection|comfortable with|looking for)\b/i;

const TOOLISH =
  /^(python|sql|java|javascript|typescript|go|golang|rust|c\+\+|c#|ruby|php|swift|kotlin|scala|r|bash|shell|html|css|react|angular|vue|node|next\.?js|django|flask|fastapi|spring|express|rails|\.net|docker|kubernetes|k8s|aws|gcp|azure|terraform|ansible|jenkins|nginx|linux|git|github|gitlab|jira|zendesk|salesforce|slack|figma|tableau|powerbi|spark|hadoop|kafka|redis|postgres|postgresql|mysql|mongodb|sqlite|elasticsearch|graphql|grpc|rest|pytorch|tensorflow|keras|scikit|pandas|numpy|selenium|pytest|jest|cypress|storybook|cognic|harbor|labelbox|scale\.ai|openai|huggingface)$/i;

/** Pull concrete duty / responsibility lines from a JD (not requirements). */
export function extractJdDuties(jdText: string, limit = 12): string[] {
  const text = jdText.replace(/\r\n/g, "\n");
  const duties: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string, fromResponsibilities: boolean) => {
    let d = raw
      .replace(/\s+/g, " ")
      .replace(/^[\d]+[\).:\-]\s*/, "")
      .replace(/^[-•*·]+\s*/, "")
      .replace(/^[-–—]\s*/, "")
      .replace(
        /^(what you.?ll do|responsibilities|key responsibilities|key duties|requirements|qualifications)\s*[:\-–—]?\s*/i,
        "",
      )
      .trim();
    d = d
      .replace(/^(you will|you'll|you might|you may|you are expected to)\s+/i, "")
      .trim();
    if (d.length < 18 || d.length > 220) return;
    if (
      /^(who we are|about (the )?(job|role|us)|what we|location|role type|role title|job title|position|requirements|qualifications)\b/i.test(
        d,
      )
    ) {
      return;
    }
    if (REQUIREMENT_NOISE.test(d) && !fromResponsibilities) return;
    if (REQUIREMENT_NOISE.test(d) && !/\b(answer|support|develop|design|build|implement|evaluat|annotat|label|triage|troubleshoot|review|analy|deploy|mentor|collaborate)\b/i.test(d)) {
      return;
    }
    // Strip hiring-company voice
    d = d.replace(/\bour\s+/gi, "the ").replace(/\bwe\s+/gi, "teams ");
    const key = d.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 70);
    if (seen.has(key)) return;
    seen.add(key);
    duties.push(d);
  };

  // 1) Responsibility sections first (highest priority)
  const sectionRes = [
    ...text.matchAll(
      /(?:what you.?ll do|responsibilities|how it works|day[- ]to[- ]day|key duties|what you will do)[:\s]*([\s\S]{0,2800}?)(?=\n\s*(?:who |what we|requirements|qualifications|about |benefits|compensation|equal opportunity|$))/gi,
    ),
  ];
  for (const section of sectionRes) {
    const body = section[1] ?? "";
    for (const line of body.split("\n")) {
      const t = line.trim();
      if (/^(\d+[\).]|[-•*·])\s+\S/.test(t) || t.length >= 25) push(t, true);
    }
    for (const chunk of body.split(/(?<=[.!;])\s+/)) {
      if (chunk.trim().length >= 25) push(chunk.trim(), true);
    }
  }

  // 2) "You will ..." anywhere
  for (const m of text.matchAll(
    /\b(?:you will|you'll|you might|you may)\s+([^.!?\n]{15,180})[.!?]?/gi,
  )) {
    push(m[1], true);
  }

  // 3) Support-style "Channel - action" lines
  for (const m of text.matchAll(
    /^([A-Z][^:\n-]{3,60})\s*[-–—:]\s*([^\n]{20,180})$/gm,
  )) {
    if (/title|location|type|salary|requirement/i.test(m[1])) continue;
    push(`${m[1].trim()}: ${m[2].trim()}`, true);
  }

  // 4) Remaining numbered bullets only if still thin
  if (duties.length < 3) {
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (/^(\d+[\).]|[-•*·])\s+\S/.test(t)) push(t, false);
    }
  }

  return duties.slice(0, limit);
}

const IRREGULAR: Record<string, string> = {
  build: "Built",
  built: "Built",
  make: "Made",
  made: "Made",
  write: "Wrote",
  wrote: "Wrote",
  lead: "Led",
  led: "Led",
  run: "Ran",
  ran: "Ran",
  set: "Set",
  put: "Put",
  take: "Took",
  took: "Took",
  give: "Gave",
  gave: "Gave",
  keep: "Kept",
  kept: "Kept",
  leave: "Left",
  left: "Left",
  teach: "Taught",
  taught: "Taught",
  think: "Thought",
  go: "Went",
  do: "Did",
  did: "Did",
  own: "Owned",
  log: "Logged",
  logged: "Logged",
  live: "Lived",
  troubleshoot: "Troubleshot",
};

const NON_VERBS = new Set(
  `
  the a an to for with from in on of our their your this that these those all any
  or and but as if when while via per into onto over under between among
  text data quality responses entities assignments platform remote
  email chat voice hotline support
  `.split(/\s+/).filter(Boolean),
);

function pastifyLeadingVerb(phrase: string): string {
  const m = phrase.match(/^([A-Za-z]+)(.*)$/);
  if (!m) return phrase;
  const verb = m[1];
  const rest = m[2];
  const lower = verb.toLowerCase();
  if (NON_VERBS.has(lower)) return phrase;
  if (IRREGULAR[lower]) return `${IRREGULAR[lower]}${rest}`;
  if (/ied$/i.test(verb) || /ed$/i.test(verb)) {
    return `${verb.charAt(0).toUpperCase()}${verb.slice(1)}${rest}`;
  }
  if (/e$/i.test(verb)) return `${verb.charAt(0).toUpperCase()}${verb.slice(1)}d${rest}`;
  if (/[^aeiou]y$/i.test(verb)) {
    return `${verb.charAt(0).toUpperCase()}${verb.slice(1, -1)}ied${rest}`;
  }
  // Double final consonant for short CVC verbs (log → logged)
  if (/^[a-z]*[aeiou][bcdfghjklmnpqrstvz]$/i.test(verb) && verb.length <= 4) {
    return `${verb.charAt(0).toUpperCase()}${verb.slice(1)}${lower.slice(-1)}ed${rest}`;
  }
  return `${verb.charAt(0).toUpperCase()}${verb.slice(1)}ed${rest}`;
}

function pastifyCompounds(d: string): string {
  // Only pastify clear action verbs after and/or — never after a bare comma
  // (avoids ", or …" → ", ord …").
  return d.replace(
    /\b(and|or)\s+([A-Za-z]+)\b/g,
    (full, conj: string, verb: string) => {
      const lower = verb.toLowerCase();
      if (NON_VERBS.has(lower)) return full;
      if (IRREGULAR[lower]) return `${conj} ${IRREGULAR[lower].toLowerCase()}`;
      if (/ed$/i.test(verb) || /ing$/i.test(verb)) return full;
      if (/e$/i.test(verb)) return `${conj} ${lower}d`;
      if (/[^aeiou]y$/i.test(verb)) return `${conj} ${lower.slice(0, -1)}ied`;
      if (/^[a-z]*[aeiou][bcdfghjklmnpqrstvz]$/i.test(verb) && verb.length <= 4) {
        return `${conj} ${lower}${lower.slice(-1)}ed`;
      }
      return `${conj} ${lower}ed`;
    },
  );
}

function toPastBullet(duty: string): string {
  let d = duty
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .replace(/^[-•*·]\s*/, "")
    .trim();
  const dash =
    d.match(/^[^:]{3,50}:\s*(.+)$/) || d.match(/^.{3,50}\s[-–—]\s*(.+)$/);
  if (dash?.[1] && dash[1].length > 15) d = dash[1].trim();

  d = pastifyLeadingVerb(d);
  d = pastifyCompounds(d);
  // Fix a few stubborn mid-phrase presents without touching nouns
  d = d
    .replace(/\bhighlight\b/gi, "highlighted")
    .replace(/\bevaluate\b/gi, "evaluated")
    .replace(/\bcollect\b/gi, "collected")
    .replace(/\brelay\b/gi, "relayed")
    // Keep channel nouns intact ("live chat or email")
    .replace(/\b(or|and)\s+emailed\b/gi, "$1 email")
    .replace(/\b(or|and)\s+chatted\b/gi, "$1 chat")
    .replace(/\bour\s+/gi, "the ");
  if (!/[.!?]$/.test(d)) d = `${d}.`;
  return d;
}

const OPENERS = [
  (d: string) => toPastBullet(d),
  (d: string) => {
    const core = toPastBullet(d).replace(/\.$/, "");
    return `${core}, ensuring accuracy and timely delivery.`;
  },
  (d: string) => {
    const core = toPastBullet(d).replace(/\.$/, "");
    return `${core}; tracked outcomes and refined the approach from feedback.`;
  },
];

export function displayKw(term: string): string {
  const key = term.toLowerCase().trim();
  const overrides: Record<string, string> = {
    "rest api": "REST APIs",
    "ci/cd": "CI/CD",
    "machine learning": "Machine Learning",
    "data annotation": "Data Annotation",
    "data labeling": "Data Labeling",
    "data annotator": "Data Annotator",
    "ai data annotator": "AI Data Annotator",
    "ai data labeling": "AI Data Labeling",
    "live chat": "Live Chat",
    "technical support": "Technical Support",
    "customer support": "Customer Support",
    "llm evaluation": "LLM Evaluation",
    python: "Python",
    cognic: "Cognic",
    fastapi: "FastAPI",
    django: "Django",
    docker: "Docker",
    postgresql: "PostgreSQL",
    pytorch: "PyTorch",
    tensorflow: "TensorFlow",
    aws: "AWS",
    gcp: "GCP",
    sql: "SQL",
    grpc: "gRPC",
    graphql: "GraphQL",
    jira: "Jira",
    zendesk: "Zendesk",
    salesforce: "Salesforce",
    kafka: "Kafka",
    terraform: "Terraform",
    javascript: "JavaScript",
    typescript: "TypeScript",
    go: "Go",
    "node.js": "Node.js",
    "next.js": "Next.js",
  };
  if (overrides[key]) return overrides[key];
  if (/^[A-Z0-9.+#]+$/.test(term) && term.length <= 6) return term;
  return term
    .split(/(\s+|\/)/)
    .map((p) =>
      /^(and|or|of|the|in|to)$/i.test(p)
        ? p.toLowerCase()
        : p.replace(/\b\w/g, (c) => c.toUpperCase()),
    )
    .join("");
}

function isToolKeyword(term: string): boolean {
  const t = term.toLowerCase().trim();
  if (TOOLISH.test(t)) return true;
  if (/\b(api|sdk|cli|db|sql|cloud|framework|library|platform)\b/i.test(t)) return true;
  if (/[./+]/.test(t)) return true;
  // Soft skills / job titles — not tools
  if (
    /annotator|specialist|engineer|developer|communication|attention|detail|empathy|bilingual|written|verbal|support hotline|customer service/i.test(
      t,
    )
  ) {
    return false;
  }
  return t.split(" ").length === 1 && t.length >= 3;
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
  originalBullets?: string[];
}): string[] {
  const {
    duties,
    keywords,
    roleIndex,
    originalBulletCount,
    hadTechLine,
    originalBullets = [],
  } = opts;
  const contentSlots = Math.max(
    2,
    Math.min(4, (hadTechLine ? originalBulletCount - 1 : originalBulletCount) || 3),
  );

  const toolKws = keywords.filter(
    (k) =>
      (k.category === "skill" || k.category === "tool") && isToolKeyword(k.term),
  );

  let pool = duties.filter(Boolean);
  if (!pool.length) {
    pool = toolKws
      .slice(0, 6)
      .map((k) => `Applied ${displayKw(k.term)} to day-to-day project delivery`);
  }
  if (!pool.length) {
    // Last resort: lightly reword original content bullets
    pool = originalBullets
      .filter((b) => b && !/^technologies used/i.test(b))
      .map((b) => b.replace(/\.$/, ""))
      .slice(0, 4);
  }
  if (!pool.length) {
    pool = [
      "Delivered assigned project work against published quality guidelines",
      "Coordinated with teammates to clarify requirements and ship on schedule",
      "Documented outcomes and iterated from feedback",
    ];
  }

  const bullets: string[] = [];
  const usedDuty = new Set<number>();
  for (let i = 0; i < contentSlots; i++) {
    // Prefer unique duties across roles: offset by role, skip used when possible
    let pick = (roleIndex + i) % pool.length;
    let tries = 0;
    while (usedDuty.has(pick) && tries < pool.length) {
      pick = (pick + 1) % pool.length;
      tries += 1;
    }
    usedDuty.add(pick);
    const duty = pool[pick];
    if (!duty) continue;
    const opener = OPENERS[(roleIndex + i) % OPENERS.length];
    let bullet = opener(duty);
    // Only inject a real tool (never soft skills / job titles)
    if (i === 0 && toolKws.length && bullet.length < 150) {
      const kw = toolKws.find((k) => !bullet.toLowerCase().includes(k.term.toLowerCase()));
      if (kw && !/ using /i.test(bullet)) {
        bullet = bullet.replace(/\.$/, ` with ${displayKw(kw.term)}.`);
      }
    }
    bullets.push(bullet);
  }

  if (hadTechLine) {
    const tech = toolKws.slice(0, 8).map((k) => displayKw(k.term));
    const rotated = [...tech.slice(roleIndex % Math.max(1, tech.length || 1)), ...tech].slice(
      0,
      7,
    );
    const unique = [...new Set(rotated.filter(Boolean))];
    if (unique.length) bullets.push(`Technologies Used: ${unique.join(", ")}`);
  }

  return bullets.length ? bullets : ["Delivered assigned work to role standards."];
}

/** JD skill labels for inventory (no invented stack). */
export function jdSkillLabels(keywords: KeywordHit[], limit = 18): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const k of keywords) {
    if (k.category !== "skill" && k.category !== "tool") continue;
    // Skip job-title phrases used as skills
    if (
      /^(ai\s+)?data\s+annotators?$|technical\s+support\s+specialists?$|customer\s+support\s+specialists?$/i.test(
        k.term,
      )
    ) {
      continue;
    }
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
