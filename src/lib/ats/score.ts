import { extractKeywords } from "@/lib/ats/keywords";
import type { AtsResult, KeywordHit, ParsedResume } from "@/lib/types/resume";

function resumeBlob(resume: ParsedResume): string {
  const parts = [
    resume.summary,
    resume.skills.join(" "),
    ...(resume.softSkills ?? []),
    ...resume.experience.flatMap((r) => [
      r.title,
      r.company,
      ...r.bullets,
    ]),
    ...resume.education.flatMap((e) => [e.school, e.degree, ...e.details]),
    ...resume.otherSections.map((s) => `${s.heading} ${s.body}`),
  ];
  return parts.join(" \n ").toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Simple inflection set so annotate≈annotated, design≈designed, etc. */
function termVariants(term: string): string[] {
  const t = term.toLowerCase().trim();
  const out = new Set<string>([t]);
  if (t.includes(" ") || /[+#./]/.test(t)) return [...out];

  // irregulars common in JDs / resumes
  const irregular: Record<string, string[]> = {
    build: ["build", "built", "building", "builds"],
    make: ["make", "made", "making", "makes"],
    write: ["write", "wrote", "written", "writing", "writes"],
    run: ["run", "ran", "running", "runs"],
    lead: ["lead", "led", "leading", "leads"],
    set: ["set", "setting", "sets"],
    keep: ["keep", "kept", "keeping", "keeps"],
    go: ["go", "went", "going", "goes"],
    do: ["do", "did", "done", "doing", "does"],
  };
  if (irregular[t]) return irregular[t]!;

  out.add(`${t}s`);
  out.add(`${t}es`);
  out.add(`${t}ed`);
  out.add(`${t}ing`);
  if (t.endsWith("e")) {
    out.add(`${t}d`);
    out.add(`${t.slice(0, -1)}ing`);
  } else if (t.endsWith("y") && t.length > 3) {
    out.add(`${t.slice(0, -1)}ies`);
    out.add(`${t.slice(0, -1)}ied`);
  } else if (/[bcdfghjklmnpqrstvwxyz][aeiou][bcdfghjklmnpqrstvz]$/.test(t)) {
    out.add(`${t}${t.slice(-1)}ed`);
    out.add(`${t}${t.slice(-1)}ing`);
  }
  // annotate → annotation-ish not needed; annotated covered by +ed
  return [...out];
}

function containsTerm(blob: string, term: string, category?: KeywordHit["category"]): boolean {
  const t = term.toLowerCase();
  if (t.includes(" ") || /[+#./]/.test(t)) {
    return blob.includes(t);
  }
  const variants =
    category === "verb" || category === "skill" || category === "domain"
      ? termVariants(t)
      : [t];
  for (const v of variants) {
    if (new RegExp(`\\b${escapeRegExp(v)}\\b`, "i").test(blob)) return true;
  }
  return false;
}

export function scoreResume(
  resume: ParsedResume,
  jdText: string,
  keywords?: KeywordHit[],
): AtsResult {
  const extracted = keywords ?? extractKeywords(jdText);
  const blob = resumeBlob(resume);

  const matched: KeywordHit[] = [];
  const gaps: KeywordHit[] = [];

  for (const kw of extracted) {
    if (containsTerm(blob, kw.term, kw.category)) matched.push(kw);
    else gaps.push(kw);
  }

  const totalWeight = extracted.reduce((s, k) => s + k.weight, 0) || 1;
  const matchedWeight = matched.reduce((s, k) => s + k.weight, 0);
  const score = Math.round((matchedWeight / totalWeight) * 100);

  return {
    score,
    matched,
    gaps,
    keywords: extracted,
  };
}
