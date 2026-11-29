/**
 * 11-domain regression smoke — run via `npm test`.
 * Guards against title chrome ("Hiring:", "Title:") and mashed multi-duty bullets.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractKeywords } from "../src/lib/ats/keywords";
import { detectJdDomain } from "../src/lib/ats/role";
import { scoreResume } from "../src/lib/ats/score";
import { parseResume } from "../src/lib/parse/resume";
import { tailorWithRules } from "../src/lib/rewrite/rules";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const CASES: {
  id: string;
  file: string;
  expectDomain: string | string[];
  titleMustInclude?: RegExp;
}[] = [
  { id: "annotation", file: "01-annotation.txt", expectDomain: "annotation", titleMustInclude: /annotat/i },
  { id: "support", file: "02-support.txt", expectDomain: "support", titleMustInclude: /support/i },
  { id: "billing", file: "03-billing.txt", expectDomain: "billing", titleMustInclude: /billing/i },
  { id: "evaluation", file: "04-evaluation.txt", expectDomain: "evaluation", titleMustInclude: /evaluat/i },
  { id: "backend", file: "05-backend.txt", expectDomain: "backend", titleMustInclude: /backend|engineer/i },
  { id: "mobile", file: "06-mobile.txt", expectDomain: "mobile", titleMustInclude: /react native|mobile/i },
  { id: "frontend", file: "07-frontend.txt", expectDomain: ["fullstack", "generic"], titleMustInclude: /frontend|engineer/i },
  { id: "product", file: "08-product.txt", expectDomain: "product", titleMustInclude: /product|analyst|business/i },
  { id: "fullstack", file: "09-fullstack.txt", expectDomain: ["fullstack", "generic", "backend"], titleMustInclude: /engineer|product/i },
  { id: "community", file: "10-community.txt", expectDomain: ["generic", "product"], titleMustInclude: /community|program|coordinator/i },
  { id: "devops", file: "11-devops.txt", expectDomain: "backend", titleMustInclude: /platform|devops|engineer|reliability/i },
];

const CHROME =
  /^(title|hiring|role|job|position|company|location)\s*[:\-–—]/i;
const MASHED =
  /\s[-–—]\s+(?:[A-Z][a-z]+|Ship|Own|Raise|Pair|Build|Integrate|Feature|Improve|Work).{8,}.{0,80}\s[-–—]\s+(?:[A-Z][a-z]+|Ship|Own|Raise|Pair|Build|Integrate)/;

function fail(msg: string): never {
  console.error(`FAIL  ${msg}`);
  process.exitCode = 1;
  throw new Error(msg);
}

function assert(cond: boolean, msg: string) {
  if (!cond) fail(msg);
}

function main() {
  const resumePath = join(
    ROOT,
    "fixtures/gold-resumes/Waqas Rashid - Python Resume.txt",
  );
  const resumeText = readFileSync(resumePath, "utf8");
  const parsed = parseResume(resumeText);

  let passed = 0;
  const failures: string[] = [];

  for (const c of CASES) {
    const label = `[${c.id}]`;
    try {
      const jd = readFileSync(join(ROOT, "fixtures/jds", c.file), "utf8");
      const domain = detectJdDomain(jd);
      const expected = Array.isArray(c.expectDomain)
        ? c.expectDomain
        : [c.expectDomain];
      assert(
        expected.includes(domain),
        `${label} domain=${domain} expected one of ${expected.join("|")}`,
      );

      const keywords = extractKeywords(jd);
      const before = scoreResume(parsed, jd, keywords);
      const tailored = tailorWithRules(parsed, before, jd, "full");
      const after = scoreResume(tailored, jd, keywords);

      const title = tailored.contact.title || "";
      assert(!CHROME.test(title), `${label} title chrome: "${title}"`);
      assert(
        !/^(title|hiring)\b/i.test(title),
        `${label} title starts with chrome word: "${title}"`,
      );
      if (c.titleMustInclude) {
        assert(
          c.titleMustInclude.test(title),
          `${label} title "${title}" missing expected pattern`,
        );
      }

      assert(
        !CHROME.test(tailored.summary.slice(0, 40)),
        `${label} summary chrome: "${tailored.summary.slice(0, 60)}…"`,
      );

      for (const role of tailored.experience) {
        assert(
          !CHROME.test(role.title),
          `${label} role title chrome: "${role.title}"`,
        );
        assert(
          !/\bPresent\b/i.test(role.dates),
          `${label} Present date on ${role.title}: ${role.dates}`,
        );
        for (const b of role.bullets) {
          if (/^technologies used/i.test(b)) continue;
          assert(
            !MASHED.test(b),
            `${label} mashed bullet: "${b.slice(0, 120)}…"`,
          );
          assert(
            !/^(hiring|title|need|nice)\s*:/i.test(b),
            `${label} duty chrome in bullet: "${b.slice(0, 80)}"`,
          );
        }
      }

      // Skills should move toward JD (score may stay flat on huge gaps)
      assert(
        tailored.skills.length > 0 || tailored.skillGroups.some((g) => g.items.length),
        `${label} empty skills`,
      );
      assert(
        after.score >= 0,
        `${label} invalid score ${after.score}`,
      );

      console.log(
        `PASS  ${label} domain=${domain} title="${title}" score ${before.score}→${after.score}`,
      );
      passed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.startsWith("[")) failures.push(`${label} ${msg}`);
      else failures.push(msg);
      console.error(`FAIL  ${label} ${msg}`);
      process.exitCode = 1;
    }
  }

  // Transferable mode: Python resume → RN JD must not claim shipped RN apps
  try {
    const jd = readFileSync(join(ROOT, "fixtures/jds/06-mobile.txt"), "utf8");
    const keywords = extractKeywords(jd);
    const before = scoreResume(parsed, jd, keywords);
    const tailored = tailorWithRules(parsed, before, jd, "transferable");
    const blob = [
      tailored.summary,
      ...tailored.experience.flatMap((r) => r.bullets),
    ].join("\n");
    assert(
      !/shipped (?:RN|React Native) apps/i.test(blob),
      `[transferable] claimed shipped RN apps`,
    );
    assert(
      /transfer|bridg|adjacent|ramp|partner/i.test(blob),
      `[transferable] missing bridging language`,
    );
    assert(
      !CHROME.test(tailored.contact.title || ""),
      `[transferable] title chrome`,
    );
    console.log(`PASS  [transferable] bridge language without shipped-RN claim`);
    passed += 1;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(msg);
    console.error(`FAIL  [transferable] ${msg}`);
    process.exitCode = 1;
  }

  // Bullet variety: adjacent roles should not share identical content bullets
  try {
    const jd = readFileSync(join(ROOT, "fixtures/jds/05-backend.txt"), "utf8");
    const keywords = extractKeywords(jd);
    const before = scoreResume(parsed, jd, keywords);
    const tailored = tailorWithRules(parsed, before, jd, "full");
    const sets = tailored.experience.map((r) =>
      r.bullets.filter((b) => !/^technologies used/i.test(b)).join("||"),
    );
    if (sets.length >= 2) {
      assert(sets[0] !== sets[1], `[variety] role0 and role1 identical bullets`);
    }
    console.log(`PASS  [variety] roles have distinct bullet sets`);
    passed += 1;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(msg);
    console.error(`FAIL  [variety] ${msg}`);
    process.exitCode = 1;
  }

  const total = CASES.length + 2;
  console.log(`\n${passed}/${total} checks passed`);
  if (failures.length) {
    console.error("\nFailures:");
    for (const f of failures) console.error(` - ${f}`);
    process.exit(1);
  }
}

main();
