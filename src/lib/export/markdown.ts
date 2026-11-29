import type { ParsedResume, TailoredResume } from "@/lib/types/resume";

function contactLine(resume: ParsedResume): string {
  const c = resume.contact;
  const bits = [c.email, c.phone, c.location, c.title, ...c.links].filter(
    Boolean,
  );
  return bits.join(" · ");
}

export function resumeToMarkdown(resume: ParsedResume | TailoredResume): string {
  const lines: string[] = [];
  lines.push(`# ${resume.contact.name || "Resume"}`);
  const contact = contactLine(resume);
  if (contact) lines.push(contact);
  lines.push("");

  if (resume.summary.trim()) {
    lines.push("## Profile Summary");
    lines.push(resume.summary.trim());
    lines.push("");
  }

  if (resume.experience.length) {
    lines.push("## Experience");
    for (const role of resume.experience) {
      lines.push(`### ${role.title || role.rawHeader || "Role"}`);
      const meta = [role.company, role.location, role.dates]
        .filter(Boolean)
        .join(" · ");
      if (meta) lines.push(`*${meta}*`);
      for (const b of role.bullets) lines.push(`- ${b}`);
      lines.push("");
    }
  }

  for (const section of resume.otherSections) {
    lines.push(`## ${section.heading}`);
    lines.push(section.body.trim());
    lines.push("");
  }

  if (resume.education.length) {
    lines.push("## Education");
    for (const edu of resume.education) {
      lines.push(`### ${edu.school || edu.degree || "Education"}`);
      if (edu.degree) lines.push(edu.degree);
      const meta = [edu.location, edu.dates].filter(Boolean).join(" · ");
      if (meta) lines.push(`*${meta}*`);
      for (const d of edu.details) lines.push(`- ${d}`);
      lines.push("");
    }
  }

  if (resume.skillGroups.length) {
    lines.push("## Technical Skills");
    for (const g of resume.skillGroups) {
      const label = g.category || "Skills";
      lines.push(`- **${label}:** ${g.items.join(", ")}`);
    }
    lines.push("");
  } else if (resume.skills.length) {
    lines.push("## Skills");
    lines.push(resume.skills.join(", "));
    lines.push("");
  }

  if (resume.softSkills?.length) {
    lines.push("## Soft Skills");
    lines.push(resume.softSkills.join(", "));
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

export function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function copyText(content: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(content);
    return true;
  } catch {
    return false;
  }
}
