"use client";

import { ResumePreview } from "@/components/ResumePreview";
import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

type Props = {
  original: ParsedResume | null;
  tailored: TailoredResume | null;
};

export function BeforeAfter({ original, tailored }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ResumePreview resume={original} title="Before" />
      <ResumePreview
        resume={tailored}
        title="After (tailored)"
        printId="print-resume"
        highlightSkills={tailored?.highlightedSkills ?? []}
      />
    </div>
  );
}
