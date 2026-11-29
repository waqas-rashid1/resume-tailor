"use client";

import type { ReactNode } from "react";
import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

export type PageFormat = "letter" | "a4";

type Props = {
  resume: ParsedResume | TailoredResume | null;
  title: string;
  printId?: string;
  highlightSkills?: string[];
  /** When set, fields become editable and call onChange with a cloned resume. */
  editable?: boolean;
  onChange?: (next: TailoredResume) => void;
  honestyTerms?: string[];
  /** Show A4/Letter page guides matching PDF export (WYSIWYG). */
  pageGuides?: boolean;
  pageFormat?: PageFormat;
  onPageFormatChange?: (f: PageFormat) => void;
};

/** Visual preview styled like Jake Gutierrez / sb2nov LaTeX resume */
export function ResumePreview({
  resume,
  title,
  printId,
  highlightSkills = [],
  editable = false,
  onChange,
  honestyTerms = [],
  pageGuides = false,
  pageFormat = "letter",
  onPageFormatChange,
}: Props) {
  if (!resume) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
        {title} will appear here after you tailor.
      </div>
    );
  }

  const highlight = new Set(highlightSkills.map((s) => s.toLowerCase()));
  const honesty = new Set(honestyTerms.map((s) => s.toLowerCase()));
  const canEdit = Boolean(editable && onChange);

  const patch = (mutator: (draft: TailoredResume) => void) => {
    if (!onChange) return;
    const draft = structuredClone(resume) as TailoredResume;
    mutator(draft);
    draft.skills = draft.skillGroups.flatMap((g) => g.items);
    onChange(draft);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-[var(--shadow-lift)]">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          {title}
          {printId ? " · Jake’s Resume layout" : ""}
          {canEdit ? " · click text to edit" : ""}
        </p>
        {pageGuides && onPageFormatChange ? (
          <div className="flex items-center gap-1 text-[11px]">
            <span className="text-[var(--muted)]">Page</span>
            {(["letter", "a4"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onPageFormatChange(f)}
                className={`rounded-md px-2 py-0.5 font-semibold uppercase ${
                  pageFormat === f
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div
        className={
          pageGuides
            ? `rt-page-guide rt-page-${pageFormat} mx-auto bg-[#f3f4f6] px-2 py-3 sm:px-4`
            : undefined
        }
      >
      <article
        id={printId}
        key={`${resume.contact.title}|${resume.summary.slice(0, 48)}|${resume.experience.map((r) => r.title).join(",")}`}
        className={`jake-resume bg-white text-[#111] ${
          pageGuides
            ? "rt-page-sheet mx-auto px-[0.5in] py-[0.5in] shadow-md"
            : "px-6 py-5 sm:px-8 sm:py-6"
        }`}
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
          {resume.contact.title || canEdit ? (
            canEdit ? (
              <Editable
                className="mt-0.5 text-center text-[0.78rem] italic text-[#333]"
                value={resume.contact.title || ""}
                placeholder="Role title"
                onCommit={(v) =>
                  patch((d) => {
                    d.contact.title = v;
                  })
                }
              />
            ) : (
              <p className="mt-0.5 text-[0.78rem] italic text-[#333]">
                {resume.contact.title}
              </p>
            )
          ) : null}
        </header>

        {resume.summary.trim() || canEdit ? (
          <JakeSection heading="Profile Summary">
            {canEdit ? (
              <Editable
                multiline
                className="w-full text-[0.82rem] leading-relaxed"
                value={resume.summary}
                placeholder="Profile summary"
                onCommit={(v) =>
                  patch((d) => {
                    d.summary = v;
                  })
                }
              />
            ) : (
              <p className="text-[0.82rem] leading-relaxed">{resume.summary}</p>
            )}
          </JakeSection>
        ) : null}

        {resume.experience.length > 0 && (
          <JakeSection heading="Experience">
            <div className="space-y-3">
              {resume.experience.map((role, i) => (
                <div key={`${role.company}-${i}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    {canEdit ? (
                      <Editable
                        className="text-[0.9rem] font-bold"
                        value={role.title}
                        onCommit={(v) =>
                          patch((d) => {
                            d.experience[i]!.title = v;
                          })
                        }
                      />
                    ) : (
                      <p className="text-[0.9rem] font-bold">{role.title}</p>
                    )}
                    {canEdit ? (
                      <Editable
                        className="text-[0.8rem]"
                        value={role.dates}
                        onCommit={(v) =>
                          patch((d) => {
                            d.experience[i]!.dates = v;
                          })
                        }
                      />
                    ) : (
                      <p className="text-[0.8rem]">{role.dates}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[0.82rem] italic">{role.company}</p>
                    <p className="text-[0.8rem] italic">{role.location}</p>
                  </div>
                  {role.bullets.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.8rem] leading-snug">
                      {role.bullets.map((b, j) => (
                        <li key={j}>
                          {canEdit ? (
                            <Editable
                              multiline
                              className="w-full text-[0.8rem] leading-snug"
                              value={b}
                              onCommit={(v) =>
                                patch((d) => {
                                  d.experience[i]!.bullets[j] = v;
                                })
                              }
                            />
                          ) : (
                            b
                          )}
                        </li>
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
              {resume.skillGroups.map((g, gi) => (
                <li key={g.category || g.items.join(",")}>
                  <span className="font-bold">{g.category || "Skills"}: </span>
                  {canEdit ? (
                    <Editable
                      className="inline text-[0.8rem]"
                      value={g.items.join(", ")}
                      onCommit={(v) =>
                        patch((d) => {
                          d.skillGroups[gi]!.items = v
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean);
                        })
                      }
                    />
                  ) : (
                    g.items.map((item, idx) => {
                      const on = highlight.has(item.toLowerCase());
                      const flagged = honesty.has(item.toLowerCase());
                      return (
                        <span key={item}>
                          {idx > 0 ? ", " : ""}
                          <span
                            className={
                              flagged
                                ? "rounded bg-amber-200/80 px-0.5"
                                : on
                                  ? "bg-yellow-100"
                                  : undefined
                            }
                          >
                            {item}
                          </span>
                        </span>
                      );
                    })
                  )}
                </li>
              ))}
            </ul>
          </JakeSection>
        )}

        {resume.softSkills?.length || canEdit ? (
          <JakeSection heading="Soft Skills">
            {canEdit ? (
              <Editable
                className="w-full text-[0.8rem] leading-snug"
                value={(resume.softSkills ?? []).join(", ")}
                onCommit={(v) =>
                  patch((d) => {
                    d.softSkills = v
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                  })
                }
              />
            ) : (
              <p className="text-[0.8rem] leading-snug">
                {resume.softSkills.join(", ")}
              </p>
            )}
          </JakeSection>
        ) : null}
      </article>
      </div>
    </div>
  );
}

function Editable({
  value,
  onCommit,
  className,
  multiline,
  placeholder,
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const shared =
    `${className ?? ""} rounded-sm border border-transparent bg-transparent outline-none transition hover:border-amber-300/80 focus:border-[var(--accent)] focus:bg-amber-50/40`.trim();

  if (multiline) {
    return (
      <textarea
        className={`${shared} min-h-[2.5rem] resize-y`}
        defaultValue={value}
        placeholder={placeholder}
        rows={Math.min(6, Math.max(2, value.split("\n").length + 1))}
        onBlur={(e) => {
          if (e.target.value !== value) onCommit(e.target.value);
        }}
      />
    );
  }

  return (
    <input
      className={shared}
      defaultValue={value}
      placeholder={placeholder}
      onBlur={(e) => {
        if (e.target.value !== value) onCommit(e.target.value);
      }}
    />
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
