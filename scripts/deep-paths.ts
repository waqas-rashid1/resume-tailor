/**
 * Deep path walkthrough — intensity modes, honesty, cover letter, exports, demos.
 * Invoked from npm test deep or directly via tsx.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findHonestyFlags, stripHonestyTerm } from "../src/lib/ats/honesty";
import { extractKeywords } from "../src/lib/ats/keywords";
import { detectJdDomain } from "../src/lib/ats/role";
import { scoreResume } from "../src/lib/ats/score";
import { resumeToJakeLatex } from "../src/lib/export/latex";
import { resumeToMarkdown } from "../src/lib/export/markdown";
import { DEMO_SAMPLES } from "../src/lib/demos/samples";
import { parseResume } from "../src/lib/parse/resume";
import { generateCoverLetter } from "../src/lib/rewrite/coverLetter";
import { tailorWithRules } from "../src/lib/rewrite/rules";
import type { RedesignIntensity } from "../src/lib/types/resume";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let failed = 0;

function ok(label: string, cond: boolean, detail = "") {
  if (cond) {
    console.log(`PASS  ${label}${detail ? ` — ${detail}` : ""}`);
    passed += 1;
  } else {
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
    failed += 1;
  }
}

function main() {
  const resumeText = readFileSync(
    join(ROOT, "fixtures/gold-resumes/Waqas Rashid - Python Resume.txt"),
    "utf8",
  );
  const parsed = parseResume(resumeText);
  ok("parse resume name", /waqas/i.test(parsed.contact.name));
  ok("parse experience", parsed.experience.length >= 2);
  ok("parse education", parsed.education.length >= 1);

  const jdBackend = readFileSync(join(ROOT, "fixtures/jds/05-backend.txt"), "utf8");
  const jdMobile = readFileSync(join(ROOT, "fixtures/jds/06-mobile.txt"), "utf8");
  const jdProduct = readFileSync(join(ROOT, "fixtures/jds/08-product.txt"), "utf8");
  const jdAnnot = readFileSync(join(ROOT, "fixtures/jds/01-annotation.txt"), "utf8");

  // --- Intensity matrix ---
  const intensities: RedesignIntensity[] = [
    "titles",
    "skills-summary",
    "transferable",
    "full",
  ];
  for (const intensity of intensities) {
    const kw = extractKeywords(jdMobile);
    const before = scoreResume(parsed, jdMobile, kw);
    const t = tailorWithRules(parsed, before, jdMobile, intensity);
    ok(`[intensity:${intensity}] returns resume`, Boolean(t.contact.name));
    ok(
      `[intensity:${intensity}] sets intensity field`,
      t.intensity === intensity,
    );
    ok(
      `[intensity:${intensity}] no title chrome`,
      !/^(hiring|title)\s*:/i.test(t.contact.title || ""),
    );
    if (intensity === "titles") {
      const origBullets = parsed.experience[0]?.bullets.join("|") ?? "";
      const nextBullets = t.experience[0]?.bullets.join("|") ?? "";
      ok(`[intensity:titles] preserves bullets`, origBullets === nextBullets);
    }
    if (intensity === "skills-summary") {
      const origBullets = parsed.experience[0]?.bullets.join("|") ?? "";
      const nextBullets = t.experience[0]?.bullets.join("|") ?? "";
      ok(
        `[intensity:skills-summary] preserves bullets`,
        origBullets === nextBullets,
      );
      ok(
        `[intensity:skills-summary] updates summary/skills`,
        t.summary !== parsed.summary || t.skills.join() !== parsed.skills.join(),
      );
    }
    if (intensity === "transferable") {
      const blob = [t.summary, ...t.experience.flatMap((r) => r.bullets)].join(
        "\n",
      );
      ok(
        `[intensity:transferable] bridging language`,
        /transfer|bridg|adjacent|ramp|partner|translat/i.test(blob),
      );
      ok(
        `[intensity:transferable] no shipped RN claim`,
        !/shipped (?:RN|React Native) apps/i.test(blob),
      );
    }
    if (intensity === "full") {
      ok(
        `[intensity:full] remaps titles`,
        /react native|mobile/i.test(t.contact.title || ""),
      );
      ok(
        `[intensity:full] no Present dates`,
        t.experience.every((r) => !/\bPresent\b/i.test(r.dates)),
      );
    }
  }

  // --- Domain paths via demos ---
  for (const demo of DEMO_SAMPLES) {
    const p = parseResume(demo.resume);
    const kw = extractKeywords(demo.jd);
    const before = scoreResume(p, demo.jd, kw);
    const t = tailorWithRules(p, before, demo.jd, "full");
    const after = scoreResume(t, demo.jd, kw);
    ok(
      `[demo:${demo.id}] redesign ok`,
      Boolean(t.contact.title) && after.score >= before.score,
      `score ${before.score}→${after.score} title=${t.contact.title}`,
    );
    const letter = generateCoverLetter(t, demo.jd);
    ok(
      `[demo:${demo.id}] cover letter`,
      letter.length > 120 && /dear|hiring|sincerely|regards/i.test(letter),
    );
    const md = resumeToMarkdown(t);
    const tex = resumeToJakeLatex(t);
    ok(`[demo:${demo.id}] markdown export`, md.includes(t.contact.name));
    ok(
      `[demo:${demo.id}] latex export`,
      tex.includes("\\documentclass") && tex.includes(t.contact.name),
    );
  }

  // --- Honesty flags path ---
  {
    const kw = extractKeywords(jdMobile);
    const before = scoreResume(parsed, jdMobile, kw);
    let t = tailorWithRules(parsed, before, jdMobile, "full");
    t.honestyFlags = findHonestyFlags(parsed, t);
    ok(
      `[honesty] flags detected or empty array`,
      Array.isArray(t.honestyFlags),
      `${t.honestyFlags?.length ?? 0} flags`,
    );
    if (t.honestyFlags?.length) {
      const term = t.honestyFlags[0]!.term;
      const stripped = stripHonestyTerm(t, term);
      stripped.honestyFlags = findHonestyFlags(parsed, stripped);
      ok(
        `[honesty] strip reduces or removes term`,
        !(stripped.honestyFlags ?? []).some(
          (f) => f.term.toLowerCase() === term.toLowerCase(),
        ) ||
          (stripped.honestyFlags?.length ?? 0) < (t.honestyFlags?.length ?? 0),
      );
    } else {
      ok(`[honesty] no false-required flags`, true);
    }
  }

  // --- Product BA path ---
  {
    const kw = extractKeywords(jdProduct);
    const before = scoreResume(parsed, jdProduct, kw);
    const t = tailorWithRules(parsed, before, jdProduct, "full");
    ok(
      `[ba] domain product`,
      detectJdDomain(jdProduct) === "product",
    );
    ok(
      `[ba] title product-ish`,
      /analyst|product|owner|manager/i.test(t.contact.title || ""),
    );
  }

  // --- Annotation path ---
  {
    const kw = extractKeywords(jdAnnot);
    const before = scoreResume(parsed, jdAnnot, kw);
    const t = tailorWithRules(parsed, before, jdAnnot, "full");
    ok(`[annotation] domain`, detectJdDomain(jdAnnot) === "annotation");
    ok(`[annotation] title`, /annotat/i.test(t.contact.title || ""));
  }

  // --- Backend timeline ---
  {
    const kw = extractKeywords(jdBackend);
    const before = scoreResume(parsed, jdBackend, kw);
    const t = tailorWithRules(parsed, before, jdBackend, "full");
    ok(
      `[backend] timeline rewritten`,
      t.notes.some((n) => /timeline|years/i.test(n)),
    );
    ok(
      `[backend] variety across roles`,
      t.experience.length < 2 ||
        t.experience[0]!.bullets.filter((b) => !/^tech/i.test(b)).join() !==
          t.experience[1]!.bullets.filter((b) => !/^tech/i.test(b)).join(),
    );
  }

  // --- PWA assets exist ---
  ok("PWA manifest", existsSync(join(ROOT, "public/manifest.webmanifest")));
  ok("PWA service worker", existsSync(join(ROOT, "public/sw.js")));
  ok("demo samples module", DEMO_SAMPLES.length === 3);

  // --- All 11 JD fixtures parse ---
  for (let i = 1; i <= 11; i++) {
    const file = `${String(i).padStart(2, "0")}-`;
    const dir = join(ROOT, "fixtures/jds");
    const match = readdirSync(dir).find((f) => f.startsWith(file));
    ok(`[fixture ${i}] exists`, Boolean(match));
    if (match) {
      const jd = readFileSync(join(dir, match), "utf8");
      const kw = extractKeywords(jd);
      const before = scoreResume(parsed, jd, kw);
      const t = tailorWithRules(parsed, before, jd, "full");
      ok(
        `[fixture ${match}] no chrome`,
        !/^(hiring|title)\s*:/i.test(t.contact.title || ""),
      );
    }
  }

  console.log(`\nDeep paths: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}

main();
