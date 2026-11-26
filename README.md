# Resume Tailor

Paste your resume and a job description. Get a version redesigned for that role — ATS keyword score, deterministic rules rewrite, optional on-device WebLLM — **no AI API keys**.

**Live app:** [https://resume-tailor-three-sepia.vercel.app](https://resume-tailor-three-sepia.vercel.app)

**Code:** [github.com/waqas-rashid1/resume-tailor](https://github.com/waqas-rashid1/resume-tailor)

---

## How to use

1. Open the live app (or run locally — see below).
2. Paste your current resume.
3. Paste the job description.
4. Click **Analyze & redesign** — a **rules engine always runs** (companies/education kept; titles, bullets, skills, summary rewritten from the JD).
5. Optional: click **Load model now** first for on-device WebLLM polish (Chrome/Edge + a **real** WebGPU adapter; ~1–2 GB download, cached in the browser).
6. Check before/after ATS score, keyword gaps, and Jake-style preview.
7. **Print / Save PDF**, or **Copy / Download `.tex`** (Jake’s Resume LaTeX) for Overleaf, or download Markdown.

---

## What changes vs what stays

| Kept | Rewritten from the JD |
| --- | --- |
| Company names | Headline / professional title |
| Education school & degree | Summary |
| Contact identity (name, email, phone) | Role titles (toward JD role) |
| Projects / certifications (when parsed) | Bullets from JD duties |
| Skill-section structure (group count) | Skills/tools from JD keywords |
| | Dates **if** JD states N years (career starts N+1 years ago; ≥2 years/role; no overlaps; older roles dropped) |

You assert the skills and timeline you keep. Prefer reviewing before you submit anywhere.

---

## What “no APIs” means

| Layer | Where it runs |
| --- | --- |
| Website hosting | Vercel (static Next.js app) |
| Keyword / ATS scoring | Your browser |
| Rules-based rewrite | Your browser |
| Optional AI polish | Your browser via WebLLM (weights download from the model CDN once, then cache) |

Nothing is sent to OpenAI, Anthropic, or similar chat APIs. No env secrets are required to deploy.

---

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

```bash
npm run build
npm run start
```

---

## Deploy

1. Fork or clone this repo.
2. Import it in [Vercel](https://vercel.com/new).
3. Deploy with defaults — **no environment variables**.

Prefer Git-connected deploys (or `vercel build` then `vercel deploy --prebuilt`) so production matches `main`.

---

## Tips

- Use clear headings: `SUMMARY`, `SKILLS`, `EXPERIENCE`, `EDUCATION`.
- Rules redesign works without WebGPU. Neural polish needs a usable GPU adapter (not just `navigator.gpu` present).
- History is saved only on this device (IndexedDB).

---

## Project layout

```
src/app/                 Main page
src/components/          UI
src/lib/ats/             Keywords, score, role/years extraction
src/lib/parse/           Resume paste parser
src/lib/rewrite/         Rules engine + JD duty → bullets + LLM merge
src/lib/llm/             WebLLM loader (optional)
src/lib/export/          Jake LaTeX, Markdown, print/PDF
src/lib/storage/         IndexedDB history
```
