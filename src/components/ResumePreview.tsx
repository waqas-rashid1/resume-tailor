"use client";

import type { ReactNode } from "react";
import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

type Props = {
  resume: ParsedResume | TailoredResume | null;
  title: string;
  printId?: string;
  highlightSkills?: string[];
};

/** Visual preview styled like Jake Gutierrez / sb2nov LaTeX resume */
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
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-sm">
      <p className="no-print border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {title}
        {printId ? " · Jake’s Resume layout" : ""}
      </p>
      <article
        id={printId}
        className="jake-resume px-6 py-5 text-[#111] sm:px-8 sm:py-6"
      >
        <header className="text-center">
          <h1 className="font-serif text-[1.65rem] font-bold uppercase tracking-wide">
            {resume.contact.name}
          </h1>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-[#222]">
            {[resume.contact.phone, resume.contact.email, ...resume.contact.links]
              .filter(Boolean)
              .join(" | ")}
          </p>
          {resume.contact.title ? (
            <p className="mt-0.5 text-[0.78rem] italic text-[#333]">
              {resume.contact.title}
            </p>
          ) : null}
        </header>

        {resume.summary.trim() ? (
          <JakeSection heading="Summary">
            <p className="text-[0.82rem] leading-relaxed">{resume.summary}</p>
          </JakeSection>
        ) : null}

        {resume.experience.length > 0 && (
          <JakeSection heading="Experience">
            <div className="space-y-3">
              {resume.experience.map((role, i) => (
                <div key={`${role.title}-${i}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[0.9rem] font-bold">{role.title}</p>
                    <p className="text-[0.8rem]">{role.dates}</p>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[0.82rem] italic">{role.company}</p>
                    <p className="text-[0.8rem] italic">{role.location}</p>
                  </div>
                  {role.bullets.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.8rem] leading-snug">
                      {role.bullets.map((b, j) => (
                        <li key={j}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </JakeSection>
        )}

        {resume.otherSections.map((section) => (
          <JakeSection key={section.heading} heading={section.heading}>
            <div className="whitespace-pre-wrap text-[0.8rem] leading-snug">
              {section.body}
            </div>
          </JakeSection>
        ))}

        {resume.education.length > 0 && (
          <JakeSection heading="Education">
            <div className="space-y-2">
              {resume.education.map((edu, i) => (
                <div key={i}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-[0.9rem] font-bold">{edu.school}</p>
                    <p className="text-[0.8rem]">{edu.location}</p>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-[0.82rem] italic">{edu.degree}</p>
                    <p className="text-[0.8rem] italic">{edu.dates}</p>
                  </div>
                </div>
              ))}
            </div>
          </JakeSection>
        )}

        {resume.skillGroups.length > 0 && (
          <JakeSection heading="Technical Skills">
            <ul className="space-y-1 text-[0.8rem] leading-snug">
              {resume.skillGroups.map((g) => (
                <li key={g.category || g.items.join(",")}>
                  <span className="font-bold">{g.category || "Skills"}: </span>
                  {g.items.map((item, idx) => {
                    const on = highlight.has(item.toLowerCase());
                    return (
                      <span key={item}>
                        {idx > 0 ? ", " : ""}
                        <span className={on ? "bg-yellow-100" : undefined}>
                          {item}
                        </span>
                      </span>
                    );
                  })}
                </li>
              ))}
            </ul>
          </JakeSection>
        )}
      </article>
    </div>
  );
}

function JakeSection({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-3.5">
      <h2 className="border-b border-black pb-0.5 font-serif text-[0.95rem] font-normal uppercase tracking-wide">
        {heading}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
