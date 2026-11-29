import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Clean Jake-style HTML body (print / preview fallback). */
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
        <h2>Profile Summary</h2>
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

  if (resume.softSkills?.length) {
    sections.push(`
      <section>
        <h2>Soft Skills</h2>
        <p class="summary">${escHtml(resume.softSkills.join(", "))}</p>
      </section>
    `);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: "Times New Roman", Times, Georgia, serif;
      font-size: 10.5pt;
      line-height: 1.28;
    }
    #resume-root {
      width: 8.5in;
      min-height: 11in;
      padding: 0.5in 0.6in;
      background: #fff;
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
  <div id="resume-root">
  ${sections.join("\n")}
  </div>
</body>
</html>`;
}

function fileSlug(resume: ParsedResume | TailoredResume): string {
  return (resume.contact.name || "resume")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

type PdfDoc = InstanceType<typeof import("jspdf").jsPDF>;

/** Word-wrap text to a max width; returns lines. */
function wrapText(
  pdf: PdfDoc,
  text: string,
  maxWidth: number,
  fontSize: number,
  fontStyle: "normal" | "bold" | "italic" | "bolditalic" = "normal",
): string[] {
  pdf.setFont("times", fontStyle);
  pdf.setFontSize(fontSize);
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0]!;
  for (let i = 1; i < words.length; i++) {
    const next = `${line} ${words[i]}`;
    if (pdf.getTextWidth(next) <= maxWidth) {
      line = next;
    } else {
      lines.push(line);
      line = words[i]!;
    }
  }
  lines.push(line);
  return lines;
}

/**
 * Download a clean vector PDF (Jake layout) — no browser headers/footers,
 * selectable text, proper left/right alignment.
 */
export async function downloadResumePdf(
  resume: ParsedResume | TailoredResume,
): Promise<void> {
  const { jsPDF } = await import("jspdf");

  const pdf = new jsPDF({
    unit: "pt",
    format: "letter",
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 612
  const pageH = pdf.internal.pageSize.getHeight(); // 792
  // Match Jake / sb2nov margins (~0.5–0.6in after fullpage tweaks)
  const marginX = 36;
  const marginTop = 36;
  const marginBottom = 36;
  const contentW = pageW - marginX * 2;
  const bulletIndent = 14;
  const bulletGap = 8;

  let y = marginTop;

  const ensureSpace = (need: number) => {
    if (y + need > pageH - marginBottom) {
      pdf.addPage();
      y = marginTop;
    }
  };

  const drawCentered = (
    text: string,
    size: number,
    style: "normal" | "bold" | "italic" | "bolditalic",
    gapAfter: number,
  ) => {
    pdf.setFont("times", style);
    pdf.setFontSize(size);
    pdf.setTextColor(17, 17, 17);
    const w = pdf.getTextWidth(text);
    ensureSpace(size + 4);
    pdf.text(text, (pageW - w) / 2, y + size * 0.85);
    y += size + gapAfter;
  };

  const drawSectionHeading = (heading: string) => {
    ensureSpace(28);
    y += 8;
    const label = heading.replace(/[:：]+$/, "").toUpperCase();
    pdf.setFont("times", "normal");
    pdf.setFontSize(11);
    pdf.setTextColor(0, 0, 0);
    pdf.text(label, marginX, y + 10);
    y += 14;
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.8);
    pdf.line(marginX, y, marginX + contentW, y);
    y += 8;
  };

  const drawWrapped = (
    text: string,
    size: number,
    style: "normal" | "bold" | "italic" | "bolditalic",
    x: number,
    maxW: number,
    lineGap: number,
  ) => {
    const lines = wrapText(pdf, text, maxW, size, style);
    pdf.setFont("times", style);
    pdf.setFontSize(size);
    pdf.setTextColor(17, 17, 17);
    for (const line of lines) {
      ensureSpace(size + lineGap);
      pdf.text(line, x, y + size * 0.85);
      y += size + lineGap;
    }
  };

  /** Jake subheading: left bold / right dates, then left italic / right italic. */
  const drawSubheading = (
    left1: string,
    right1: string,
    left2: string,
    right2: string,
  ) => {
    ensureSpace(36);
    const size1 = 11;
    const size2 = 10;

    pdf.setFont("times", "bold");
    pdf.setFontSize(size1);
    const r1w = right1
      ? (() => {
          pdf.setFont("times", "normal");
          pdf.setFontSize(size1);
          return pdf.getTextWidth(right1);
        })()
      : 0;
    const left1Max = contentW - r1w - 12;
    const left1Lines = wrapText(pdf, left1, left1Max, size1, "bold");
    pdf.setFont("times", "bold");
    pdf.setFontSize(size1);
    pdf.text(left1Lines[0] || left1, marginX, y + size1 * 0.85);
    if (right1) {
      pdf.setFont("times", "normal");
      pdf.setFontSize(size1);
      pdf.text(right1, marginX + contentW - r1w, y + size1 * 0.85);
    }
    y += size1 + 2;
    for (let i = 1; i < left1Lines.length; i++) {
      ensureSpace(size1 + 2);
      pdf.setFont("times", "bold");
      pdf.setFontSize(size1);
      pdf.text(left1Lines[i]!, marginX, y + size1 * 0.85);
      y += size1 + 2;
    }

    pdf.setFont("times", "italic");
    pdf.setFontSize(size2);
    const r2w = right2 ? pdf.getTextWidth(right2) : 0;
    const left2Max = contentW - r2w - 12;
    const left2Lines = wrapText(pdf, left2, left2Max, size2, "italic");
    pdf.setFont("times", "italic");
    pdf.setFontSize(size2);
    if (left2Lines[0] || right2) {
      if (left2Lines[0]) {
        pdf.text(left2Lines[0], marginX, y + size2 * 0.85);
      }
      if (right2) {
        pdf.text(right2, marginX + contentW - r2w, y + size2 * 0.85);
      }
      y += size2 + 2;
    }
    for (let i = 1; i < left2Lines.length; i++) {
      ensureSpace(size2 + 2);
      pdf.setFont("times", "italic");
      pdf.setFontSize(size2);
      pdf.text(left2Lines[i]!, marginX, y + size2 * 0.85);
      y += size2 + 2;
    }
  };

  const drawBullet = (text: string) => {
    const size = 10;
    const maxW = contentW - bulletIndent - bulletGap;
    const lines = wrapText(pdf, text, maxW, size, "normal");
    pdf.setFont("times", "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(17, 17, 17);
    for (let i = 0; i < lines.length; i++) {
      ensureSpace(size + 2);
      if (i === 0) {
        pdf.text("•", marginX + 2, y + size * 0.85);
      }
      pdf.text(lines[i]!, marginX + bulletIndent + bulletGap, y + size * 0.85);
      y += size + 2;
    }
  };

  // —— Header ——
  const name = (resume.contact.name || "Resume").toUpperCase();
  drawCentered(name, 22, "bold", 4);

  const contactBits = [
    resume.contact.phone,
    resume.contact.email,
    ...resume.contact.links,
  ]
    .filter(Boolean)
    .map(String);
  if (contactBits.length) {
    drawCentered(contactBits.join(" | "), 9.5, "normal", 2);
  }
  if (resume.contact.title?.trim()) {
    drawCentered(resume.contact.title.trim(), 9.5, "italic", 2);
  }
  y += 4;

  // —— Profile Summary ——
  if (resume.summary.trim()) {
    drawSectionHeading("Profile Summary");
    drawWrapped(resume.summary.trim(), 10, "normal", marginX, contentW, 2);
  }

  // —— Experience ——
  if (resume.experience.length) {
    drawSectionHeading("Experience");
    for (const role of resume.experience) {
      drawSubheading(
        role.title || "",
        role.dates || "",
        role.company || "",
        role.location || "",
      );
      for (const b of role.bullets) {
        if (b.trim()) drawBullet(b.trim());
      }
      y += 6;
    }
  }

  // —— Other sections (Projects, Community, etc.) ——
  for (const section of resume.otherSections) {
    drawSectionHeading(section.heading);
    const body = section.body.trim();
    if (!body) continue;
    // Prefer bullet-like lines when present
    const lines = body.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const looksLikeBullets = lines.every(
      (l) => /^[-–•●*]/.test(l) || l.length < 120,
    );
    if (looksLikeBullets && lines.length > 1) {
      for (const line of lines) {
        const cleaned = line.replace(/^[-–•●*]\s*/, "");
        if (cleaned) drawBullet(cleaned);
      }
    } else {
      drawWrapped(body.replace(/\n+/g, " "), 10, "normal", marginX, contentW, 2);
    }
    y += 4;
  }

  // —— Education ——
  if (resume.education.length) {
    drawSectionHeading("Education");
    for (const edu of resume.education) {
      // Gold Jake order: school bold + location right, then degree italic + dates right
      // (gold ASE sometimes flips degree/dates — match preview: school/location, degree/dates)
      drawSubheading(
        edu.school || "",
        edu.location || "",
        edu.degree || "",
        edu.dates || "",
      );
      y += 4;
    }
  }

  // —— Technical Skills ——
  if (resume.skillGroups.length) {
    drawSectionHeading("Technical Skills");
    for (const g of resume.skillGroups) {
      const label = `${g.category || "Skills"}: `;
      const items = g.items.join(", ");
      ensureSpace(14);
      pdf.setFont("times", "bold");
      pdf.setFontSize(10);
      const labelW = pdf.getTextWidth(label);
      pdf.text(label, marginX, y + 10 * 0.85);
      const itemLines = wrapText(
        pdf,
        items,
        contentW - labelW,
        10,
        "normal",
      );
      pdf.setFont("times", "normal");
      pdf.setFontSize(10);
      if (itemLines.length) {
        pdf.text(itemLines[0]!, marginX + labelW, y + 10 * 0.85);
        y += 12;
        for (let i = 1; i < itemLines.length; i++) {
          ensureSpace(12);
          pdf.text(itemLines[i]!, marginX, y + 10 * 0.85);
          y += 12;
        }
      } else {
        y += 12;
      }
    }
  }

  // —— Soft Skills ——
  if (resume.softSkills?.length) {
    drawSectionHeading("Soft Skills");
    drawWrapped(
      resume.softSkills.join(", "),
      10,
      "normal",
      marginX,
      contentW,
      2,
    );
  }

  pdf.setProperties({
    title: "",
    subject: "",
    author: "",
    keywords: "",
    creator: "",
  });

  pdf.save(`${fileSlug(resume)}-resume.pdf`);
}

function triggerPrint(win: Window) {
  const run = () => {
    try {
      win.focus();
      win.print();
    } catch {
      /* ignore */
    }
  };
  if (win.document.readyState === "complete") {
    setTimeout(run, 200);
  } else {
    win.addEventListener("load", () => setTimeout(run, 200));
    setTimeout(run, 500);
  }
}

/** Legacy print dialog path (may add browser headers/footers — prefer downloadResumePdf). */
export function printCleanResume(resume: ParsedResume | TailoredResume) {
  const html = resumeToPrintHtml(resume);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (!w) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileSlug(resume)}-resume.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    throw new Error(
      "Pop-up blocked — downloaded HTML instead. Prefer Download PDF.",
    );
  }
  try {
    w.opener = null;
  } catch {
    /* ignore */
  }
  triggerPrint(w);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
