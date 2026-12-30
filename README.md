# CloudWise — Service-Model and Cost Advisor

## 1. Project overview

- **Project name:** CloudWise
- **Student:** Vineet Sharma · **University roll number:** `2500321540222` · **Section:** `02` · **Roll-number variant (last two digits `22`):** `[ASSIGNED VARIANT FROM COORDINATOR — KEEP FIXED PAGE 1 PARAMETERS UNCHANGED]`
- **Problem chosen:** **2 — CloudWise: A Service-Model and Cost Advisor** (Cloud Hackathon 2026, Fundamental Cloud Computing 25VA302, Second Year, Individual, 48 hours)
- **Summary (≤ 15 words):** Recommends cloud service and deployment models, compares monthly costs, and simulates 24-hour elasticity.

Users enter a workload (users, 24-hour traffic curve or template, storage, data-out, OS-level control, campus residency). CloudWise recommends one service model and one deployment model with an explained rule, compares the monthly cost of on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise using the fictional ABES Cloud rate card, and simulates elastic scaling with the 1-hour scale-up delay, over-provisioning waste, money saved and SLA breach hours. Saved scenarios live in a cloud database with shareable URLs and side-by-side comparison. All prices are simulated; nothing is charged.

## 2. System parameters

All values from page 1 of the problem statement are in **one config file: `config/system.js`** (including the full ABES Cloud rate card), so changing a parameter during the viva takes one edit and a redeploy.

| Parameter | Value |
|---|---|
| Target utilisation | 70% per instance |
| Minimum instances | 1, at every hour |
| Scale-up delay | 1 hour: a new instance serves traffic only from the next hour |
| Instances needed / hour | `max(1, ceil(requests per second ÷ (instance capacity × 0.70)))` |
| Month | 30 days = 720 hours |
| IaaS VM Small | 2 vCPU, 4 GB · ₹4/hour · 100 req/s |
| IaaS VM Medium | 4 vCPU, 8 GB · ₹8/hour · 200 req/s |
| IaaS VM Large | 8 vCPU, 16 GB · ₹16/hour · 400 req/s |
| Reserved IaaS (any size) | 40% off, charged for all 720 hours · same capacity |
| PaaS app instance | ₹6/hour · 150 req/s · scales one instance at a time |
| SaaS subscription | ₹150 per user per month · unlimited |
| On-premise server (= VM Large) | ₹2,40,000 one-time over 36 months + ₹3,000/month power & upkeep · 400 req/s |
| Storage | ₹2 per GB-month |
| Data transfer out | ₹5 per GB |

Built-in 24-hour traffic templates (`src/lib/templates.js`): College ERP, Food delivery, Steady workload, Bursty lab portal.

## 3. Technical architecture

![CloudWise architecture diagram](docs/architecture.png)

[View PNG diagram](docs/architecture.png) · [Download / view the architecture diagram (PDF)](docs/architecture.pdf)

| Layer | Technology | Where it runs | Service model | Why |
|---|---|---|---|---|
| Frontend (UI) | Next.js 15 App Router, plain React + SVG charts | **Vercel Hobby** | **SaaS** to students/evaluators; hosted on **PaaS** | One deployment with the API; Vercel is an approved free PaaS with automatic HTTPS, serverless scale-to-zero and no card |
| Backend (API) | Next.js Route Handlers (serverless functions) in the same project | **Vercel Hobby** | **PaaS** (functions-as-a-service) | Stateless compute; no server disk to lose; approved without a card; zero cost when idle |
| Calculation engine | Pure ESM JavaScript (`config/system.js`, `src/lib/engine.js`) | Bundled into both UI and serverless functions | — | Deterministic rate-card arithmetic can be unit-tested (`npm test`) and gives identical results on client and server |
| Database | **Neon Postgres (Free)** via `@neondatabase/serverless` over HTTP | Neon cloud | **PaaS / DBaaS** | Required persistent storage for saved scenarios and shareable `/scenario/{id}` URLs; scales to zero, no expiry, no card |
| Object storage | **Not needed** (explicitly stated for Problem 2) | — | — | No files are uploaded; saved scenarios are JSON in Postgres |
| Source control | Public GitHub repository (`Overclock5/cloud_computing`) | GitHub | **SaaS** | Required by the hackathon; Vercel deploys directly from Git so `/health` reports the exact deployed commit |

**Statelessness and secrets:** no important state lives in server memory or on the server's disk. Only env vars hold `DATABASE_URL`, `ROLL_NO` and optional `COMMIT_SHA`; `.env.example` lists names only. `GET /health` returns `{ "roll_no": "...", "problem": 2, "commit": "<short sha>" }` using Vercel's `VERCEL_GIT_COMMIT_SHA`.

**Concepts covered (Units 1–3 only):** on-demand self-service, elasticity, measured service / pay-as-you-go, IaaS / PaaS / SaaS, public / private / hybrid / community deployment, and cloud economics.

## 4. Proof of zero cost

| Service | Free tier used | Card needed? |
|---|---|---|
| Vercel | Hobby — personal, non-commercial; ~100 GB bandwidth, 100 GB-hours and 100,000 function calls/month; pauses rather than billing over the limit | No |
| Neon | Free — 1 GB storage, 100 compute-hours, no expiry, scales to zero | No |
| GitHub | Public repository, free | No |

