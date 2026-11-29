/** Drop negated / irrelevant title mentions so they don't win extraction. */
export function stripNegationClauses(text: string): string {
  return text
    .replace(
      /(?:what you will not do|you will not do|we do not want|we don't want|do not want|don't apply if|please don't apply if|not a (?:billing|engineering) role|is not that|different (?:lane|opening|program|req)|irrelevant|separately[^.!\n]*billing|seo:[^.!\n]*)[^.!\n]{0,200}/gi,
      " ",
    )
    .replace(/\|[^|\n]*\bnot do\b[^|\n]*\|[^|\n]*/gi, " ")
    .replace(/\b(?:interns?|ninjas?|rockstars?|growth hackers?)\b[^.!\n]{0,80}/gi, " ");
}

/** Pull a likely target job title from a job description. */
export function extractTargetRole(jdText: string): string | null {
  const text = stripNegationClauses(jdText.replace(/\r\n/g, "\n").trim());
  if (!text) return null;

  const patterns = [
    /(?:role|job|position)\s*title\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /(?:job\s*title|position)\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /title on the req\s*[:\-–—]\s*["']?([^\n|"']{4,80})/i,
    /actual job\s*[:\-–—]\s*([^\n|]{4,80})/i,
    /formally this req is for\s*[:\-–—]?\s*(?:job title\s*[:\-–—]\s*)?([^\n]{4,80})/i,
    /hiring a[n]?\s+([A-Za-z][A-Za-z0-9 /&+-]{3,60}?)(?:\s+to\b|\s+asap|\s*[.;,]|$)/i,
    /(?:kinda hiring a|need a)\s+([A-Za-z][A-Za-z0-9 /&+-]{3,50}?)(?:\?|asap|,|$)/i,
    /\|\s*Role\s*\|\s*([^|]+)\|/i,
    /Opening\s*[:\-–—]\s*([^\n]{4,90})/i,
    /about the role:\s*as (?:an?\s+)?([A-Za-z0-9][^\n,]{3,70}?)(?:,|\s+you\b)/i,
    /as (?:an?\s+)?([A-Za-z][A-Za-z0-9 /&+-]{3,60}?),\s+you will/i,
    /^#{1,3}\s*([^\n]{4,80})$/m,
    // Specific titles only when near Role/Title/hiring context — not buried mentions
    /(?:^|\n)\s*((?:Senior\s+)?(?:Machine Learning|ML)\s+Engineers?)\b/im,
    /(?:^|\n)\s*(Site Reliability Engineers?|Security Engineers?|Data Engineers?(?:\s+II)?|Analytics Engineers?|BI Developers?)\b/im,
    /(?:^|\n)\s*(Payments? Platform Engineers?|API Integration Specialists?|Programme Managers?|Program Managers?)\b/im,
    /(?:^|\n)\s*(Clinical Data Analysts?|Integration Engineers?)\b/im,
    /(?:^|\n)\s*((?:AI\s+)?(?:\d+[Dd]\s+)?Data\s+Annotators?)\b/im,
    /(?:^|\n)\s*(Technical Support Specialists?)\b/im,
    /(?:^|\n)\s*(Customer Support Specialists?)\b/im,
    /(?:^|\n)\s*(Senior Billing Specialists?)\b/im,
    /(?:^|\n)\s*(Scrum Masters?|Agile Coaches?)\b/im,
    /(?:^|\n)\s*(Account Executives?|Sales Executives?)\b/im,
    /(?:^|\n)\s*(Cybersecurity Analysts?|Security Analysts?)\b/im,
    /(?:^|\n)\s*(Technical Writers?|UX Designers?|Data Analysts?|Technical Recruiters?)\b/im,
    /(?:^|\n)\s*(People Operations Specialists?|HR Operations Specialists?|Customer Success Managers?)\b/im,
    /(?:^|\n)\s*(Platform Engineers?|Solutions Architects?|Machine Learning Engineers?|iOS Engineers?|Android Engineers?)\b/im,
    /(?:^|\n)\s*((?:Senior\s+)?React Native Engineers?)\b/im,
    /(?:^|\n)\s*((?:Senior\s+)?Mobile Engineers?(?:\s*\([^)]*\))?)\b/im,
    /(?:^|\n)\s*(?:Staff|Principal)\/?(?:Principal|Staff)?\s*(?:\(IC\)\s*)?Software Engineers?\b/im,
    /(?:^|\n)\s*(?:role|job|position)\s*[:\-–—]\s*([^\n|]{4,80})/im,
    /(?:role|job|position)\s*title\s*[:\-–—]\s*([^\n|]{4,80})/i,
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
    } else if (m?.[0] && !m[1]) {
      // Some patterns match the whole title without a group
      const cleaned = cleanTitle(m[0]);
      if (cleaned && isPlausibleTitle(cleaned)) return cleaned;
    }
  }

  // Infer from background phrases: "Product Owner, Business Analyst or Technical Project Manager"
  const inferred = inferRoleFromBackground(text);
  if (inferred) return inferred;

  // First short line often is the job title (Motive-style posts)
  const firstLines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8);
  for (const line of firstLines) {
    if (line.length > 60 || line.length < 6) continue;
    if (
      /https?:|@|requirements|responsibilities|about\s+(us|the\s+(role|job))|description|overview|who (we|this)|what you|the role|location|pakistan|remote|contractor|role type/i.test(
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

/** When JD has no explicit title, pick the primary career path it names. */
function inferRoleFromBackground(text: string): string | null {
  const lower = text.toLowerCase();
  const poNegated = /don'?t apply if[^.!\n]{0,100}product owner|different lane|not a product owner/i.test(
    lower,
  );
  if (!poNegated) {
    const path =
      /(?:been|as|as a|as an)\s+(?:a\s+|an\s+)?(product owner|business analyst|technical project manager|project manager|product manager|consultant)/i.exec(
        text,
      ) ||
      /\b(product owner|business analyst|technical project manager)(?:,|\s+or\s+)/i.exec(text);
    if (path?.[1]) {
      const cleaned = cleanTitle(path[1]);
      if (cleaned && isPlausibleTitle(cleaned)) return cleaned;
    }
    if (/product owner/i.test(lower) && /user stor|roadmap|acceptance criteria/i.test(lower)) {
      return "Product Owner";
    }
  }
  if (/technical project manager/i.test(lower) && !poNegated) {
    return "Technical Project Manager";
  }
  if (/business analyst/i.test(lower) && /stakeholder|requirements|roadmap/i.test(lower)) {
    return "Business Analyst";
  }
  return null;
}

function cleanTitle(raw: string): string | null {
  let t = raw
    .replace(/\s+/g, " ")
    .replace(/[*_`#]+/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[|·•].*$/, "")
    .replace(/\s+[-–—]\s+.*$/, "")
    .replace(/\(.*?\)/g, "")
    .trim();

  // Strip label chrome repeatedly: "Title:", "Role:", "Hiring:", "Job title:", etc.
  for (let i = 0; i < 4; i++) {
    const next = t
      .replace(/^(actual job|opening|title on the req|formally this req is for)\s*[:\-–—]?\s*/i, "")
      .replace(/^(role|job|position)\s*title\s*[:\-–—]?\s*/i, "")
      .replace(/^(title|role|job|position|company|location|department|team|req)\s*[:\-–—]\s*/i, "")
      .replace(
        /^(hiring|looking for|seeking|we are hiring|we're hiring|join us as|opportunity|job posting)\s*[:\-–—]?\s*/i,
        "",
      )
      .replace(/^(experienced|an|a|our|the)\s+/i, "")
      .trim();
    if (next === t) break;
    t = next;
  }

  t = t
    .replace(/\s*\/\s*remote-first.*$/i, "")
    .replace(/\s*\(or strong mid.*$/i, "")
    .replace(/[,:]+$/, "")
    .trim();
  // Prefer left side of aka / slash salads when still too long
  if (/\baka\b/i.test(t)) t = t.split(/\baka\b/i)[0]!.trim();
  if (t.length > 55 && t.includes("/")) t = t.split("/")[0]!.trim();
  t = t
    .replace(/\s+(for a remote project|to join.*|with prior.*|to build.*|to help.*|who can.*)$/i, "")
    .trim();
  if (t.length < 4 || t.length > 70) return null;
  if (/^(title|role|job|company|location|hiring)\b/i.test(t)) return null;
  if (t === t.toUpperCase() && t.length > 4) {
    t = t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  t = t.replace(/\b3d\b/gi, "3D").replace(/\bAi\b/g, "AI");
  return t;
}

/** Reject prose fragments mistaken for job titles. */
function isPlausibleTitle(title: string): boolean {
  const t = title.trim();
  // Allow "People Operations …" but reject bare "people/candidates/…" titles
  if (
    /\b(individuals?|candidates?|someone|applicants?|talent|folks|professionals)\b/i.test(t) ||
    (/\bpeople\b/i.test(t) && !/people\s+(operations|ops|partner|manager|specialist)/i.test(t))
  ) {
    return false;
  }
  if (/^(hiring|looking for|seeking|need|nice|must|requirements?|title|company|location)\b/i.test(t))
    return false;
  if (
    /^(detail[- ]oriented|experienced|motivated|passionate|reliable|flexible|independent|\d+\+?\s*years?)\b/i.test(
      t,
    )
  ) {
    return false;
  }
  if (/\byears?\s+of\s+experience\b/i.test(t)) return false;
  // Imperative duty lines are not titles ("Lead strategic work with stakeholders")
  if (
    /^(lead|run|turn|make|build|create|manage|oversee|review|answer|own|serve)\s+/i.test(t) &&
    !/^(lead|senior|staff)\s+(engineer|developer|architect|product|data)\b/i.test(t)
  ) {
    return false;
  }
  if (/ninja|rockstar|hacker|hustle|passionate individuals/i.test(t)) return false;
  if (t.split(/\s+/).length > 8) return false;
  return /engineer|developer|specialist|manager|analyst|architect|scientist|evaluator|annotator|labeler|labeller|coordinator|operator|support|associate|designer|consultant|lead|intern|officer|writer|moderator|tester|nurse|salesperson|recruiter|accountant|owner|executive|scrum|master|coach|scientist|devops|sre|ios|android|platform|solutions|people ops|people operations|programme|program|\bqa\b|annotat|product owner|project manager|reliability/i.test(
    t,
  );
}

export function extractJdThemes(jdText: string, limit = 4): string[] {
  const themes: string[] = [];
  const lower = jdText.toLowerCase();
  const bank = [
    ["product owner", "product ownership"],
    ["user stor", "user stories and acceptance criteria"],
    ["acceptance criteria", "acceptance criteria"],
    ["roadmap", "product roadmaps"],
    ["kpi", "KPI dashboards and adoption"],
    ["project manag", "project delivery"],
    ["stakeholder", "stakeholder leadership"],
    ["quote-to-cash", "quote-to-cash operations"],
    ["accounts receivable", "accounts receivable"],
    ["chargeback", "chargebacks and payment disputes"],
    ["billing specialist", "billing operations"],
    ["billing operations", "billing operations"],
    ["month-end close", "month-end close"],
    ["reconcil", "account reconciliation"],
    ["zuora", "Zuora billing"],
    ["salesforce", "Salesforce"],
    ["technical support", "technical customer support"],
    ["customer support", "customer support operations"],
    ["zendesk", "Zendesk support workflows"],
    ["csat", "CSAT and response SLAs"],
    ["live chat", "live chat support"],
    ["support hotline", "voice/hotline support"],
    ["help desk", "help desk operations"],
    ["3d annotation", "3D data annotation"],
    ["categorize text", "text categorization and labeling"],
    ["highlight", "entity highlighting and labeling"],
    ["ai-generated", "AI response quality evaluation"],
    ["entit", "entity labeling"],
    ["data annotation", "AI data annotation"],
    ["data labeling", "AI data labeling"],
    ["cognic", "Cognic annotation workflows"],
    ["annotat", "annotation quality and precision"],
    ["attention to detail", "attention to detail"],
    ["written communication", "written communication"],
    ["llm evaluation", "LLM evaluation"],
    ["swe-bench", "SWE-bench evaluation"],
    ["terminal bench", "terminal-bench evaluation"],
    ["harbor", "Harbor evaluation workflows"],
    ["osworld", "OSWorld computer-use evaluation"],
    ["benchmark", "AI benchmarking"],
    ["prompt", "prompt and task design"],
    ["troubleshoot", "technical troubleshooting"],
    ["machine learning", "machine learning data quality"],
    ["fastapi", "FastAPI services"],
    ["django", "Django backends"],
    ["python", "Python engineering"],
    ["react native", "React Native mobile apps"],
    ["mobile", "mobile application development"],
    ["graphql", "GraphQL APIs"],
    ["typescript", "TypeScript"],
    ["storybook", "Storybook component libraries"],
    ["accessibility", "accessible UI (WCAG)"],
    ["wcag", "accessible UI (WCAG)"],
    ["core web vitals", "Core Web Vitals optimization"],
    ["figma", "Figma-to-code collaboration"],
    ["redux", "Redux state management"],
    ["zustand", "Zustand state management"],
    ["sentry", "crash monitoring with Sentry"],
    ["offline sync", "offline-first sync"],
    ["push notification", "push notifications"],
    ["software engineer", "software delivery"],
    ["unit and integration test", "automated testing"],
    ["ci/cd", "CI/CD pipelines"],
  ];
  for (const [needle, label] of bank) {
    // Avoid "billing-portal" flipping support JDs into billing themes
    if (needle === "billing specialist" || needle === "billing operations") {
      if (!/billing specialist|billing operations|quote-to-cash|accounts receivable/i.test(jdText))
        continue;
    } else if (needle === "billing" || needle.startsWith("billing")) {
      if (/support specialist|technical support|zendesk|csat/i.test(jdText)) continue;
    }
    if (!lower.includes(needle)) continue;
    // Skip labels that are substrings of an already-chosen theme
    if (
      themes.some(
        (t) =>
          t === label ||
          t.includes(label) ||
          label.includes(t.replace(/ and .*$/, "")),
      )
    ) {
      continue;
    }
    themes.push(label);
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
    // Ranges first so "2-4 years" / "2-3+ years" / "5–8 years'" is not read as "4 years"
    /(\d+)\s*[-–—]\s*(\d+)\s*\+?\s*(?:years?|yrs?)['']?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*[-–—]\s*(\d+)\s*\+?\s*(?:years?|yrs?)['']?\b/i,
    /~?\s*(\d+)\s*(?:to|through)\s*(\d+)\s*(?:years?|yrs?)/i,
    /(?:yoe|years of experience|experience)\s*[:\-–—]?\s*~?\s*(\d+)\s*(?:to|[-–—])\s*(\d+)/i,
    /(?:you have|candidate|applicants?|requirements?|qualifications?|looking for|must have|minimum|at least|musts)[^\n.]{0,100}?(\d+)\s*\+?\s*(?:years?|yrs?)(?:\s*'?s)?(?:\s+of)?(?:\s+relevant)?(?:\s+experience)?/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)(?:\s*'?s)?(?:\s+of)?(?:\s+relevant)?\s+experience/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)\s+combined[\w\s/-]*experience/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)\s+(?:with|in|using|writing|integrating|doing)\b/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)\s+as\s+(?:a|an)\b/i,
    /(\d+)\s*\+\s*(?:years?|yrs?)\s+(?:as|in)\s+(?:a\s+|an\s+)?(?:business analyst|product owner|systems? analyst|software|backend|frontend|full.?stack|python|mobile)/i,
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
    // Skip upper half of a range already missed: "...2-4 years" matched as "4 years"
    if (/\d+\s*[-–—]\s*$/.test(before)) continue;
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
  | "mobile"
  | "billing"
  | "product"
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
  // Drop historical / negation asides so buried wrong titles don't flip domain
  const t = stripNegationClauses(jdText)
    .toLowerCase()
    .replace(
      /(?:once needed|historically|ignore that|different opening|not a billing|not an? engineering|nearby[^.]*irrelevant)[^.!\n]{0,120}/gi,
      " ",
    );
  const role = (extractTargetRole(jdText) || "").toLowerCase();
  if (/evaluat|benchmark/.test(role) && !/annotat|label/.test(role)) return "evaluation";
  if (/annotat|label/.test(role)) return "annotation";
  if (/support specialist|customer support|help desk/.test(role)) return "support";
  if (/billing/.test(role) && !/engineer|platform|integration/.test(role)) return "billing";
  if (/product owner|business analyst|project manager|programme manager/.test(role))
    return "product";
  if (/react native|mobile engineer|ios engineer|android engineer/.test(role)) return "mobile";
  if (/frontend|front-end|ui engineer|react engineer/.test(role)) return "fullstack";
  if (
    /backend|platform engineer|devops|sre|integration engineer|security engineer|data engineer|reliability/.test(
      role,
    )
  ) {
    return "backend";
  }
  if (/full.?stack/.test(role)) return "fullstack";
  if (/^software engineer$|^senior software engineer$/i.test(role.trim())) return "backend";

  if (
    /annotat|labeling|labelling|cognic|data label/.test(t) &&
    !/ignore|historically|once needed|different opening|irrelevant|nearby/.test(t)
  ) {
    return "annotation";
  }
  if (
    /technical support|customer support|help\s*desk|support specialist|inbound inquir|live chat|support hotline|support email|voice support|chat and voice/.test(
      t,
    )
  ) {
    return "support";
  }
  if (
    /billing specialist|billing operations|accounts receivable|chargeback|quote-to-cash|quote to cash|\bzuora\b|month-end close/.test(
      t,
    ) &&
    !/not (a |an )?billing|data pipelines, not billing/i.test(jdText)
  ) {
    return "billing";
  }
  if (
    /product owner|business analyst|technical project manager|user stories|acceptance criteria|product roadmap|\broadmap\b.*\bclient|this is not an engineering role/.test(
      t,
    )
  ) {
    return "product";
  }
  if (
    /benchmark|llm evaluation|model evaluation|swe-bench|terminal bench|ai evaluation specialist|evaluate llm|score trajectories/.test(
      t,
    ) &&
    !/annotat|labeling|labelling|cognic/.test(t)
  ) {
    return "evaluation";
  }
  if (
    /react native|\brn\b|expo\b|eas\b|ios\/android|app store|play store|mobile engineer|flutter|swiftui/.test(
      t,
    )
  ) {
    return "mobile";
  }
  if (/fastapi|django|backend engineer|microservices|rest api/.test(t) && !/frontend|react\b|next\.js/.test(t))
    return "backend";
  if (/frontend|front-end|react\b|next\.js|full.?stack|storybook|core web vitals/.test(t))
    return "fullstack";
  return "generic";
}
