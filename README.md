# Resume Tailor

Paste your resume and a job description. Get a tailored version that matches the role — scored for ATS keywords, rewritten on your device, with **no AI API keys**.

**Live app:** _Deploying…_ (link added after Vercel goes live)

**Repo:** [github.com/waqas-rashid1/resume-tailor](https://github.com/waqas-rashid1/resume-tailor)

---

## What it does

1. Paste your current resume
2. Paste the job description
3. Click **Analyze & tailor**
4. Review the match score, keyword gaps, and before/after
5. Copy Markdown, download `.md`, or use **Print / PDF**

Optional: turn on **on-device AI polish** (Chrome/Edge with WebGPU). Your text stays in the browser.

---

## Why no APIs?

Everything runs in your browser:

- Keyword / ATS scoring and rewrite rules always work
- Optional WebLLM model downloads once to your machine (~1–2GB), then caches
- Vercel only hosts the website — no server-side AI, no env secrets required

---

## Quick start (local)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build   # production build
npm run start   # serve the build
```

---

## Deploy on Vercel

1. Import this GitHub repo in [Vercel](https://vercel.com/new)
2. Keep the default Next.js settings
3. Deploy — **no environment variables**

Or from the project folder (if the Vercel CLI is logged in):

```bash
npx vercel --prod
```

---

## Tips

| Topic | Detail |
| --- | --- |
| Best results | Use clear section headings: `SUMMARY`, `SKILLS`, `EXPERIENCE`, `EDUCATION` |
| Honesty | Employers, titles, and dates stay yours. Wording follows the JD. |
| AI polish | Needs WebGPU (Chrome/Edge). Rules-only mode works everywhere. |
| History | Saved only in this browser (IndexedDB) — nothing is uploaded. |

---

## Project layout

```
src/app/           Main page
src/components/    UI (paste, score, gaps, before/after, export, history)
src/lib/parse/     Resume parser
src/lib/ats/       Keyword extract + ATS score
src/lib/rewrite/   Rules tailor + safe LLM merge
src/lib/llm/       Optional WebLLM engine
src/lib/export/    Markdown + print/PDF styles
src/lib/storage/   Local history
```
