import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

function fileSlug(resume: ParsedResume | TailoredResume): string {
  return (resume.contact.name || "cover-letter")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function wrapText(
  pdf: InstanceType<typeof import("jspdf").jsPDF>,
  text: string,
  maxWidth: number,
  fontSize: number,
): string[] {
  pdf.setFont("times", "normal");
  pdf.setFontSize(fontSize);
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0]!;
  for (let i = 1; i < words.length; i++) {
    const next = `${line} ${words[i]}`;
    if (pdf.getTextWidth(next) <= maxWidth) line = next;
    else {
      lines.push(line);
      line = words[i]!;
    }
  }
  lines.push(line);
  return lines;
}

export async function downloadCoverLetterPdf(
  resume: ParsedResume | TailoredResume,
  letter: string,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const marginX = 54;
  const contentW = pageW - marginX * 2;
  let y = 54;

  const paragraphs = letter
    .replace(/\r\n/g, "\n")
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const block of paragraphs) {
    const lines = block.split("\n");
    for (const raw of lines) {
      const isBullet = /^[•\-–]/.test(raw.trim());
      const text = raw.replace(/^[•\-–]\s*/, "").trim();
      if (!text) {
        y += 8;
        continue;
      }
      const size = y < 80 && paragraphs[0] === block ? 14 : 11;
      const style = y < 80 && paragraphs[0] === block && !raw.includes("@") ? "bold" : "normal";
      pdf.setFont("times", style);
      pdf.setFontSize(size);
      const wrapped = wrapText(pdf, text, contentW - (isBullet ? 14 : 0), size);
      for (let i = 0; i < wrapped.length; i++) {
        if (y > 740) {
          pdf.addPage();
          y = 54;
        }
        const x = marginX + (isBullet && i === 0 ? 14 : isBullet ? 14 : 0);
        if (isBullet && i === 0) pdf.text("•", marginX, y + size * 0.85);
        pdf.text(wrapped[i]!, x, y + size * 0.85);
        y += size + 4;
      }
    }
    y += 10;
  }

  pdf.setProperties({ title: "", subject: "", author: "", keywords: "", creator: "" });
  pdf.save(`${fileSlug(resume)}-cover-letter.pdf`);
}

export function coverLetterMarkdown(letter: string): string {
  return letter.trim() + "\n";
}
