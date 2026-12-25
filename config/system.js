/**
 * CloudWise — single configuration file for ALL system parameters.
 * Problem 2, Cloud Hackathon 2026 (25VA302, Units 1 to 3 only).
 * Every value on page 1 of the problem statement is kept here so it is easy
 * to find and change during the viva's "small live modification" task.
 */

export const SYSTEM = Object.freeze({
  // Fixed problem parameters (page 1)
  targetUtilisation: 0.70,
  minInstances: 1,
  scaleUpDelayHours: 1,
  hoursPerDay: 24,
  daysPerMonth: 30,
  hoursPerMonth: 720,
  paasScaleStep: 1, // PaaS scales one instance at a time
  onPremiseAmortisationMonths: 36,

  // ABES Cloud rate card (fictional provider, page 1)
  iaasSizes: Object.freeze([
    Object.freeze({ key: 'small', label: 'IaaS Small', vcpu: 2, ramGb: 4, ratePerHour: 4, capacityRps: 100 }),
    Object.freeze({ key: 'medium', label: 'IaaS Medium', vcpu: 4, ramGb: 8, ratePerHour: 8, capacityRps: 200 }),
    Object.freeze({ key: 'large', label: 'IaaS Large', vcpu: 8, ramGb: 16, ratePerHour: 16, capacityRps: 400 }),
  ]),
  reservedDiscount: 0.40, // 40% off, charged for all 720 hours
  paas: Object.freeze({ label: 'PaaS app instance', ratePerHour: 6, capacityRps: 150 }),
  saas: Object.freeze({ label: 'SaaS subscription', ratePerUserPerMonth: 150, capacityRps: Infinity }),
  onPremise: Object.freeze({
    label: 'On-premise server (= VM Large)',
    capex: 240000,
    monthlyPowerAndUpkeep: 3000,
    capacityRps: 400,
  }),
  storageRatePerGbMonth: 2,
  dataOutRatePerGb: 5,

  // Deployment identity (roll number is public submission info, not a secret).
  // ROLL_NO env var, if set in Vercel, overrides this default.
  rollNo: '2500321540222',
  rollLastTwoDigits: '22',
  problemNumber: 2,
});

export const RUPEE = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const RUPEE_PRECISE = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatRupees(value) {
  return RUPEE_PRECISE.format(Number.isFinite(value) ? value : 0);
}
