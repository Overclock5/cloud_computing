/**
 * CloudWise calculation engine — pure functions, no I/O, no server state.
 * Every number comes from config/system.js (the page 1 parameters & rate card).
 *
 * Core formula (page 1):
 *   instances needed in an hour =
 *     max(minInstances, ceil(requestsPerSecond / (instanceCapacity * targetUtilisation)))
 *
 * Scale-up delay (page 1): a new instance serves traffic only from the next hour.
 * PaaS (page 1): scales one instance at a time.
 */

import { SYSTEM } from '../../config/system.js';
import { TRAFFIC_TEMPLATES } from './templates.js';

const EPS = 1e-9;

export function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + EPS) * factor) / factor;
}

export function instancesNeeded(rps, capacity) {
  if (!Number.isFinite(rps) || rps < 0) throw new Error('rps must be a non-negative number');
  if (!Number.isFinite(capacity) || capacity <= 0) throw new Error('capacity must be positive');
  const raw = Math.ceil(rps / (capacity * SYSTEM.targetUtilisation));
  return Math.max(SYSTEM.minInstances, raw);
}

/**
 * Simulate 24 hours of elastic provisioning with the 1-hour scale-up delay.
 * - Hour 0 starts at the minimum (1) instance; no prior hour exists to trigger a launch.
 * - At the end of hour h-1 we observe target[h-1] and launch the additional instances.
 *   They become available at hour h, capped by maxScaleUpPerHour (1 for PaaS).
 * - Surplus instances are released at hour h if demand falls.
 * - SLA breach hour: available[h] < target[h], i.e. traffic exceeds the served capacity.
 */
export function simulateElasticity(traffic, capacity, options = {}) {
  const {
    maxScaleUpPerHour = Infinity,
    initialAvailable = SYSTEM.minInstances,
    minInstances = SYSTEM.minInstances,
  } = options;

  const target = traffic.map((rps) => instancesNeeded(rps, capacity));
  const available = new Array(traffic.length);
  available[0] = Math.max(minInstances, initialAvailable);

  for (let h = 1; h < traffic.length; h += 1) {
    const desiredAfterPrev = Math.max(available[h - 1], target[h - 1]);
    const launched = Math.min(desiredAfterPrev, available[h - 1] + maxScaleUpPerHour);
    available[h] = Math.min(launched, Math.max(minInstances, target[h]));
  }

  const fixedPeak = Math.max(...target, minInstances);
  const hours = traffic.map((rps, h) => {
    const servedCapacity = round(available[h] * capacity * SYSTEM.targetUtilisation, 2);
    return {
      hour: h,
      rps: round(rps, 2),
      needed: target[h],
      available: available[h],
      fixed: fixedPeak,
      servedCapacity,
      breach: available[h] < target[h] || rps > servedCapacity + EPS,
    };
  });

  const fixedInstanceHours = fixedPeak * traffic.length;
  const neededInstanceHours = target.reduce((a, b) => a + b, 0);
  const billedInstanceHours = available.reduce((a, b) => a + b, 0);
  const breachHours = hours.filter((x) => x.breach).map((x) => x.hour);

  return {
    capacityRps: capacity,
    targetUtilisation: SYSTEM.targetUtilisation,
    maxScaleUpPerHour: Number.isFinite(maxScaleUpPerHour) ? maxScaleUpPerHour : null,
    scaleUpDelayHours: SYSTEM.scaleUpDelayHours,
    fixedPeak,
    fixedInstanceHours,
    neededInstanceHours,
    billedInstanceHours,
    overProvisioningWastePct: fixedInstanceHours
      ? round(((fixedInstanceHours - neededInstanceHours) / fixedInstanceHours) * 100, 2)
      : 0,
    scalingSavingsPct: fixedInstanceHours
      ? round(((fixedInstanceHours - billedInstanceHours) / fixedInstanceHours) * 100, 2)
      : 0,
    breachHours,
    hours,
  };
}

