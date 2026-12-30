# CloudWise — Google Form answers (copy-paste ready)

The submission form is signed-in-only, so these answers follow the official field list on **page 3 of the Problem 2 statement** (`Cloud Hackathon 2026 — Problem 2 CloudWise.pdf`, "Submission form (Google or Microsoft Form)") and the coordinator's email. Check the exact wording in your form before pasting.

| # | Form field (page 3) | Answer to enter |
|---|---|---|
| 1 | University roll number (short text) | `2500321540222` |
| 2 | Full name (short text) | `Vineet Sharma` |
| 3 | Section (CSE 1 / CSE 2 / CSE 3 / CSE AIML / CSE DS) | `CSE 2` (your section `02`) |
| 4 | Problem chosen (1 NimbusLab / 2 CloudWise / 3 CampusDrive) | `2 CloudWise` |
| 5 | Deployed frontend URL (URL) | `https://cloudwise-overclock5s-projects.vercel.app` |
| 6 | Backend /health URL (URL) | `https://cloudwise-overclock5s-projects.vercel.app/health` |
| 7 | Public GitHub repository URL (URL) | `https://github.com/Overclock5/cloud_computing` |
| 8 | Demo video link (2–3 min, unlisted YouTube or Drive) | **Record + upload first**, then paste the link here. Timed script: `docs/demo-script.md`. |
| 9 | Architecture diagram (file upload, PNG or PDF) | Upload `docs/architecture.png` **or** `docs/architecture.pdf` |
| 10 | Cloud services used for each layer (long text) | See block below |
| 11 | Test login for evaluators (short text) | `No login required — the app opens directly at / for evaluators; no credentials.` |
| 12 | AI tools used and what for (long text) | See block below |
| 13 | Declaration checkbox (own individual work, 48 h, can explain every part) | Tick the box after reviewing your code |

## Field 10 — Cloud services used for each layer (paste as-is)

```
Frontend (UI): Vercel Hobby (PaaS) — Next.js 15 App Router pages and SVG charts, auto HTTPS, scale-to-zero.
Backend (API): Vercel Hobby (PaaS / serverless functions) — Next.js Route Handlers, stateless; /api/estimate, /health, /api/scenarios.
Database: Neon Postgres Free (PaaS / DBaaS) — @neondatabase/serverless over HTTP; scenarios table for saved scenarios and shareable /scenario/{id} URLs.
Source control: GitHub public repository (SaaS) — own account, commits inside 48 hours; Vercel deploys from Git so /health reports the deployed commit.
Object storage: Not needed (explicitly stated for Problem 2); no files are uploaded.
Zero cost: free tiers only, no credit/debit card entered, no paid or pay-as-you-go plan started.
```

## Field 12 — AI tools used and what for (paste as-is)

```
Arena.ai Agent Mode AI assistant — used to write the Next.js application code, the pure calculation engine and unit tests, the architecture diagram, and the README/documentation, and to review the problem statements and verify npm test, npm run build and endpoint responses locally. OpenDesignMD's MIT-licensed stripe.com DESIGN.md was used as the visual design reference. No paid AI services or external APIs are used by the running application.
```

## Before you click Submit

1. **Disable Vercel Authentication** in Vercel Dashboard → `cloudwise` → Settings → Deployment Protection → Vercel Authentication → Disable. Otherwise the deployed frontend and `/health` show a Vercel login page to evaluators.
2. Confirm `https://cloudwise-overclock5s-projects.vercel.app/health` returns `{"roll_no":"2500321540222","problem":2,"commit":"<deployed short sha>"}` in a logged-out/incognito browser (the short sha must match the latest commit on `main`).
3. **Set `DATABASE_URL`** (Neon free branch connection string) in Vercel → Settings → Environment Variables (Production + Preview) and do the final redeploy **before** submitting, so `/api/scenarios`, `/scenario/{id}` and `/compare` work.
4. Fill `[ASSIGNED VARIANT FROM COORDINATOR — KEEP FIXED PAGE 1 PARAMETERS UNCHANGED]` in `README.md` section 1 only when your coordinator tells you the variant for last two digits `22`; do not change any fixed page-1 parameter.
5. Record the 2–3 minute demo video (`docs/demo-script.md`), upload it as **unlisted** YouTube or Drive with view access, paste its link in the form **and** in `README.md` section 7 (`[DEMO VIDEO LINK]`) and commit before submitting if you want the README link complete.
6. After submitting: **no commits and no redeploys**, keep the app live for 7 days, open it once a day, and prepare for a 3-minute viva (explain any file, 800-user scaling, one small live parameter change + redeploy).
