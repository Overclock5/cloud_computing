# CloudWise — 2 to 3 minute demo video script

Record your screen with audio (OBS, Windows Snipping Tool / Game Bar, macOS QuickTime, or Loom), export as MP4, upload as an **unlisted YouTube video** or a **Google Drive video shared with "Anyone with the link — Viewer"**, and paste the link into the Google Form and `README.md` section 7. Keep the total between 2:00 and 3:00 minutes.

**Before recording:** make sure Vercel Authentication is disabled so the public URL loads directly, and open `https://cloudwise-overclock5s-projects.vercel.app` in a clean tab.

---

## 0:00 – 0:15 · Introduction
> "Hi, I am Vineet Sharma, roll number 2500321540222, section CSE 2. I built **CloudWise**, Problem 2 — a Service-Model and Cost Advisor for the ABES Cloud rate card. It runs on Vercel Hobby and Neon Postgres free tiers, with zero cost and no card. Let me show it live."

Show the homepage hero and the workload form.

## 0:15 – 0:45 · Workload form → `POST /api/estimate`
- Pick **College ERP** in *Traffic template* (120 users, 40 GB storage, 120 GB data out).
- Point out the 24 hourly rps inputs and the two checkboxes: *OS-level control needed?* and *Must data stay on campus?*
- Click **Run estimate** and mention it calls `POST /api/estimate`, which recomputes on the serverless backend.

> "The form captures users, a 24-hour traffic curve, storage, data-out and two policy flags. Run estimate calls the serverless API and returns the full analysis."

## 0:45 – 1:15 · Recommendation + 5-option monthly cost comparison
- Highlight the navy **Recommendation** card (service model + deployment model + rules applied + link to `/how-we-decide`).
- Scroll through the **Monthly cost comparison (720 hours)** table: on-demand IaaS, reserved IaaS, PaaS, SaaS, on-premise; compute, storage and transfer shown separately; cheapest starred.

> "One service model, one deployment model with the exact rule that fired, then a 720-hour comparison of all five options with compute, storage and egress separated."

## 1:15 – 1:45 · Elasticity simulator
- Show the four metrics: over-provisioning waste %, money saved by scaling, SLA breach hours, fixed peak instances.
- Show the 24-hour SVG chart (needed vs available vs fixed peak) and the breach hour pills.
- Mention the **Export report as PDF** button (browser print stylesheet).

> "Elasticity uses 70 percent target utilisation, at least one instance, and a one-hour scale-up delay. The chart shows exactly which hours breach the SLA because of that delay, and how much is saved versus fixed peak provisioning."

## 1:45 – 2:05 · Bonus features
- Show **Break-even chart** (on-premise vs cheapest cloud over 36 months).
- Show **Cheapest mixed plan** (reserved base + on-demand peaks).

> "Two bonus analyses: the on-premise break-even month, and the cheapest mix of reserved base load plus on-demand peak instances."

## 2:05 – 2:25 · Rules transparency + saved state
- Open `/how-we-decide` briefly: every rule, rate-card row and formula in one place.
- If Neon is connected: show **Save scenario**, the `/scenario/{id}` shareable URL, `/scenarios` and `/compare?a=...&b=...`.
- If Neon is not connected yet, explain: "Saved scenarios are stored in Neon Postgres with shareable URLs and side-by-side comparison, keeping the app stateless."

## 2:25 – 2:40 · Proof of deployment + close
- Open `https://cloudwise-overclock5s-projects.vercel.app/health` in a new tab and show the JSON:
  `{"roll_no":"2500321540222","problem":2,"commit":"<deployed short sha>"}`
- Show `https://github.com/Overclock5/cloud_computing` and `docs/architecture.png` briefly.

> "Finally, `/health` proves the live build comes from my public GitHub commit before the deadline. All parameters live in `config/system.js`, so any small change can be made and redeployed live in the viva. Thank you."

---

**Checklist:** 2–3 minutes · unlisted YouTube or Drive link with view access · no real credentials or secrets shown · audio clear · `/health` visible.
