"use client";

import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

type Props = {
  resume: ParsedResume | TailoredResume | null;
  title: string;
  printId?: string;
  highlightSkills?: string[];
};

export function ResumePreview({
  resume,
  title,
  printId,
  highlightSkills = [],
}: Props) {
  if (!resume) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
        {title} will appear here after you tailor.
      </div>
    );
  }

  const highlight = new Set(highlightSkills.map((s) => s.toLowerCase()));

  return (
    <article
      id={printId}
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
    >
      <p className="no-print mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {title}
      </p>
      <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--foreground)]">
        {resume.contact.name}
      </h1>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {[resume.contact.email, resume.contact.phone, resume.contact.location]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {resume.contact.links.length > 0 && (
        <p className="mt-1 break-all text-xs text-[var(--muted)]">
          {resume.contact.links.join(" · ")}
        </p>
      )}

      {resume.summary && (
        <section className="mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">
            Summary
          </h2>
          <p className="mt-2 text-sm leading-relaxed">{resume.summary}</p>
        </section>
      )}

      {resume.skills.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">
            Skills
          </h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {resume.skills.map((skill) => {
              const on = highlight.has(skill.toLowerCase());
              return (
                <li
                  key={skill}
                  className={
                    on
                      ? "rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent)]"
                      : "rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--foreground)]"
                  }
                >
                  {skill}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {resume.experience.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">
            Experience
          </h2>
          <div className="mt-2 space-y-4">
            {resume.experience.map((role, i) => (
              <div key={`${role.title}-${i}`}>
                <h3 className="text-sm font-semibold">
                  {[role.title, role.company].filter(Boolean).join(" — ")}
                </h3>
                {role.dates && (
                  <p className="text-xs text-[var(--muted)]">{role.dates}</p>
                )}
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                  {role.bullets.map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {resume.education.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">
            Education
          </h2>
          <div className="mt-2 space-y-3">
            {resume.education.map((edu, i) => (
              <div key={i}>
                <h3 className="text-sm font-semibold">{edu.school}</h3>
                {edu.degree && <p className="text-sm">{edu.degree}</p>}
                {edu.dates && (
                  <p className="text-xs text-[var(--muted)]">{edu.dates}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {resume.otherSections.map((section) => (
        <section key={section.heading} className="mt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent)]">
            {section.heading}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
            {section.body}
          </p>
        </section>
      ))}
    </article>
  );
}
