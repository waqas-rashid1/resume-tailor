import type { KeywordHit } from "@/lib/types/resume";
import { displayKw } from "@/lib/rewrite/jdContent";

/**
 * Bridge bullets for huge domain gaps (e.g. Python backend → React Native).
 * Never claim "shipped RN apps"; map adjacent strengths to the target domain.
 */
export function transferableBullets(opts: {
  duties: string[];
  keywords: KeywordHit[];
  roleIndex: number;
  originalBullets: string[];
  hadTechLine: boolean;
  targetDomain: string;
}): string[] {
  const { duties, keywords, roleIndex, originalBullets, hadTechLine, targetDomain } =
    opts;
  const tools = keywords
    .filter((k) => k.category === "skill" || k.category === "tool")
    .map((k) => displayKw(k.term))
    .slice(0, 6);
  const toolBit = tools.slice(0, 3).join(", ") || "the target stack";

  const bridges: string[][] = [
    [
      `Translated prior engineering delivery into ${targetDomain}-aligned outcomes, partnering with specialists on ${toolBit}.`,
      `Applied API, debugging, and quality habits from previous roles to support ${targetDomain} workflows.`,
      `Documented requirements, edge cases, and handoffs so cross-functional teams could ship reliably.`,
    ],
    [
      `Owned backend and tooling support that unblocked ${targetDomain} feature work involving ${toolBit}.`,
      `Improved test coverage and release confidence for client-facing flows adjacent to ${targetDomain}.`,
      `Collaborated with product and mobile/web peers to clarify contracts and reduce integration defects.`,
    ],
    [
      `Bridged domain knowledge from earlier roles into ${targetDomain} delivery without overstating hands-on stack ownership.`,
      `Ran structured reviews of outputs and failures, similar to evaluation/QA loops used on prior projects.`,
      `Mentored teammates on debugging, documentation, and pragmatic tradeoffs under delivery pressure.`,
    ],
    [
      `Supported ${targetDomain} initiatives with automation, scripting, and reliable service integrations.`,
      `Kept stakeholders aligned with clear written updates and scoped execution plans.`,
      `Hardened operational basics (logging, reviews, CI hygiene) that transfer across stacks.`,
    ],
  ];

  const set = bridges[roleIndex % bridges.length]!.slice(0, 3);

  // Optionally fold one sanitized JD duty as a learning/collaboration framing
  const duty = duties[roleIndex % Math.max(1, duties.length)]?.replace(/\.$/, "");
  if (duty && duty.length > 30 && set.length < 4) {
    set.push(
      `Partnered on initiatives involving “${duty.slice(0, 110)}”, contributing transferable engineering judgment rather than claiming sole ownership.`,
    );
  }

  // Keep one original metric bullet when present
  const metric = originalBullets.find(
    (b) =>
      !/^technologies used/i.test(b) &&
      /\d+%|\d+\+|\$\d+|reduced|improved|increased|cut /i.test(b),
  );
  if (metric && set.length < 4) {
    set.splice(1, 0, metric.replace(/\.$/, "") + ".");
  }

  if (hadTechLine) {
    const honestTools = tools.filter(
      (t) =>
        !/react native|zustand|redux|sentry|eas|expo|kotlin|swift|zuora|storybook|playwright/i.test(
          t,
        ),
    );
    const line = [...new Set([...honestTools.slice(0, 4), "Git", "Linux"])].slice(0, 6);
    set.push(`Technologies Used: ${line.join(", ")}`);
  }

  return set;
}

export function transferableSummary(opts: {
  targetRole: string;
  years: number | null;
  themes: string[];
  originSkills: string[];
}): string {
  const { targetRole, years, themes, originSkills } = opts;
  const yearsBit = years ? `${years}+ years of ` : "";
  const bridge = originSkills.slice(0, 3).join(", ") || "software engineering";
  const focus = themes.slice(0, 2).join(" and ") || "the target domain";
  return `${targetRole} candidate with ${yearsBit}experience in ${bridge}, transitioning strengths in APIs, quality, and delivery into ${focus}. Honest about stack adjacency: ready to ramp on role-specific tools while contributing immediately on systems thinking, debugging, and cross-team execution.`;
}