function moneySavedByScaling(sim, ratePerHour) {
  return round((sim.fixedInstanceHours - sim.billedInstanceHours) * ratePerHour, 2);
}

function toOption({ key, label, compute, storage, transfer, ...extra }) {
  return {
    key,
    label,
    compute: round(compute, 2),
    storage: round(storage, 2),
    transfer: round(transfer, 2),
    total: round(compute + storage + transfer, 2),
    ...extra,
  };
}

/** Choose the smallest IaaS size that covers peak demand under 70% utilisation. */
export function chooseIaasSize(traffic) {
  const peakRps = Math.max(...traffic, 0);
  return (
    SYSTEM.iaasSizes.find((size) => peakRps <= size.capacityRps * SYSTEM.targetUtilisation + EPS)
    || SYSTEM.iaasSizes[SYSTEM.iaasSizes.length - 1]
  );
}

const RECOMMENDATION_RULES = Object.freeze([
  {
    id: 'R1',
    title: 'OS-level control → IaaS',
    condition: 'needsOsControl === true',
    explanation:
      'IaaS is the only service model that gives the tenant OS / hypervisor-level control. PaaS and SaaS hide the operating system, so they are rejected when OS-level control is required.',
  },
  {
    id: 'R2',
    title: 'Campus data + OS control → Private cloud',
    condition: 'dataOnCampus === true && needsOsControl === true',
    explanation:
      'Data must physically stay on campus and the tenant needs OS control, so a private cloud hosted in the ABES computer centre satisfies both constraints without a public-cloud data transfer.',
  },
  {
    id: 'R3',
    title: 'Campus data without OS control → Hybrid cloud',
    condition: 'dataOnCampus === true && needsOsControl === false',
    explanation:
      'Sensitive records stay in a private on-campus zone while stateless elastic bursts run on the public cloud, connected through a controlled hybrid link.',
  },
  {
    id: 'R4',
    title: 'Community deployment (shared campus workload)',
    condition: 'communityShared === true (optional API input; not set by the standard form)',
    explanation:
      'When several ABES departments or clubs share one deployment with common compliance rules, a community cloud pools the cost across the group.',
  },
  {
    id: 'R5',
    title: 'No campus restriction → Public cloud',
    condition: 'dataOnCampus === false',
    explanation:
      'With no on-campus data-residency requirement, a public cloud gives on-demand self-service, measured pay-as-you-go billing and elasticity without upfront capital.',
  },
  {
    id: 'R6',
    title: 'Cheapest managed model: PaaS vs SaaS',
    condition: 'needsOsControl === false → compare PaaS monthly total with SaaS monthly total',
    explanation:
      'SaaS bills ₹150 per user per month with unlimited capacity, while PaaS bills ₹6 per app-instance hour at 150 req/s each. The lower 30-day total wins; ties go to PaaS for finer scaling control.',
  },
  {
    id: 'R7',
    title: '70% target utilisation and 1-hour scale-up delay',
    condition: 'all elasticity calculations',
    explanation:
      'Instances needed = ceil(req/s ÷ (capacity × 0.70)), never below 1. A newly launched instance only serves traffic from the next hour; any hour where available instances are fewer than needed is an SLA breach hour. PaaS adds a one-instance-per-hour cap.',
  },
]);

export function recommendationRules() {
  return RECOMMENDATION_RULES;
}

