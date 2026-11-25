# Resume Tailor

Paste your resume and a job description. Get a version tailored to that role — with an ATS keyword score, on-device rewriting, and **no AI API keys**.

**Live app:** [https://resume-tailor-three-sepia.vercel.app](https://resume-tailor-three-sepia.vercel.app)

**Code:** [github.com/waqas-rashid1/resume-tailor](https://github.com/waqas-rashid1/resume-tailor)

---

## How to use

1. Open the live app (or run it locally — see below).
2. Paste your current resume.
3. Paste the job description.
4. Click **Analyze & tailor**.
5. Check the match score, keyword gaps, and Jake-style before/after view.
6. **Copy / download `.tex`** (Jake’s Resume LaTeX) → open in [Overleaf](https://www.overleaf.com) for a clean PDF.
7. Or use **Print / PDF preview** from the on-page Jake layout.

Optional: turn on **on-device AI polish** (Chrome/Edge + WebGPU). Your resume stays in the browser.

---

## What “no APIs” means

| Layer | Where it runs |
| --- | --- |
| Website hosting | Vercel (static Next.js app) |
| Keyword / ATS scoring | Your browser |
| Rules-based rewrite | Your browser |
| Optional AI polish | Your browser via WebLLM (model downloads once, then caches) |

Nothing is sent to OpenAI, Anthropic, or any other AI API. No env secrets are required to deploy.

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

## Deploy your own copy

1. Fork or clone this repo.
2. Import it in [Vercel](https://vercel.com/new).
3. Deploy with defaults — **no environment variables**.

Or from this folder (Vercel CLI logged in):

```bash
npx vercel --prod
```

---

## Tips for better results

- Use clear headings in your resume text: `SUMMARY`, `SKILLS`, `EXPERIENCE`, `EDUCATION`.
- Employers, titles, and dates stay yours. Wording is nudged toward the job description.
- AI polish needs WebGPU. Without it, rules-only mode still works.
- History is saved only on this device (IndexedDB).

---

## Project layout

```
src/app/           Main page
src/components/    Paste, score, gaps, before/after, export, history, theme
src/lib/parse/     Resume parser
src/lib/ats/       Keyword extract + ATS score
src/lib/rewrite/   Rules tailor + safe LLM merge
src/lib/llm/       Optional WebLLM engine
src/lib/export/    Markdown + print/PDF styles
src/lib/storage/   Local history
```
