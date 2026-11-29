import {
  detectJdDomain,
  extractJdThemes,
  extractRequiredYears,
  extractTargetRole,
} from "@/lib/ats/role";
import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

function companyFromJd(jdText: string): string | null {
  const m =
    jdText.match(
      /(?:company|org|organization|about)\s*[:\-–—]\s*([^\n|,]{2,60})/i,
    ) ||
    jdText.match(
      /(?:at|@)\s+([A-Z][A-Za-z0-9&.\- ]{1,40}?)(?:\s+[—\-]|\s+is\b|\s*$)/m,
    );
  if (!m?.[1]) return null;
  const c = m[1].replace(/\s+/g, " ").trim();
  if (/remote|hybrid|full[-\s]?time|contract/i.test(c)) return null;
  return c.slice(0, 48);
}

/** One-page Jake-style cover letter from tailored resume + JD. */
export function generateCoverLetter(
  resume: ParsedResume | TailoredResume,
  jdText: string,
): string {
  const name = resume.contact.name || "Candidate";
  const role =
    extractTargetRole(jdText) ||
    resume.contact.title ||
    resume.experience[0]?.title ||
    "the role";
  const company = companyFromJd(jdText) || "your team";
  const themes = extractJdThemes(jdText, 3);
  const years = extractRequiredYears(jdText);
  const domain = detectJdDomain(jdText);
  const highlighted =
    "highlightedSkills" in resume ? resume.highlightedSkills : undefined;
  const skills = (highlighted?.length ? highlighted : resume.skills).slice(0, 5);
  const topBullets = resume.experience
    .flatMap((r) => r.bullets.filter((b) => !/^technologies used/i.test(b)))
    .slice(0, 2)
    .map((b) => b.replace(/\.$/, ""));

  const focus =
    themes.length > 0
      ? themes.join(", ")
      : skills.length
        ? skills.join(", ")
        : "shipping reliable outcomes";

  const yearsBit = years ? `${years}+ years of ` : "";
  const proof =
    topBullets.length > 0
      ? topBullets.map((b) => `• ${b}.`).join("\n")
      : `• Delivered measurable outcomes across ${resume.experience[0]?.company || "recent roles"} in ${focus}.`;

  const close =
    domain === "product"
      ? "I would welcome a conversation about how I can help clarify requirements and drive adoption."
      : domain === "support"
        ? "I would welcome a conversation about improving response quality and customer outcomes."
        : domain === "billing"
          ? "I would welcome a conversation about strengthening quote-to-cash accuracy on your team."
          : "I would welcome a conversation about how I can contribute to this role.";

  const email = resume.contact.email || "";
  const phone = resume.contact.phone || "";
  const contactLine = [phone, email].filter(Boolean).join(" · ");

  return `${name}
${contactLine}

Dear Hiring Manager,

I am writing to apply for the ${role} role at ${company}. I bring ${yearsBit}experience aligned with ${focus}, and I am motivated by the chance to contribute immediately.

Recent work that maps to this opening:
${proof}

I am comfortable collaborating remotely, documenting decisions clearly, and iterating from feedback. ${close}

Thank you for your time and consideration.

Sincerely,
${name}
`;
}