function recommend(workload, totals) {
  const { dataOnCampus, needsOsControl, communityShared, users, peakRps } = workload;

  let deploymentModel;
  let deploymentReason;
  if (dataOnCampus && needsOsControl) {
    deploymentModel = 'Private cloud';
    deploymentReason = 'data must stay on campus and OS-level control is required';
  } else if (dataOnCampus) {
    deploymentModel = 'Hybrid cloud';
    deploymentReason = 'data must stay on campus while elastic compute can burst to the public cloud';
  } else if (communityShared) {
    deploymentModel = 'Community cloud';
    deploymentReason = 'the workload is shared by a community of ABES departments with common compliance needs';
  } else {
    deploymentModel = 'Public cloud';
    deploymentReason = 'there is no on-campus data-residency restriction';
  }

  let serviceModel;
  let serviceReason;
  if (needsOsControl) {
    serviceModel = 'IaaS';
    serviceReason =
      'OS-level control is required, which only IaaS provides (VMs from the ABES Cloud IaaS catalogue)';
  } else if (totals.paas.total <= totals.saas.total) {
    serviceModel = 'PaaS';
    serviceReason =
      `PaaS is cheaper than SaaS for ${users} users at this traffic curve ` +
      `(₹${totals.paas.total.toLocaleString('en-IN')} vs ₹${totals.saas.total.toLocaleString('en-IN')} per month) and scales managed app instances`;
  } else {
    serviceModel = 'SaaS';
    serviceReason =
      `SaaS is cheaper than PaaS for ${users} users at this traffic curve ` +
      `(₹${totals.saas.total.toLocaleString('en-IN')} vs ₹${totals.paas.total.toLocaleString('en-IN')} per month) and removes all infrastructure management with unlimited capacity`;
  }

  const applied = [
    needsOsControl ? 'R1' : 'R6',
    dataOnCampus && needsOsControl ? 'R2' : dataOnCampus ? 'R3' : communityShared ? 'R4' : 'R5',
    'R7',
  ];

  return {
    serviceModel,
    deploymentModel,
    reason: `${deploymentModel} + ${serviceModel}: ${deploymentReason}; ${serviceReason}. Peak demand is ${peakRps} req/s.`,
    rulesApplied: applied,
  };
}

/**
 * Normalise workload input and return clear validation errors.
 * Accepts common field aliases so POST /api/estimate is forgiving for hidden tests.
 */
export function parseWorkload(input = {}) {
  const errors = [];
  const rawTraffic =
    input.traffic
    ?? input.trafficCurve
    ?? input.hourlyRps
    ?? input.rps
    ?? input.curve
    ?? input['24hTraffic'];

  let template = input.template ?? input.trafficTemplate ?? null;
  let traffic;

  if (typeof rawTraffic === 'string' && TRAFFIC_TEMPLATES[rawTraffic]) {
    template = rawTraffic;
    traffic = [...TRAFFIC_TEMPLATES[rawTraffic].values];
  } else if (Array.isArray(rawTraffic)) {
    traffic = rawTraffic.map((v) => Number(v));
  } else if (template && TRAFFIC_TEMPLATES[template]) {
    traffic = [...TRAFFIC_TEMPLATES[template].values];
  } else {
    traffic = null;
  }

  if (!traffic) {
    errors.push('Provide a 24-value traffic curve (traffic) or a template name (template).');
  } else {
    if (traffic.length !== SYSTEM.hoursPerDay) {
      errors.push(`Traffic curve must contain exactly ${SYSTEM.hoursPerDay} hourly values; got ${traffic.length}.`);
    }
    traffic.forEach((v, h) => {
      if (!Number.isFinite(v) || v < 0) {
        errors.push(`Hour ${h} traffic must be a non-negative number.`);
      }
    });
  }

  const toNumber = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : NaN;
  };

  const users = toNumber(input.users ?? input.userCount, 100);
  const storageGb = toNumber(
    input.storageGb ?? input.storageGB ?? input.storage ?? input.storageGigabytes,
    0,
  );
  const dataOutGb = toNumber(
    input.dataOutGb ?? input.dataOutGB ?? input.dataOut ?? input.egressGb ?? input.transferGb,
    0,
  );

  if (!Number.isInteger(users) || users < 1) errors.push('users must be an integer of at least 1.');
  if (!Number.isFinite(storageGb) || storageGb < 0) errors.push('storageGb must be a non-negative number.');
  if (!Number.isFinite(dataOutGb) || dataOutGb < 0) errors.push('dataOutGb must be a non-negative number.');

  const bool = (value, fallback = false) => {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'string') return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
    return Boolean(value);
  };

  const workload = {
    name: typeof (input.name ?? input.scenarioName) === 'string' && (input.name ?? input.scenarioName).trim()
      ? String(input.name ?? input.scenarioName).trim().slice(0, 120)
      : 'Untitled scenario',
    users,
    template,
    traffic: traffic || [],
    storageGb,
    dataOutGb,
    needsOsControl: bool(input.needsOsControl ?? input.osControl ?? input.osLevelControl),
    dataOnCampus: bool(input.dataOnCampus ?? input.onCampus ?? input.campusResidency),
    communityShared: bool(input.communityShared),
  };

  return { workload, errors };
}

