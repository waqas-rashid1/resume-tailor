"use client";

type Props = {
  resumeText: string;
  jdText: string;
  onResumeChange: (v: string) => void;
  onJdChange: (v: string) => void;
};

export function PastePanel({
  resumeText,
  jdText,
  onResumeChange,
  onJdChange,
}: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium tracking-wide text-[var(--muted)]">
          Your resume
        </span>
        <textarea
          value={resumeText}
          onChange={(e) => onResumeChange(e.target.value)}
          placeholder={`Jane Doe
jane@email.com · City · linkedin.com/in/jane

SUMMARY
Software engineer with...

SKILLS
TypeScript, React, Node.js...

EXPERIENCE
Software Engineer — Acme · Jan 2022 - Present
- Built ...
`}
          className="min-h-64 flex-1 resize-y rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 font-mono text-sm leading-relaxed text-[var(--foreground)] outline-none ring-[var(--accent)] placeholder:text-[var(--muted)] focus:ring-2"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium tracking-wide text-[var(--muted)]">
          Job description
        </span>
        <textarea
          value={jdText}
          onChange={(e) => onJdChange(e.target.value)}
          placeholder="Paste the full job description here…"
          className="min-h-64 flex-1 resize-y rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 font-mono text-sm leading-relaxed text-[var(--foreground)] outline-none ring-[var(--accent)] placeholder:text-[var(--muted)] focus:ring-2"
        />
      </label>
    </div>
  );
}
