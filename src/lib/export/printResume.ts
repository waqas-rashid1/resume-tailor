import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Clean Jake-style HTML for a dedicated print window (no app chrome). */
export function resumeToPrintHtml(resume: ParsedResume | TailoredResume): string {
  const c = resume.contact;
  const contactBits = [c.phone, c.email, ...c.links]
    .filter(Boolean)
    .map((x) => escHtml(String(x)));

  const sections: string[] = [];

  sections.push(`
    <header class="header">
      <h1>${escHtml(c.name || "Resume")}</h1>
      <p class="contact">${contactBits.join(" | ")}</p>
      ${c.title ? `<p class="title">${escHtml(c.title)}</p>` : ""}
    </header>
  `);

  if (resume.summary.trim()) {
    sections.push(`
      <section>
        <h2>Summary</h2>
        <p class="summary">${escHtml(resume.summary.trim())}</p>
      </section>
    `);
  }

  if (resume.experience.length) {
    const roles = resume.experience
      .map((role) => {
        const bullets = role.bullets
          .map((b) => `<li>${escHtml(b)}</li>`)
          .join("");
        return `
          <div class="role">
            <div class="row">
              <strong>${escHtml(role.title)}</strong>
              <span>${escHtml(role.dates)}</span>
            </div>
            <div class="row muted">
              <em>${escHtml(role.company)}</em>
              <em>${escHtml(role.location)}</em>
            </div>
            ${bullets ? `<ul>${bullets}</ul>` : ""}
          </div>
        `;
      })
      .join("");
    sections.push(`<section><h2>Experience</h2>${roles}</section>`);
  }

  for (const section of resume.otherSections) {
    sections.push(`
      <section>
        <h2>${escHtml(section.heading.replace(/[:：]+$/, ""))}</h2>
        <p class="other">${escHtml(section.body)}</p>
      </section>
    `);
  }

  if (resume.education.length) {
    const edu = resume.education
      .map(
        (e) => `
        <div class="role">
          <div class="row">
            <strong>${escHtml(e.school)}</strong>
            <span>${escHtml(e.location)}</span>
          </div>
          <div class="row muted">
            <em>${escHtml(e.degree)}</em>
            <em>${escHtml(e.dates)}</em>
          </div>
        </div>
      `,
      )
      .join("");
    sections.push(`<section><h2>Education</h2>${edu}</section>`);
  }

  if (resume.skillGroups.length) {
    const skills = resume.skillGroups
      .map(
        (g) =>
          `<div class="skill"><strong>${escHtml(g.category || "Skills")}:</strong> ${escHtml(g.items.join(", "))}</div>`,
      )
      .join("");
    sections.push(`<section><h2>Technical Skills</h2>${skills}</section>`);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(c.name || "Resume")}</title>
  <style>
    @page { size: letter; margin: 0.45in 0.55in; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: "Times New Roman", Times, Georgia, serif;
      font-size: 10.5pt;
      line-height: 1.28;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header { text-align: center; margin-bottom: 8pt; }
    h1 {
      margin: 0;
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .contact { margin: 3pt 0 0; font-size: 9.5pt; }
    .title { margin: 2pt 0 0; font-size: 9.5pt; font-style: italic; }
    h2 {
      margin: 9pt 0 4pt;
      padding-bottom: 1.5pt;
      border-bottom: 1px solid #000;
      font-size: 11pt;
      font-weight: 400;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .summary { margin: 0; }
    .role { margin: 0 0 6pt; }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 10pt;
      align-items: baseline;
    }
    .muted { font-size: 9.8pt; }
    ul {
      margin: 2pt 0 0;
      padding-left: 14pt;
    }
    li { margin: 1pt 0; }
    .skill { margin: 1.5pt 0; }
    .other { margin: 0; white-space: pre-wrap; }
  </style>
</head>
<body>
  ${sections.join("\n")}
  <script>
    window.onload = function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 150);
    };
  </script>
</body>
</html>`;
}

export function printCleanResume(resume: ParsedResume | TailoredResume) {
  const html = resumeToPrintHtml(resume);
  // Do not pass "noopener" — it makes window.open return null in modern browsers,
  // which falsely reports "Pop-up blocked". Sever the opener after open instead.
  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) {
    throw new Error("Pop-up blocked — allow pop-ups to print the resume PDF");
  }
  try {
    w.opener = null;
  } catch {
    /* ignore */
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}