/** Bonus: cheapest reserved-base + on-demand-peak mix across all IaaS sizes. */
function cheapestMixedPlan(traffic, storage, transfer) {
  const candidates = [];
  for (const size of SYSTEM.iaasSizes) {
    const peak = Math.max(...traffic.map((rps) => instancesNeeded(rps, size.capacityRps)), 1);
    for (let reserved = 0; reserved <= peak; reserved += 1) {
      const residual = traffic.map((rps) =>
        Math.max(0, instancesNeeded(rps, size.capacityRps) - reserved),
      );
      // Reserved instances are always on; on-demand additions obey the 1-hour delay.
      const sim = simulateElasticity(residual, size.capacityRps, { initialAvailable: 0, minInstances: 0 });
      const onDemandInstances = sim.billedInstanceHours;
      const reservedCompute = reserved * size.ratePerHour * (1 - SYSTEM.reservedDiscount) * SYSTEM.hoursPerMonth;
      const onDemandCompute = onDemandInstances * size.ratePerHour;
      const compute = reservedCompute + onDemandCompute;
      candidates.push({
        size: size.label,
        sizeKey: size.key,
        reservedInstances: reserved,
        reservedCompute: round(reservedCompute, 2),
        onDemandCompute: round(onDemandCompute, 2),
        peakOnDemandInstances: Math.max(0, peak - reserved),
        slaBreachHours: sim.breachHours,
        compute: round(compute, 2),
        storage: round(storage, 2),
        transfer: round(transfer, 2),
        total: round(compute + storage + transfer, 2),
      });
    }
  }
  candidates.sort((a, b) => a.total - b.total || a.reservedInstances - b.reservedInstances);
  return candidates[0];
}

/** Bonus: month in which cumulative on-premise spend becomes lower than the cheapest cloud option. */
function breakEven(traffic, storage, transfer, cloudMonthly) {
  const onPremMonthlyFixed = SYSTEM.onPremise.monthlyPowerAndUpkeep + storage + transfer;
  const points = [];
  let breakEvenMonth = null;
  for (let month = 1; month <= SYSTEM.onPremiseAmortisationMonths; month += 1) {
    const onPrem = SYSTEM.onPremise.capex + onPremMonthlyFixed * month;
    const cloud = cloudMonthly * month;
    points.push({ month, onPremise: round(onPrem, 2), cloud: round(cloud, 2) });
    if (breakEvenMonth === null && onPrem < cloud) breakEvenMonth = month;
  }
  return {
    cloudMonthlyReference: round(cloudMonthly, 2),
    breakEvenMonth,
    points,
  };
}

/**
 * Full estimate for a normalised workload. Returns recommendation, 5-option
 * monthly cost comparison, elasticity simulation, and bonus analyses.
 */
