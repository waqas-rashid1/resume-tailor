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
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          Your resume
        </span>
        <textarea
          value={resumeText}
          onChange={(e) => onResumeChange(e.target.value)}
          placeholder={`Jane Doe
jane@email.com · +1-555-0100 · Software Engineer

SUMMARY
Software engineer focused on backend systems.

SKILLS
Languages: Python, TypeScript, SQL
Frameworks: FastAPI, Django, React
Tools: Docker, Git, AWS

EXPERIENCE
Software Engineer
Jan 2022 – Present
Acme, Remote
- Built REST APIs with FastAPI and PostgreSQL
Technologies Used: Python, FastAPI, Docker

EDUCATION
BS Computer Science (2018 – 2022)
State University, City
`}
          className="min-h-72 flex-1 resize-y rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 font-mono text-sm leading-relaxed text-[var(--foreground)] shadow-[var(--shadow-lift)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          Job description
        </span>
        <textarea
          value={jdText}
          onChange={(e) => onJdChange(e.target.value)}
          placeholder="Paste the full job description here…"
          className="min-h-72 flex-1 resize-y rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 font-mono text-sm leading-relaxed text-[var(--foreground)] shadow-[var(--shadow-lift)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
        />
      </label>
    </div>
  );
}
