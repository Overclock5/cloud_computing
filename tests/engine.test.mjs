import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimate,
  instancesNeeded,
  parseWorkload,
  recommendationRules,
  simulateElasticity,
} from '../src/lib/engine.js';
import { SYSTEM } from '../config/system.js';
import { DEFAULT_WORKLOAD } from '../src/lib/templates.js';

test('system parameters match page 1 of the problem statement', () => {
  assert.equal(SYSTEM.rollNo, '2500321540222');
  assert.equal(SYSTEM.rollLastTwoDigits, '22');
  assert.equal(SYSTEM.problemNumber, 2);
  assert.equal(SYSTEM.targetUtilisation, 0.70);
  assert.equal(SYSTEM.minInstances, 1);
  assert.equal(SYSTEM.scaleUpDelayHours, 1);
  assert.equal(SYSTEM.hoursPerMonth, 720);
  assert.equal(SYSTEM.storageRatePerGbMonth, 2);
  assert.equal(SYSTEM.dataOutRatePerGb, 5);
  assert.equal(SYSTEM.iaasSizes.length, 3);
  assert.equal(SYSTEM.reservedDiscount, 0.40);
});

test('instancesNeeded uses ceil(rps / (capacity * 0.70)) and never goes below 1', () => {
  assert.equal(instancesNeeded(0, 100), 1);
  assert.equal(instancesNeeded(70, 100), 1);
  assert.equal(instancesNeeded(71, 100), 2);
  assert.equal(instancesNeeded(140, 100), 2);
  assert.equal(instancesNeeded(400, 150), 4); // ceil(400 / 105) = 4
});

test('1-hour scale-up delay causes SLA breach at a sudden spike', () => {
  const traffic = Array(24).fill(10);
  traffic[10] = 210; // needs ceil(210/70) = 3 instances of size 100
  traffic[11] = 210; // stays high so the delayed instances are still needed
  const sim = simulateElasticity(traffic, 100);
  assert.equal(sim.neededInstanceHours, 22 * 1 + 3 + 3);
  assert.equal(sim.hours[10].needed, 3);
  assert.equal(sim.hours[10].available, 1); // no prior warning
  assert.equal(sim.hours[10].breach, true);
  assert.equal(sim.hours[11].available, 3); // launched after hour 10, serves from hour 11
  assert.equal(sim.hours[11].breach, false);
  assert.deepEqual(sim.breachHours, [10]);
  assert.equal(sim.fixedPeak, 3);
});

test('PaaS scales only one instance at a time', () => {
  const traffic = Array(24).fill(10);
  traffic[5] = 1000; // needs ceil(1000 / 105) = 10
  traffic[6] = 1000;
  traffic[7] = 1000;
  const sim = simulateElasticity(traffic, 150, { maxScaleUpPerHour: 1 });
  assert.equal(sim.hours[5].needed, 10);
  assert.equal(sim.hours[5].available, 1);
  assert.equal(sim.hours[6].available, 2);
  assert.equal(sim.hours[7].available, 3);
});

test('cost comparison totals compute + storage + transfer exactly', () => {
  const workload = {
    name: 'Exact arithmetic test',
    users: 10,
    traffic: Array(24).fill(140), // 140 req/s -> 2 IaaS Small (70 effective each), 2 PaaS (105 each)
    storageGb: 10,
    dataOutGb: 20,
    needsOsControl: true,
    dataOnCampus: false,
  };
  const r = estimate(workload);
  assert.equal(r.commonCosts.storage, 20);   // 10 * 2
  assert.equal(r.commonCosts.transfer, 100); // 20 * 5

  // Hour 0 starts at minimum 1 instance; hours 1..23 need 2 (cold-start delay).
  const od = r.costComparison.find((o) => o.key === 'onDemandIaaS');
  assert.equal(od.size, 'IaaS Small');
  assert.equal(od.instanceHours, 47);
  assert.equal(od.compute, 188); // 47 * 4
  assert.equal(od.total, 308);

  const reserved = r.costComparison.find((o) => o.key === 'reservedIaaS');
  assert.equal(reserved.reservedInstances, 2);
  assert.equal(reserved.compute, 2 * 4 * 0.6 * 720); // 3456
  assert.equal(reserved.total, 3576);

  const paas = r.costComparison.find((o) => o.key === 'paas');
  assert.equal(paas.instanceHours, 47);
  assert.equal(paas.compute, 282); // 47 * 6
  assert.equal(paas.total, 402);

  const saas = r.costComparison.find((o) => o.key === 'saas');
  assert.equal(saas.compute, 1500); // 10 * 150
  assert.equal(saas.total, 1620);

  const onPrem = r.costComparison.find((o) => o.key === 'onPremise');
  assert.equal(onPrem.compute, Math.round((240000 / 36 + 3000) * 100) / 100);
  assert.equal(onPrem.total, Math.round((240000 / 36 + 3000 + 120) * 100) / 100);
  assert.equal(r.costComparison.length, 5);
});

test('recommendation returns one service + one deployment model with rule-based reasons', () => {
  const campusOs = estimate({ ...DEFAULT_WORKLOAD, dataOnCampus: true, needsOsControl: true });
  assert.equal(campusOs.recommendation.serviceModel, 'IaaS');
  assert.equal(campusOs.recommendation.deploymentModel, 'Private cloud');

  const campusManaged = estimate({ ...DEFAULT_WORKLOAD, dataOnCampus: true, needsOsControl: false });
  assert.equal(campusManaged.recommendation.deploymentModel, 'Hybrid cloud');
  assert.ok(['PaaS', 'SaaS'].includes(campusManaged.recommendation.serviceModel));

  const publicApp = estimate({ ...DEFAULT_WORKLOAD, dataOnCampus: false, needsOsControl: false });
  assert.equal(publicApp.recommendation.deploymentModel, 'Public cloud');
  assert.ok(['PaaS', 'SaaS'].includes(publicApp.recommendation.serviceModel));

  const community = estimate({ ...DEFAULT_WORKLOAD, communityShared: true });
  assert.equal(community.recommendation.deploymentModel, 'Community cloud');
  assert.ok(recommendationRules().length >= 7);
});

test('validation gives exact error messages and alias parsing works', () => {
  assert.throws(() => estimate({ ...DEFAULT_WORKLOAD, traffic: [1, 2, 3] }), /exactly 24 hourly values/);
  assert.throws(() => estimate({ ...DEFAULT_WORKLOAD, users: 0 }), /at least 1/);
  assert.throws(() => estimate({ ...DEFAULT_WORKLOAD, storageGb: -5 }), /non-negative/);
  const { workload, errors } = parseWorkload({
    userCount: '50', storage: '10', egressGb: '5', osControl: 'true', onCampus: 'yes', template: 'food-delivery',
  });
  assert.equal(errors.length, 0);
  assert.equal(workload.users, 50);
  assert.equal(workload.needsOsControl, true);
  assert.equal(workload.dataOnCampus, true);
  assert.equal(workload.traffic.length, 24);
});

test('bonus analyses are finite and internally consistent', () => {
  const r = estimate(DEFAULT_WORKLOAD);
  assert.equal(r.bonus.breakEven.points.length, 36);
  assert.ok(r.bonus.mixedPlan.total > 0);
  assert.ok(r.bonus.mixedPlan.reservedInstances <= 500);
  assert.ok(r.elasticity.overProvisioningWastePct >= 0 && r.elasticity.overProvisioningWastePct <= 100);
  assert.equal(typeof r.elasticity.moneySavedByScaling, 'number');
});