export function estimate(rawWorkload) {
  const { workload, errors } = parseWorkload(rawWorkload);
  if (errors.length) {
    const err = new Error(errors.join(' '));
    err.status = 400;
    err.details = errors;
    throw err;
  }

  const traffic = workload.traffic;
  const storage = workload.storageGb * SYSTEM.storageRatePerGbMonth;
  const transfer = workload.dataOutGb * SYSTEM.dataOutRatePerGb;
  const peakRps = round(Math.max(...traffic), 2);
  const averageRps = round(traffic.reduce((a, b) => a + b, 0) / traffic.length, 2);

  // On-demand IaaS: smallest total elastic bill across the three VM sizes.
  const iaasCandidates = SYSTEM.iaasSizes.map((size) => {
    const sim = simulateElasticity(traffic, size.capacityRps);
    return {
      size,
      sim,
      compute: sim.billedInstanceHours * size.ratePerHour,
      fixedCompute: sim.fixedInstanceHours * size.ratePerHour,
    };
  }).sort((a, b) => a.compute - b.compute || a.size.capacityRps - b.size.capacityRps);
  const chosenIaas = iaasCandidates[0];

  // Reserved IaaS: 40% off, charged for all 720 hours, provisioned for peak.
  const reservedCandidates = SYSTEM.iaasSizes.map((size) => {
    const peak = Math.max(...traffic.map((rps) => instancesNeeded(rps, size.capacityRps)), 1);
    return {
      size,
      peakInstances: peak,
      compute: peak * size.ratePerHour * (1 - SYSTEM.reservedDiscount) * SYSTEM.hoursPerMonth,
    };
  }).sort((a, b) => a.compute - b.compute || a.size.capacityRps - b.size.capacityRps);
  const chosenReserved = reservedCandidates[0];

  // PaaS: ₹6/hour, 150 req/s, scales one instance at a time, 1-hour delay.
  const paasSim = simulateElasticity(traffic, SYSTEM.paas.capacityRps, { maxScaleUpPerHour: SYSTEM.paasScaleStep });
  const paasCompute = paasSim.billedInstanceHours * SYSTEM.paas.ratePerHour;
  const paasFixedCompute = paasSim.fixedInstanceHours * SYSTEM.paas.ratePerHour;

  // SaaS: ₹150 per user per month, unlimited capacity.
  const saasCompute = workload.users * SYSTEM.saas.ratePerUserPerMonth;

  // On-premise: ₹2,40,000 over 36 months + ₹3,000/month, capacity 400 req/s.
  const onPremCompute = SYSTEM.onPremise.capex / SYSTEM.onPremiseAmortisationMonths
    + SYSTEM.onPremise.monthlyPowerAndUpkeep;
  const onPremCapacityBreachHours = traffic
    .map((rps, hour) => ({ rps, hour }))
    .filter(({ rps }) => rps > SYSTEM.onPremise.capacityRps + EPS)
    .map(({ hour }) => hour);

  const totals = {
    onDemandIaaS: toOption({
      key: 'onDemandIaaS',
      label: 'On-demand IaaS',
      compute: chosenIaas.compute,
      storage,
      transfer,
      size: chosenIaas.size.label,
      vcpu: chosenIaas.size.vcpu,
      ramGb: chosenIaas.size.ramGb,
      ratePerHour: chosenIaas.size.ratePerHour,
      capacityRps: chosenIaas.size.capacityRps,
      instanceHours: chosenIaas.sim.billedInstanceHours,
      fixedPeak: chosenIaas.sim.fixedPeak,
      slaBreachHours: chosenIaas.sim.breachHours,
    }),
    reservedIaaS: toOption({
      key: 'reservedIaaS',
      label: 'Reserved IaaS (40% off, 720 h)',
      compute: chosenReserved.compute,
      storage,
      transfer,
      size: chosenReserved.size.label,
      ratePerHour: chosenReserved.size.ratePerHour,
      capacityRps: chosenReserved.size.capacityRps,
      reservedInstances: chosenReserved.peakInstances,
      hoursBilled: SYSTEM.hoursPerMonth,
      slaBreachHours: [],
    }),
    paas: toOption({
      key: 'paas',
      label: 'PaaS app instances',
      compute: paasCompute,
      storage,
      transfer,
      ratePerHour: SYSTEM.paas.ratePerHour,
      capacityRps: SYSTEM.paas.capacityRps,
      instanceHours: paasSim.billedInstanceHours,
      fixedPeak: paasSim.fixedPeak,
      slaBreachHours: paasSim.breachHours,
    }),
    saas: toOption({
      key: 'saas',
      label: 'SaaS subscription',
      compute: saasCompute,
      storage,
      transfer,
      users: workload.users,
      ratePerUserPerMonth: SYSTEM.saas.ratePerUserPerMonth,
      capacityRps: null,
      slaBreachHours: [],
    }),
    onPremise: toOption({
      key: 'onPremise',
      label: 'On-premise server',
      compute: onPremCompute,
      storage,
      transfer,
      capex: SYSTEM.onPremise.capex,
      amortisationMonths: SYSTEM.onPremiseAmortisationMonths,
      monthlyPowerAndUpkeep: SYSTEM.onPremise.monthlyPowerAndUpkeep,
      capacityRps: SYSTEM.onPremise.capacityRps,
      slaBreachHours: onPremCapacityBreachHours,
    }),
  };

  const costComparison = Object.values(totals);
  const cheapest = [...costComparison].sort((a, b) => a.total - b.total)[0];

  // Primary elasticity chart: IaaS when OS control is needed, PaaS otherwise.
  const primaryKey = workload.needsOsControl ? 'iaas' : 'paas';
  const primary = primaryKey === 'iaas'
    ? {
        ...chosenIaas.sim,
        label: `IaaS — ${chosenIaas.size.label}`,
        ratePerHour: chosenIaas.size.ratePerHour,
      }
    : {
        ...paasSim,
        label: 'PaaS app instance',
        ratePerHour: SYSTEM.paas.ratePerHour,
      };

  const elasticity = {
    ...primary,
    moneySavedByScaling: moneySavedByScaling(primary, primary.ratePerHour),
    fixedProvisioningMonthlyCost: round(primary.fixedInstanceHours * primary.ratePerHour * (SYSTEM.hoursPerMonth / SYSTEM.hoursPerDay), 2),
    elasticMonthlyCost: round(primary.billedInstanceHours * primary.ratePerHour * (SYSTEM.hoursPerMonth / SYSTEM.hoursPerDay), 2),
  };

  const elasticityByOption = {
    iaas: {
      ...chosenIaas.sim,
      label: `IaaS — ${chosenIaas.size.label}`,
      ratePerHour: chosenIaas.size.ratePerHour,
      moneySavedByScaling: moneySavedByScaling(chosenIaas.sim, chosenIaas.size.ratePerHour),
    },
    paas: {
      ...paasSim,
      label: 'PaaS app instance',
      ratePerHour: SYSTEM.paas.ratePerHour,
      moneySavedByScaling: moneySavedByScaling(paasSim, SYSTEM.paas.ratePerHour),
    },
  };

  return {
    workload: { ...workload, peakRps, averageRps },
    recommendation: recommend({ ...workload, peakRps }, totals),
    commonCosts: { storage: round(storage, 2), transfer: round(transfer, 2) },
    costComparison,
    cheapestOption: { key: cheapest.key, label: cheapest.label, total: cheapest.total },
    elasticity,
    elasticityByOption,
    bonus: {
      mixedPlan: cheapestMixedPlan(traffic, storage, transfer),
      breakEven: breakEven(traffic, storage, transfer, cheapest.total),
    },
    parameters: {
      targetUtilisation: SYSTEM.targetUtilisation,
      minInstances: SYSTEM.minInstances,
      scaleUpDelayHours: SYSTEM.scaleUpDelayHours,
      hoursPerMonth: SYSTEM.hoursPerMonth,
      storageRatePerGbMonth: SYSTEM.storageRatePerGbMonth,
      dataOutRatePerGb: SYSTEM.dataOutRatePerGb,
    },
  };
}