**No credit or debit card was entered, and no paid or pay-as-you-go plan was started (not even a trial).** AWS, Google Cloud, DigitalOcean, Railway and Render were not used.

## 5. Scaling to 800 users

If all 800 students open CloudWise at once, the first bottleneck is **Neon's 100 free compute-hours and Vercel Hobby's 100,000 function calls / 100 GB-hours per month**, followed by Neon's single-region connection concurrency and the 1-minute cold start after 5 minutes idle. The UI and `POST /api/estimate` are pure stateless arithmetic served by Vercel serverless functions, so Vercel auto-scales horizontally by adding function instances with traffic; no single long-lived server exists to exhaust RAM or CPU. Neon scales to zero when idle and wakes on demand; bursts of scenario saves/reads are absorbed by `@neondatabase/serverless`'s HTTP connection pool, and `scenarios` has a primary key on `id` so reads stay O(1). With a real production load of 800 concurrent users, the elastic fix is to move the database to a higher Neon compute tier / add a read replica, cache read-only `/api/estimate` responses at the CDN edge (they are deterministic for a given input), and rate-limit `POST /api/scenarios`. On the free tier the workload stays within limits because each estimate is a few milliseconds of CPU and the app pauses cleanly rather than incurring charges.

## 6. Setup and API

### Local setup

```bash
npm install
cp .env.example .env.local   # fill DATABASE_URL and ROLL_NO if you want scenario saving / real /health
npm run dev                  # http://localhost:3000
npm test                     # 8 engine unit tests (node:test)
npm run build && npm run start
```

Environment variable names from `.env.example` (set in Vercel → Settings → Environment Variables):

- `DATABASE_URL` — Neon Postgres connection string (needed by `/api/scenarios`, `/scenario/[id]`, `/compare`)
- `ROLL_NO` — university roll number returned by `/health`
- `COMMIT_SHA` — optional local fallback for `/health`; on Vercel `VERCEL_GIT_COMMIT_SHA` is used automatically

### API endpoints

| Method & path | Purpose | Request / response |
|---|---|---|
| `GET /health` and `GET /api/health` | Mandatory liveness + proof of deployed commit | `{"roll_no":"...","problem":2,"commit":"a1b2c3d"}` |
| `POST /api/estimate` | **Required endpoint** — full cost breakdown for a workload | JSON body: `name`, `users`, `traffic` (24 numbers) or `template`, `storageGb`, `dataOutGb`, `needsOsControl`, `dataOnCampus` (common aliases like `rps`, `egressGb`, `osControl` also accepted). Returns `recommendation`, `costComparison` (5 options with separate compute/storage/transfer), `elasticity` (hourly needed vs available vs fixed, waste %, savings, SLA breach hours), `bonus` (break-even & cheapest mixed plan), `parameters`. |
| `GET /api/estimate?template=college-erp&users=120` | Convenience estimate from query parameters | Same response as `POST` |
| `GET /api/scenarios` | List saved scenarios from Neon Postgres | `{"scenarios":[...],"count":n}` |
| `POST /api/scenarios` | Save workload + computed estimate | `{ "name": "...", "workload": { ... } }` → `{ "scenario": {...}, "shareUrl": "/scenario/<id>" }` |
| `GET /api/scenarios/{id}` | Fetch one saved scenario | `{"scenario":{...}}` or 404 |
| `DELETE /api/scenarios/{id}` | Delete a saved scenario | `{"deleted":"<id>"}` or 404 |

Pages: `/` (workload advisor), `/how-we-decide` (every recommendation rule and formula), `/scenarios` (saved scenarios), `/scenario/{id}` (shareable saved scenario), `/compare?a={id}&b={id}` (side-by-side comparison of any two scenarios).

Example request:

```bash
curl -X POST https://<your-domain>/api/estimate \
  -H 'Content-Type: application/json' \
  -d '{"name":"College ERP","users":120,"template":"college-erp","storageGb":40,"dataOutGb":120,"needsOsControl":false,"dataOnCampus":false}'
```

## 7. Important links

- Live demo: https://cloudwise-overclock5s-projects.vercel.app
- Backend health: https://cloudwise-overclock5s-projects.vercel.app/health (returns `{"roll_no":"2500321540222","problem":2,"commit":"<deployed short sha>"}`)
- Public GitHub repository: https://github.com/Overclock5/cloud_computing
- Architecture diagram: `docs/architecture.png` and `docs/architecture.pdf` (either may be uploaded with the Google Form)
- Demo video (2–3 minutes, unlisted YouTube or Drive with view access): `[DEMO VIDEO LINK]` — see `docs/demo-script.md` for a timed recording script; paste the link here after uploading
- Test login: not required — `/` opens directly for evaluators; no credentials needed.

## 8. Declaration

The work in this repository is my own individual work, developed independently within the 48-hour hackathon window, and I can explain every file, formula and architectural choice in the viva.

**AI tools used:** Arena.ai Agent Mode AI assistant — used to write application code, unit tests, architecture diagram and documentation, and to review the problem statements. All generated code was reviewed and verified locally (`npm test`, `npm run build`, endpoint checks) before committing. No other AI services or paid APIs are used by the running application.

**Design attribution:** `DESIGN.md` follows the `stripe.com` design system from [OpenDesignMD](https://opendesignmd.com/designs/stripe/DESIGN.md) (MIT licensed), applied with local system fonts and zero external design/CDN services.
