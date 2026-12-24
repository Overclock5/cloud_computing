/**
 * Built-in 24-hour traffic curves (requests per second, hour 0..23).
 * Users may pick one of these templates or edit all 24 hourly values directly.
 */

export const TRAFFIC_TEMPLATES = Object.freeze({
  'college-erp': {
    label: 'College ERP',
    description: 'Quiet nights, sharp 9 AM – 5 PM academic peak.',
    values: [20, 15, 12, 10, 10, 15, 40, 90, 180, 240, 260, 250, 220, 240, 255, 230, 160, 80, 40, 25, 20, 18, 18, 20],
  },
  'food-delivery': {
    label: 'Food delivery',
    description: 'Lunch and dinner spikes with a busy evening.',
    values: [60, 40, 25, 15, 10, 10, 20, 35, 50, 70, 110, 180, 240, 210, 140, 90, 80, 120, 200, 230, 190, 140, 100, 80],
  },
  'steady': {
    label: 'Steady workload',
    description: 'Flat 100 req/s all 24 hours — little benefit from scaling.',
    values: Array(24).fill(100),
  },
  'spiky': {
    label: 'Bursty lab portal',
    description: 'Sudden 10× result-day burst to expose the 1-hour scale-up delay.',
    values: [10, 10, 10, 10, 10, 10, 10, 20, 30, 30, 30, 30, 300, 30, 30, 30, 30, 20, 15, 10, 10, 10, 10, 10],
  },
});

export const DEFAULT_WORKLOAD = Object.freeze({
  name: 'ABES Startup MVP',
  users: 120,
  template: 'college-erp',
  traffic: [...TRAFFIC_TEMPLATES['college-erp'].values],
  storageGb: 40,
  dataOutGb: 120,
  needsOsControl: false,
  dataOnCampus: false,
});
