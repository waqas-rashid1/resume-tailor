"use client";

import { useState } from "react";
import {
  ResumePreview,
  type PageFormat,
} from "@/components/ResumePreview";
import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

type Props = {
  original: ParsedResume | null;
  tailored: TailoredResume | null;
  onTailoredChange?: (next: TailoredResume) => void;
};

export function BeforeAfter({ original, tailored, onTailoredChange }: Props) {
  const [pageFormat, setPageFormat] = useState<PageFormat>("letter");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ResumePreview resume={original} title="Before" />
      <ResumePreview
        resume={tailored}
        title="After (tailored)"
        printId="print-resume"
        highlightSkills={tailored?.highlightedSkills ?? []}
        honestyTerms={(tailored?.honestyFlags ?? []).map((f) => f.term)}
        editable={Boolean(tailored && onTailoredChange)}
        onChange={onTailoredChange}
        pageGuides={Boolean(tailored)}
        pageFormat={pageFormat}
        onPageFormatChange={setPageFormat}
      />
    </div>
  );
}
