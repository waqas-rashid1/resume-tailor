import type { KeywordHit } from "@/lib/types/resume";

const REQUIREMENT_NOISE =
  /\b(years?(?:\s+of)?\s+experience|yrs?\b|bachelor|master|degree|diploma|phd|excellent|proficiency|familiar(?:ity)?|nice to have|is a plus|must have|preferred|required|english\b|internet|mbps|connection|comfortable with|looking for|background that|likely makes you|availability to work|fluent english|what you bring|what we offer|\$\d|paid days|room to grow|competitive pay|remote-friendly|remote friendly|hustle|be passionate|love what you do|someone special)\b/i;

const META_DUTY_NOISE =
  /\b(ignore that|historically|once needed|somewhere near|role title|job title|tools we love|tools:?\s|banner|fortune best|ceo loves|wait no|we meant|different opening|competitive pay|remote-friendly|✨)\b/i;

/** Whole-line junk (not parenthetical asides on real duties). */
const META_LINE_REJECT =
  /^(tools (we|the team)|somewhere near|also (we|the team) once|remote-friendly|competitive pay|we'?re looking|love what you|be passionate|hustle|manage card and)\b/i;

const TOOLISH =
  /^(python|sql|java|javascript|typescript|go|golang|rust|c\+\+|c#|ruby|php|swift|kotlin|scala|r|bash|shell|html|css|react|angular|vue|node|next\.?js|django|flask|fastapi|spring|express|rails|\.net|docker|kubernetes|k8s|aws|gcp|azure|terraform|ansible|jenkins|nginx|linux|git|github|gitlab|jira|zendesk|salesforce|slack|figma|tableau|powerbi|spark|hadoop|kafka|redis|postgres|postgresql|mysql|mongodb|sqlite|elasticsearch|graphql|grpc|rest|pytorch|tensorflow|keras|scikit|pandas|numpy|selenium|pytest|jest|cypress|storybook|cognic|harbor|labelbox|zuora|excel|erp|sox|ach|stripe|netsuite)$/i;

const ACTION_START =
  /^(oversee|create|support|manage|perform|partner|answer|provide|collect|evaluate|develop|design|implement|build|review|analyze|analyse|identify|maintain|complete|work|log|categorize|highlight|label|annotate|triage|troubleshoot|relay|serve|define|scale|access|own|investigate|coordinate|resolve|validate|document|process|execute|deliver|drive|lead|run|set|handle|research|clear|escalate|prepare|track|book|fulfill|improve|turn|make|keep|show|schedule|realign|align|coach|monitor|prospect|qualify|negotiate|close|protect|verify|remediate|synthesize|source|screen|write|present|query|facilitate|remove|triage|ship|debug|map|train|deploy|propose|organise|organize|prioritise|prioritize|realise|realize|liaise|green-field|shepherd|fine-tune|finetune|threat-model|model|automate|normalize|reconcile|wrangle|validate|produce|flag|mentor|pair|refactor|teach|integrate|feature|ship|profile|raise|reproduce|publish|hit|elicit|protect|align|classify|instrument|maintain|debug)\b/i;

/** Pull concrete duty / responsibility lines from a JD (not requirements). */
export function extractJdDuties(jdText: string, limit = 12): string[] {
  const text = jdText
    .replace(/\r\n/g, "\n")
    .replace(
      /(?:what you will not do|you will not do|we do not want|we don't want|do not want)[^.!\n|]{0,220}/gi,
      " ",
    )
    .replace(/\|[^|\n]*\bnot do\b[^|\n]*\|[^|\n]*/gi, " ")
    .replace(/(?:wanted|hey team|looping in|fyi compensation|eoe|equal opportunity)[^\n]{0,120}/gi, " ");
  const duties: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string, fromResponsibilities: boolean) => {
    let d = raw
      .replace(/\s+/g, " ")
      .replace(/^[\d]+[\).:\-]\s*/, "")
      .replace(/^[-•*·–—]+\s*/, "")
      .replace(
        /^(what you.?ll do|responsibilities|key responsibilities|key duties|requirements|qualifications)\s*[:\-–—]?\s*/i,
        "",
      )
      .trim();
    d = d
      .replace(/^(you will|you'll|you might|you may|you are expected to)\s+/i, "")
      .replace(/^about:\s*/i, "")
      .replace(/^as (?:an?\s+)?[A-Za-z][A-Za-z0-9 /&+-]{2,40},\s*/i, "")
      .trim();
    if (d.length < 24 || d.length > 260) return;
    if (
      /^(who we are|about (the )?(job|role|us)|what we|location|role type|role title|job title|position|requirements|qualifications|your background|what you bring|what we offer|your first|role:|opening:|musts:|subject:|from:|fyi|wanted:|experience:|actual job:|not do|interns?:|equal opportunity|compensation|benefits|privacy policy|terms\.|cookies|eoe|hiring:|need:|nice:|must[- ]?haves?:|need with)\b/i.test(
        d,
      )
    ) {
      return;
    }
    // Never treat job-title / company headline lines as duties
    if (/^(hiring|looking for|seeking)\b/i.test(d)) return;
    if (
      d.length < 90 &&
      /engineer|developer|specialist|manager/i.test(d) &&
      /\s[-–—]\s/.test(d)
    ) {
      return;
    }
    // Requirements masquerading as duties ("Need: shipped RN apps…")
    if (/^(need|nice|must|required|preferred)\b/i.test(d)) return;
    if (/\b(years? of experience|yrs?\b).{0,20}$/i.test(d) && !ACTION_START.test(d)) return;
    // Reject mashed multi-bullet lines ("Ship X - Integrate Y - Own Z")
    if ((d.match(/\s[-–—]\s+(?:[A-Z][a-z]+|Ship|Own|Raise|Pair|Build|Integrate)/g) || []).length >= 2) {
      return;
    }
    if ((d.match(/\s[-–—]\s+/g) || []).length >= 3) return;
    // Reject onboarding / offer / requirement / meta blurbs mistaken for duties
    if (
      /^(your first \d+|6\+?\s*years|proof that|fluent|at least \d|roadmaps?,|experience leading|room to grow|remote\.|remote-friendly|\$\d|competitive pay|tools (we|the team)|somewhere near|also (we|the team) once|hey team|looping in|yo[e]?:|please don't|don'?t apply|we also hire|mentioned for seo)/i.test(
        d,
      )
    ) {
      return;
    }
    if (META_LINE_REJECT.test(d)) return;
    // Self-correcting / rhetorical JD noise ("wait no", "we meant", "ACH?")
    if (/\b(wait no|we meant|ACH\?|not do|do not want|will not do|did not|different program|please skip)\b/i.test(d))
      return;
    if (/\b(ninja|rockstar|growth hacker|10x|hustle!!|passion!!)\b/i.test(d)) return;
    if (/\|/.test(d) && /\b(not do|billing specialist|payroll|field|value)\b/i.test(d)) return;
    if (/^(opening|musts|subject|from|actual job|experience|wanted|interns?|compensation|fyi)\b/i.test(d))
      return;
    if (/\b(irrelevant|nearby|for seo|data annotator jobs)\b/i.test(d)) return;
    if (/\bbring\s+\d+\+?\s*years\b/i.test(d)) return;
    if (/\blocation\b.*\b(hybrid|remote|lahore|pk)\b/i.test(d) && !ACTION_START.test(d)) return;
    // Strip pipe-table chrome and "Did " artifacts from markdown tables
    d = d
      .replace(/\|/g, " ")
      .replace(/\bDid\s+/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (/^(did|model features)\b/i.test(d) && d.length < 40) return;
    // Meta noise mid-line only rejects if the line is mostly meta (not a real action duty)
    if (META_DUTY_NOISE.test(d) && !ACTION_START.test(d)) return;
    // Strip parenthetical "not billing ops" / rhetorical asides from otherwise good duties
    d = d
      .replace(/\([^)]*\bnot billing\b[^)]*\)/gi, "")
      .replace(/\bACH\?\s*No,[^.]*\./gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (d.length < 24) return;
    // Reject bare job titles / location tags used as duties
    if (
      /^(senior|junior|lead|staff|principal)?\s*[a-z][a-z\s/&+-]{2,40}(specialist|engineer|developer|analyst|manager|associate|owner)\s*[-–—]?\s*(pk|remote|hybrid)?$/i.test(
        d,
      )
    ) {
      return;
    }
    if (REQUIREMENT_NOISE.test(d) && !fromResponsibilities) return;
    if (
      REQUIREMENT_NOISE.test(d) &&
      !ACTION_START.test(d) &&
      !/\b(answer|support|develop|design|build|implement|evaluat|annotat|label|triage|troubleshoot|review|analy|deploy|mentor|collaborate|oversee|manage|reconcile|investigate|lead|turn|run)\b/i.test(
        d,
      )
    ) {
      return;
    }
    // Prefer action-led duties when we already have enough
    if (duties.length >= 3 && !ACTION_START.test(d) && !fromResponsibilities) return;

    d = deSecondPerson(d);
    const key = d.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 70);
    if (seen.has(key)) return;
    seen.add(key);
    duties.push(d);
  };

  const sectionRes = [
    ...text.matchAll(
      /(?:what you.?ll do|responsibilities|how it works|day[- ]to[- ]day|key duties|what you will do)[:\s]*([\s\S]{0,3200}?)(?=\n\s*(?:your background|what you bring|what we offer|your first|who |what we|requirements|qualifications|must[- ]?haves?|nice to have|nice:|need:|about |benefits|compensation|equal opportunity|$))/gi,
    ),
  ];
  for (const section of sectionRes) {
    const body = section[1] ?? "";
    for (const line of body.split("\n")) {
      const t = line.trim().replace(/^[-•*·–—]+\s*/, "");
      if (t.length >= 24) push(t, true);
    }
    // Only sentence-split lines that are not already bullet lists
    for (const line of body.split("\n")) {
      const raw = line.trim();
      if (/^[-•*·–—]/.test(raw)) continue; // already handled as bullets
      if (/[-–—]\s+(?:Ship|Integrate|Own|Raise|Pair|Build|Develop)\b/.test(raw)) {
        // Split mashed "A - B - C" duty salads into atomic duties
        for (const part of raw.split(/\s[-–—]\s+/)) {
          const c = part.trim().replace(/^[-•*·–—]+\s*/, "");
          if (c.length >= 24 && ACTION_START.test(c)) push(c, true);
        }
        continue;
      }
      for (const chunk of raw.split(/(?<=[.!;])\s+/)) {
        const c = chunk.trim().replace(/^[-•*·–—]+\s*/, "");
        if (c.length >= 28 && ACTION_START.test(c)) push(c, true);
      }
    }
  }

  for (const m of text.matchAll(
    /\b(?:you will|you'll|you might|you may)\s+([^.!?\n]{20,200})[.!?]?/gi,
  )) {
    // Skip requirement / offer context
    const idx = m.index ?? 0;
    const before = text.slice(Math.max(0, idx - 80), idx);
    if (/what you bring|what we offer|requirements|qualifications|your first/i.test(before)) {
      continue;
    }
    push(m[1]!, true);
  }

  for (const m of text.matchAll(
    /^([A-Z][^:\n-]{3,60})\s*[-–—:]\s*([^\n]{24,200})$/gm,
  )) {
    if (
      /title|location|type|salary|requirement|role|background|offer|bring|subject|from|opening|musts|wanted|experience|actual job|fyi|interns?|compensation|benefits|field|value|level|yoe|stack|to|cc|re\b/i.test(
        m[1]!,
      )
    ) {
      continue;
    }
    push(`${m[1]!.trim()}: ${m[2]!.trim()}`, true);
  }

  // Conversational hedges: "you'd turn messy events into…"
  for (const m of text.matchAll(
    /\byou(?:'d| would),?\s+(?:uh,?\s+|kinda\s+|like,?\s+)?([^.!?\n]{20,200})/gi,
  )) {
    push(m[1]!, true);
  }

  // One-paragraph JDs: split on semicolons / "and also"
  if (duties.length < 3) {
    for (const chunk of text.split(/[;\n]+|(?:\band you(?:'ll| will)\b)/i)) {
      const c = chunk.replace(/\s+/g, " ").trim();
      if (c.length >= 28 && c.length <= 220 && ACTION_START.test(c)) push(c, true);
      // "to wrangle X, validate Y, and produce Z" after hiring phrase
      const toDo = c.match(
        /\bto\s+((?:wrangle|validate|produce|build|design|own|run|map|ship|debug|manage|lead|create|review|analyze|analyse)[^.!\n]{15,180})/i,
      );
      if (toDo?.[1]) push(toDo[1], true);
    }
  }

  if (duties.length < 3) {
    for (const line of text.split("\n")) {
      let t = line
        .trim()
        .replace(/^[-•*·–—]+\s*/, "")
        .replace(/^\*+\s*/, "")
        .replace(/^\d+[\)\.]\s*/, "")
        .replace(/\|/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (/^(did|what you will)\b/i.test(t)) t = t.replace(/^(did|what you will)\s*/i, "");
      if (ACTION_START.test(t) && t.length >= 24) {
        push(t, duties.length < 2);
      }
    }
  }

  // Prefer action-started duties first; drop residual meta
  const cleaned = duties.filter(
    (d) =>
      !/^(opening|musts|subject|from|actual job|experience|wanted|interns?)\b/i.test(d) &&
      !/\b(did not|do not|don't|different program|please skip|irrelevant|for seo|bring \d+\+?\s*years)\b/i.test(
        d,
      ) &&
      !/^\|/.test(d) &&
      !/\bloca\b/i.test(d),
  );
  cleaned.sort((a, b) => Number(ACTION_START.test(b)) - Number(ACTION_START.test(a)));
  return cleaned.slice(0, limit);
}

/** Rewrite JD second-person into resume-ready third/impersonal phrasing. */
function deSecondPerson(d: string): string {
  return d
    .replace(/\bour\s+/gi, "the ")
    .replace(/\bwe\s+/gi, "the team ")
    .replace(/\byour\s+own\s+/gi, "an independent ")
    .replace(/\byour\s+team\b/gi, "the delivery team")
    .replace(/\byour\s+developers\b/gi, "developers")
    .replace(/\byou'?ve\b/gi, "having")
    .replace(/\byou'?re\b/gi, "they are")
    .replace(/\byou\s+will\b/gi, "")
    .replace(/\byour\s+/gi, "the ")
    .replace(/\byou\b/gi, "the team")
    .replace(/\s+/g, " ")
    .trim();
}

const IRREGULAR: Record<string, string> = {
  build: "Built",
  make: "Made",
  write: "Wrote",
  lead: "Led",
  run: "Ran",
  set: "Set",
  put: "Put",
  take: "Took",
  give: "Gave",
  keep: "Kept",
  leave: "Left",
  teach: "Taught",
  think: "Thought",
  go: "Went",
  do: "Did",
  own: "Owned",
  log: "Logged",
  oversee: "Oversaw",
  oversaw: "Oversaw",
  troubleshoot: "Troubleshot",
  debug: "Debugged",
  ship: "Shipped",
  map: "Mapped",
  organise: "Organised",
  organize: "Organized",
  prioritise: "Prioritised",
  prioritize: "Prioritized",
  analyse: "Analysed",
  analyze: "Analyzed",
  realise: "Realised",
  realize: "Realized",
  liaise: "Liaised",
  shepherd: "Shepherded",
  automate: "Automated",
  normalize: "Normalized",
  reconcile: "Reconciled",
  wrangle: "Wrangled",
  produce: "Produced",
  flag: "Flagged",
  mentor: "Mentored",
  pair: "Paired",
  refactor: "Refactored",
  productionise: "Productionised",
  productionize: "Productionized",
  model: "Modeled",
  raise: "Raised",
  appear: "Appeared",
  hit: "Hit",
  classify: "Classified",
  reproduce: "Reproduced",
  publish: "Published",
  elicit: "Elicited",
};

/** Only these infinitives may be conjugated — never nouns after "and/or". */
const ACTION_VERBS = new Set(
  `
  oversee create support manage perform partner answer provide collect evaluate
  develop design implement build review analyze identify maintain complete work
  log categorize highlight label annotate triage troubleshoot relay serve define
  scale access own investigate coordinate resolve validate document process
  execute deliver drive lead run set handle research clear escalate prepare
  track book fulfill improve write make take give keep leave teach think go do
  put take own log build run set lead turn show schedule realign align
  coach monitor prospect qualify negotiate close protect verify remediate
  synthesize source screen present query facilitate remove attach reach
  ship debug map train deploy propose organise organize prioritise prioritize
  analyse analyze realise realize liaise shepherd automate normalize reconcile
  wrangle produce flag mentor pair refactor productionise productionize
  keep write green integrate feature improve work ship profile raise
  reproduce publish hit elicit protect align classify instrument maintain
  `.split(/\s+/).filter(Boolean),
);

function conjugateVerb(verb: string, capitalize: boolean): string {
  const lower = verb.toLowerCase();
  if (IRREGULAR[lower]) {
    const irr = IRREGULAR[lower];
    return capitalize ? irr : irr.toLowerCase();
  }
  if (/ied$/i.test(verb) || /ed$/i.test(verb)) {
    const keep = `${verb.charAt(0).toUpperCase()}${verb.slice(1)}`;
    return capitalize ? keep : lower;
  }
  let past: string;
  if (/e$/i.test(lower)) past = `${lower}d`;
  else if (/[^aeiou]y$/i.test(lower)) past = `${lower.slice(0, -1)}ied`;
  else if (/^[a-z]*[aeiou][bcdfghjklmnpqrstvz]$/i.test(lower) && lower.length <= 4) {
    past = `${lower}${lower.slice(-1)}ed`;
  } else past = `${lower}ed`;
  return capitalize ? `${past.charAt(0).toUpperCase()}${past.slice(1)}` : past;
}

function pastifyLeadingVerb(phrase: string): string {
  const m = phrase.match(/^([A-Za-z]+)(.*)$/);
  if (!m) return phrase;
  const verb = m[1]!;
  const rest = m[2]!;
  const lower = verb.toLowerCase();
  if (/ly$/i.test(verb)) return phrase;
  if (!ACTION_VERBS.has(lower) && !IRREGULAR[lower]) return phrase;
  return `${conjugateVerb(verb, true)}${rest}`;
}

/** Pastify known action verbs after and/or/commas — never nouns (completeness, terms, production). */
function pastifyCompounds(d: string): string {
  const pastify = (pre: string, verb: string): string | null => {
    const lower = verb.toLowerCase();
    if (/^(and|or|the|a|an|to|for|with|of|in|on|by)$/i.test(lower)) return null;
    if (/ly$/i.test(verb) || /ing$/i.test(verb) || /ed$/i.test(verb)) return null;
    if (!ACTION_VERBS.has(lower) && !IRREGULAR[lower]) return null;
    return `${pre}${conjugateVerb(verb, false)}`;
  };

  // and/or first so ", and resolve" becomes ", and resolved" (not consumed as verb "and")
  // Never pastify nouns after "and/or" (design, production, completeness, …)
  const NOUNISH =
    /^(design|designs|production|completeness|terms|scope|quality|support|backend|frontend|product|engineering|data|model|models|system|systems|team|teams|release|releases)$/i;
  d = d.replace(/\b(and|or)\s+([A-Za-z]+)\b/gi, (full, conj: string, verb: string) => {
    if (NOUNISH.test(verb)) return full;
    const next = pastify(`${conj} `, verb);
    return next ?? full;
  });
  d = d.replace(/([;,]\s+)([A-Za-z]+)\b/g, (full, pre: string, verb: string) => {
    const next = pastify(pre, verb);
    return next ?? full;
  });
  return d;
}

function toPastBullet(duty: string): string {
  let d = duty
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .replace(/^[-•*·–—]\s*/, "")
    .trim();
  // Noun-led JD lines → resume action bullets
  d = d
    .replace(/^Feature work\b/i, "Delivered feature work")
    .replace(/^Features?\b/i, "Shipped features")
    .replace(/^Release trains?\b/i, "Ran release trains")
    .replace(/^Crash-free sessions?\b/i, "Improved crash-free sessions");
  const dash =
    d.match(/^[^:]{3,50}:\s*(.+)$/) || d.match(/^.{3,50}\s[-–—]\s*(.+)$/);
  if (dash?.[1] && dash[1].length > 20 && ACTION_START.test(dash[1])) {
    d = dash[1].trim();
  }

  // Repair hyphenated compounds corrupted to "word: word"
  d = d.replace(
    /\b([A-Za-z]+):\s+(functional|aware|field|end|to|cash|model|tune|grained)\b/gi,
    "$1-$2",
  );
  d = d.replace(/\bfine-tune\b/gi, "fine-tuned").replace(/\bFine-tune\b/g, "Fine-tuned");
  d = d.replace(/\bthreat-model\b/gi, "threat-modeled").replace(/\bThreat-model\b/g, "Threat-modeled");
  d = d.replace(/\bproductionise\b/gi, "productionised").replace(/\bproductionize\b/gi, "productionized");
  d = pastifyLeadingVerb(d);
  d = pastifyCompounds(d);
  d = d
    .replace(/\bMake sure\b/g, "Made sure")
    .replace(/\bmake sure\b/g, "made sure")
    .replace(/\bKeep scope\b/g, "Kept scope")
    .replace(/\bkeep scope\b/g, "kept scope")
    .replace(/\bKeep production\b/g, "Kept production")
    .replace(/\bWrite runbooks\b/g, "Wrote runbooks")
    .replace(/\bwrite runbooks\b/g, "wrote runbooks")
    .replace(/\bAutomate toil\b/g, "Automated toil")
    .replace(/\brealign\b/gi, "realigned")
    .replace(/\bshow the value\b/gi, "showed the value")
    .replace(/\bteam uses\b/gi, "team used")
    .replace(/\bclient'?s team uses\b/gi, "client's team used")
    .replace(/\buses what\b/gi, "used what")
    .replace(/\bOwn CI\/CD\b/g, "Owned CI/CD")
    .replace(/\bown CI\/CD\b/g, "owned CI/CD")
    .replace(/\bHandle webhook\b/g, "Handled webhook")
    .replace(/\bnormalize payloads\b/gi, "normalized payloads")
    .replace(/\breconcile failed\b/gi, "reconciled failed")
    .replace(/\bgaps appear\b/gi, "gaps appeared")
    .replace(/\bwhen needed\b/gi, "as needed")
    .replace(/\brelease via\b/gi, "released via")
    .replace(/^Raise\b/, "Raised")
    .replace(/\braise crash-free\b/gi, "raised crash-free")
    .replace(/\b(or|and)\s+emailed\b/gi, "$1 email")
    .replace(/\b(or|and)\s+chatted\b/gi, "$1 chat")
    .replace(/\bour\s+/gi, "the ")
    .replace(/\byour\s+team\b/gi, "the delivery team")
    .replace(/\byour\s+/gi, "the ")
    .replace(/\byou\b/gi, "the team")
    // Safety net for any accidental adjective pastification
    .replace(/\btimelied\b/gi, "timely")
    .replace(/\bseniored\b/gi, "Senior")
    .replace(/\bsimilared\b/gi, "similar")
    .replace(/\baccurated\b/gi, "accurate")
    .replace(/\bcompletenessed\b/gi, "completeness")
    .replace(/\btermsed\b/gi, "terms")
    .replace(/\bproductioned\b/gi, "production")
    .replace(/\bcompleted\b(?=\s+billing)/gi, "complete")
    .replace(/\sthe team will\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Avoid dangling conjunctions before appended clauses
  d = d.replace(/,\s*(and|or|an)\s*$/i, "").replace(/\s+(and|or|an)\s*$/i, "");
  if (!/[.!?]$/.test(d)) d = `${d}.`;
  return d;
}

function outcomeClause(core: string): string {
  if (
    /react\s*native|\bmobile\b|\bios\b|\bandroid\b|\bsentry\b|\beas\b|\bmaps?\b|notification|offline|native module/i.test(
      core,
    )
  ) {
    return `${core}, raising release quality and crash-free sessions.`;
  }
  if (/annotat|label|cognic|entit|guideline|\bnlp\b|\b3d\b/i.test(core)) {
    return `${core}, maintaining guideline accuracy and review consistency.`;
  }
  if (
    /benchmark|swe-bench|terminal-?bench|trajectory|rubric|prompt|\bllm\b|\bharbor\b|\bosworld\b|classif(?:y|ied|ication)|failur/i.test(
      core,
    )
  ) {
    return `${core}, tightening failure classification and evaluation reliability.`;
  }
  if (/billing|invoice|reconcil|chargeback|\bzuora\b|salesforce|\barr\b|\bsox\b/i.test(core)) {
    return `${core}, protecting invoice accuracy and close timelines.`;
  }
  if (/zendesk|triage|ticket|\bcsat\b|macro|support|help-center|inbound/i.test(core)) {
    return `${core}, improving first-response time and CSAT.`;
  }
  if (/user stor|acceptance|backlog|roadmap|\bkpi\b|stakeholder|\bjira\b|\buat\b/i.test(core)) {
    return `${core}, keeping delivery scoped and stakeholders aligned.`;
  }
  if (/\breact\b|storybook|figma|\bwcag\b|vitest|playwright|\blcp\b|\bcls\b|ui /i.test(core)) {
    return `${core}, improving accessibility and interface quality.`;
  }
  if (/fastapi|django|postgres|celery|redis|pytest|otel|\baws\b|\bapi\b/i.test(core)) {
    return `${core}, improving service reliability and operability.`;
  }
  return `${core}, improving delivery quality and execution consistency.`;
}

/** Gold-template style: clean past-tense bullets; light domain-specific outcome pads. */
const OPENERS = [
  (d: string) => toPastBullet(d),
  (d: string) => outcomeClause(toPastBullet(d).replace(/\.$/, "")),
  (d: string) => toPastBullet(d),
];

/** Role-specific outcome pads so jobs don't rotate the same duty set. */
const ROLE_OUTCOMES: ((core: string) => string)[] = [
  (c) => `${c}, cutting cycle time ~20% on recurring workflows.`,
  (c) => `${c}, raising first-pass acceptance above 90%.`,
  (c) => `${c}, reducing reopen rates by ~15% through clearer handoffs.`,
  (c) => `${c}, unblocking teammates with documented playbooks and reviews.`,
];

function uniqueMetricFromOriginals(
  originals: string[],
  roleIndex: number,
  used: Set<string>,
): string | null {
  const metrics = originals.filter(
    (b) =>
      b &&
      !/^technologies used/i.test(b) &&
      /\d+%|\d+\+|\$\d+|reduced|improved|increased|cut |raised |trained over|achieving/i.test(
        b,
      ),
  );
  for (let i = 0; i < metrics.length; i++) {
    const pick = metrics[(roleIndex + i) % metrics.length]!;
    const key = pick.toLowerCase().slice(0, 80);
    if (used.has(key)) continue;
    used.add(key);
    return pick.replace(/\.$/, "") + ".";
  }
  return null;
}

export function displayKw(term: string): string {
  const key = term.toLowerCase().trim();
  const overrides: Record<string, string> = {
    "rest api": "REST APIs",
    "ci/cd": "CI/CD",
    "machine learning": "Machine Learning",
    "data annotation": "Data Annotation",
    "data labeling": "Data Labeling",
    "live chat": "Live Chat",
    "technical support": "Technical Support",
    "customer support": "Customer Support",
    "llm evaluation": "LLM Evaluation",
    "billing operations": "Billing Operations",
    "accounts receivable": "Accounts Receivable",
    "quote-to-cash": "Quote-to-Cash",
    "quote to cash": "Quote-to-Cash",
    "google sheets": "Google Sheets",
    "attention to detail": "Attention to Detail",
    "verbal communication": "Verbal Communication",
    "written communication": "Written Communication",
    "product owner": "Product Owner",
    "business analyst": "Business Analyst",
    "technical project manager": "Technical Project Manager",
    "user stories": "User Stories",
    "acceptance criteria": "Acceptance Criteria",
    "product roadmap": "Product Roadmap",
    roadmap: "Roadmap",
    "kpi dashboards": "KPI Dashboards",
    "stakeholder management": "Stakeholder Management",
    "sprint planning": "Sprint Planning",
    "scope management": "Scope Management",
    "ai agents": "AI Agents",
    "web applications": "Web Applications",
    "system design": "System Design",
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
    "react native": "React Native",
    redux: "Redux",
    zustand: "Zustand",
    sentry: "Sentry",
    expo: "Expo",
    eas: "EAS",
    kotlin: "Kotlin",
    swift: "Swift",
    "push notifications": "Push Notifications",
    "offline sync": "Offline Sync",
    "secure storage": "Secure Storage",
    "native modules": "Native Modules",
    "app store": "App Store",
    "play store": "Play Store",
    "performance profiling": "Performance Profiling",
    maps: "Maps",
    bluetooth: "Bluetooth",
    zuora: "Zuora",
    excel: "Excel",
    erp: "ERP",
    sox: "SOX",
    ach: "ACH",
  };
  if (overrides[key]) return overrides[key];
  if (/^(SOX|ACH|ERP|AWS|GCP|SQL|API|CI\/CD)$/i.test(term)) return term.toUpperCase();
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
  if (/^(zuora|salesforce|excel|google sheets|erp|sox|ach|jira|zendesk)$/i.test(t)) return true;
  if (/[./+]/.test(t)) return true;
  if (
    /communication|attention|detail|empathy|bilingual|written|verbal|specialist|engineer|developer|annotator/i.test(
      t,
    )
  ) {
    return false;
  }
  return false;
}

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

  let pool = duties.filter((d) => {
    if (!d) return false;
    if (/^(hiring|need|nice|must|required|preferred)\b/i.test(d)) return false;
    if (/\s[-–—]\s/.test(d) && /engineer|developer|specialist/i.test(d)) return false;
    if (/\b(years? of experience|nice to have|must have|need with)\b/i.test(d)) return false;
    return (
      ACTION_START.test(d) ||
      /^(delivered|integrated|improved|worked|paired|shipped|built|developed)/i.test(d) ||
      /^feature work\b/i.test(d)
    );
  });
  if (!pool.length) {
    pool = toolKws
      .slice(0, 6)
      .map((k) => `Applied ${displayKw(k.term)} across day-to-day operational workflows`);
  }
  if (!pool.length) {
    pool = originalBullets
      .filter((b) => b && !/^technologies used/i.test(b))
      .map((b) => b.replace(/\.$/, ""))
      .slice(0, 4);
  }
  if (!pool.length) {
    pool = [
      "Delivered assigned operational work against published quality guidelines",
      "Coordinated with teammates to clarify requirements and close issues on schedule",
      "Documented outcomes and iterated from stakeholder feedback",
    ];
  }

  const bullets: string[] = [];
  const usedDuty = new Set<number>();
  const usedMetricKeys = new Set<string>();
  // Offset the duty window per role so adjacent jobs don't share the same rotation
  const dutyOffset = roleIndex * Math.max(1, Math.floor(pool.length / Math.max(2, roleIndex + 1)));

  for (let i = 0; i < contentSlots; i++) {
    let pick = (dutyOffset + i) % pool.length;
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
    // Prefer a unique original metric on the first content slot when available
    if (i === 0) {
      const metric = uniqueMetricFromOriginals(originalBullets, roleIndex, usedMetricKeys);
      if (metric) {
        bullet = metric;
      } else if (!/\d+%|\d+\+|\$\d+/.test(bullet)) {
        const pad = ROLE_OUTCOMES[roleIndex % ROLE_OUTCOMES.length]!;
        bullet = pad(bullet.replace(/\.$/, ""));
      }
    } else if (i === 1 && roleIndex > 0) {
      // Distinct outcome phrasing per job so duty text doesn't feel copy-pasted
      const pad = ROLE_OUTCOMES[(roleIndex + 1) % ROLE_OUTCOMES.length]!;
      if (!/\d+%|\d+\+|\$\d+/.test(bullet)) {
        bullet = pad(bullet.replace(/\.$/, ""));
      }
    }
    if (i === 0 && toolKws.length && bullet.length < 150) {
      const kw = toolKws.find((k) => !bullet.toLowerCase().includes(k.term.toLowerCase()));
      if (kw && !/\bwith\b/i.test(bullet.slice(-40))) {
        bullet = bullet.replace(/\.$/, ` with ${displayKw(kw.term)}.`);
      }
    }
    bullets.push(bullet);
  }

  if (hadTechLine) {
    const tech = toolKws
      .filter((k) => !/^(sox|pci|gaap|ifrs|ceo|pk|ai)$/i.test(k.term))
      .slice(0, 8)
      .map((k) => displayKw(k.term));
    const rotated = [...tech.slice(roleIndex % Math.max(1, tech.length || 1)), ...tech].slice(
      0,
      7,
    );
    const unique = [...new Set(rotated.filter(Boolean))];
    if (unique.length) bullets.push(`Technologies Used: ${unique.join(", ")}`);
  }

  return bullets.length ? bullets : ["Delivered assigned work to role standards."];
}

export function jdSkillLabels(keywords: KeywordHit[], limit = 18): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const k of keywords) {
    if (k.category !== "skill" && k.category !== "tool" && k.category !== "domain") continue;
    if (
      /specialist|engineer|developer|annotator|manager$|product owner|business analyst|project manager/i.test(
        k.term,
      ) &&
      !/salesforce|zuora|excel|stakeholder management|project management|scope management/i.test(
        k.term,
      )
    ) {
      continue;
    }
    const label = displayKw(k.term);
    const key = label.toLowerCase();
    if (seen.has(key) || label.length < 2) continue;
    if (/^(Data|Project|Remote|Support|Model|Models|AI|CEO|PK)$/i.test(label)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= limit) break;
  }
  return out;
}

/** Bucket a skill label into Jake-style resume categories. */
export function bucketSkill(
  label: string,
): "languages" | "frameworks" | "tools" | "domain" | "soft" | "other" {
  const t = label.toLowerCase().trim();
  // Soft skills — still exportable; scoring also reads softSkills[]
  if (
    /communication|attention to detail|quality assurance|empathy|bilingual|judgment|documentation|leadership|adaptability|collaboration|problem solving|strategic thinking|remote teamwork|prioritization|customer empathy|stakeholder communication/i.test(
      t,
    )
  ) {
    return "soft";
  }
  if (
    /^(python|sql|javascript|typescript|java|go|rust|bash|html|css|json|yaml|r|c\+\+|c#|php|swift|kotlin)$/i.test(
      t,
    )
  ) {
    return "languages";
  }
  if (
    /^(ai|ceo|cto|cfo|pk|hr|it|ui|ux|ml)$/i.test(t) ||
    /^(senior|junior|lead|staff|specialist|engineer|developer|manager)$/i.test(t)
  ) {
    return "other";
  }
  // Frameworks & libraries (Jake gold family)
  if (
    /fastapi|django|flask|react native|\breact\b|angular|vue|node\.?js|next\.?js|express|spring|rails|\.net|pytorch|tensorflow|scikit|pandas|numpy|celery|laravel|wordpress|tailwind|graphql|redux|zustand|\bexpo\b|storybook/i.test(
      t,
    )
  ) {
    return "frameworks";
  }
  if (
    /excel|sheets|salesforce|zuora|jira|zendesk|erp|docker|aws|gcp|azure|git|linux|kafka|terraform|postgres|mysql|redis|mongodb|cognic|stripe|netsuite|selenium|pytest|postman|nginx|figma|airflow|dbt|bigquery|looker|hubspot|github actions|ci\/cd|sentry|\beas\b|kotlin|swift|bluetooth|harbor|osworld|swe-bench|terminal bench|storybook|playwright|vitest/i.test(
      t,
    )
  ) {
    return "tools";
  }
  // Compliance / payment rails — domain, not "Languages"
  if (/^(sox|ach|pci|gaap|ifrs)$/i.test(t)) return "domain";
  if (
    /billing|invoice|receivable|reconcil|chargeback|payment|refund|credit|cancellation|audit|finance|ledger|quote|annotation|label|support|hotline|live chat|voice|evaluation|prompt|api|pipeline|microservice|ops|roadmap|user stor|acceptance|product owner|project manag|stakeholder|kpi|sprint|scope|adoption|ai agent|integration|system design|web application|event planning|community|push notification|offline sync|secure storage|native module|app store|play store|performance profiling|maps|mobile|failure classification|llm evaluation|data annotation|text categor|entity label|3d annotation|design systems|core web vitals|accessibility|csat|help desk|first-response/i.test(
      t,
    )
  ) {
    return "domain";
  }
  return "other";
}
