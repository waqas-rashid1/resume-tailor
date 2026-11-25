import { extractKeywords } from "@/lib/ats/keywords";
import type { AtsResult, KeywordHit, ParsedResume } from "@/lib/types/resume";

function resumeBlob(resume: ParsedResume): string {
  const parts = [
    resume.summary,
    resume.skills.join(" "),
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

function containsTerm(blob: string, term: string): boolean {
  const t = term.toLowerCase();
  if (t.includes(" ") || /[+#./]/.test(t)) {
    return blob.includes(t);
  }
  return new RegExp(`\\b${escapeRegExp(t)}\\b`, "i").test(blob);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
    if (containsTerm(blob, kw.term)) matched.push(kw);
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
