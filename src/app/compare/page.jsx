'use client';

import { useEffect, useState } from 'react';
import { formatRupees } from '../../../config/system.js';

export default function ComparePage() {
  const [scenarios, setScenarios] = useState([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    fetch('/api/scenarios', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load scenarios.');
        const list = data.scenarios || [];
        setScenarios(list);
        const qa = params.get('a');
        const qb = params.get('b');
        setA(list.some((s) => s.id === qa) ? qa : (list[0]?.id || ''));
        setB(list.some((s) => s.id === qb) ? qb : (list[1]?.id || list[0]?.id || ''));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const left = scenarios.find((s) => s.id === a);
  const right = scenarios.find((s) => s.id === b);

  const rows = left && right ? [
    ['Scenario', (s) => s.name],
    ['Users', (s) => s.workload.users],
    ['Peak traffic (req/s)', (s) => s.estimate.workload.peakRps],
    ['Storage (GB)', (s) => s.workload.storageGb],
    ['Data out (GB)', (s) => s.workload.dataOutGb],
    ['OS-level control', (s) => s.workload.needsOsControl ? 'Yes' : 'No'],
    ['Data on campus', (s) => s.workload.dataOnCampus ? 'Yes' : 'No'],
    ['Recommended deployment', (s) => s.estimate.recommendation.deploymentModel],
    ['Recommended service model', (s) => s.estimate.recommendation.serviceModel],
    ['Cheapest option', (s) => `${s.estimate.cheapestOption.label} (${formatRupees(s.estimate.cheapestOption.total)})`],
    ...['onDemandIaaS', 'reservedIaaS', 'paas', 'saas', 'onPremise'].map((key) => [
      `Monthly total · ${key === 'onDemandIaaS' ? 'On-demand IaaS' : key === 'reservedIaaS' ? 'Reserved IaaS' : key === 'paas' ? 'PaaS' : key === 'saas' ? 'SaaS' : 'On-premise'}`,
      (s) => formatRupees(s.estimate.costComparison.find((o) => o.key === key)?.total),
    ]),
    ['Over-provisioning waste %', (s) => `${s.estimate.elasticity.overProvisioningWastePct}%`],
    ['Money saved by scaling / day', (s) => formatRupees(s.estimate.elasticity.moneySavedByScaling)],
    ['SLA breach hours', (s) => s.estimate.elasticity.breachHours.join(', ') || 'None'],
    ['Break-even month (on-prem)', (s) => s.estimate.bonus.breakEven.breakEvenMonth ?? 'Not within 36 months'],
    ['Cheapest mixed plan / month', (s) => formatRupees(s.estimate.bonus.mixedPlan.total)],
  ] : [];

  return (
    <>
      <h1 className="page-title">Side-by-side scenario comparison</h1>
      <p className="page-subtitle">Compare any two saved scenarios from Neon Postgres across cost, recommendation and elasticity.</p>
      {error && <div className="alert alert-error">{error}</div>}
      {loading && <div className="card">Loading scenarios…</div>}
      {!loading && scenarios.length < 2 && !error && (
        <div className="alert alert-info">
          Save at least two scenarios on the <a href="/">workload advisor</a> to compare them side by side.
        </div>
      )}

      <div className="card">
        <div className="grid-2">
          <div>
            <label className="field" htmlFor="scenarioA">Scenario A</label>
            <select id="scenarioA" value={a} onChange={(e) => setA(e.target.value)}>
              {scenarios.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
            </select>
          </div>
          <div>
            <label className="field" htmlFor="scenarioB">Scenario B</label>
            <select id="scenarioB" value={b} onChange={(e) => setB(e.target.value)}>
              {scenarios.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
            </select>
          </div>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>A · <a href={`/scenario/${left.id}`}>{left.name}</a></th>
                <th>B · <a href={`/scenario/${right.id}`}>{right.name}</a></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, getter]) => (
                <tr key={label}>
                  <td><strong>{label}</strong></td>
                  <td>{String(getter(left))}</td>
                  <td>{String(getter(right))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
