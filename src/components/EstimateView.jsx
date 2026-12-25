'use client';

import { useState } from 'react';
import { formatRupees } from '../../config/system.js';
import { ElasticityChart, BreakEvenChart } from './Charts.jsx';

export default function EstimateView({ result, showSave = true }) {
  const [saveState, setSaveState] = useState({ status: 'idle', message: '', url: '' });

  if (!result) return null;
  const { recommendation, costComparison, elasticity, elasticityByOption, bonus, workload, cheapestOption } = result;

  async function saveScenario() {
    setSaveState({ status: 'saving', message: 'Saving to Neon Postgres…', url: '' });
    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: workload.name, workload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save scenario.');
      setSaveState({ status: 'saved', message: 'Saved! Share this URL:', url: data.shareUrl });
    } catch (err) {
      setSaveState({ status: 'error', message: err.message, url: '' });
    }
  }

  return (
    <div className="panel-stack">
      <div className="recommendation">
        <span className="badge badge-success">Recommendation</span>
        <h2>{recommendation.deploymentModel} · {recommendation.serviceModel}</h2>
        <div className="rec-picks">
          <div className="rec-pick"><span>Service model</span><strong>{recommendation.serviceModel}</strong></div>
          <div className="rec-pick"><span>Deployment model</span><strong>{recommendation.deploymentModel}</strong></div>
          <div className="rec-pick"><span>Cheapest of 5</span><strong>{cheapestOption.label}</strong></div>
        </div>
        <p style={{ margin: '6px 0 8px', fontSize: 13 }}>{recommendation.reason}</p>
        <div className="muted">Rules applied: {recommendation.rulesApplied.join(', ')} · See{' '}
          <a href="/how-we-decide">How we decide</a> for every rule and formula.
        </div>
      </div>

      <div className="card">
        <h2>Monthly cost comparison <span className="muted">(30 days = 720 hours)</span></h2>
        <div className="chart-wrap">
          <table>
            <thead>
              <tr>
                <th>Option</th>
                <th>Compute</th>
                <th>Storage</th>
                <th>Transfer out</th>
                <th>Total / month</th>
              </tr>
            </thead>
            <tbody>
              {costComparison.map((o) => (
                <tr key={o.key} className={o.key === cheapestOption.key ? 'cheapest' : ''}>
                  <td>
                    {o.label}
                    <div className="muted">
                      {o.key === 'onDemandIaaS' && `${o.size} · ${o.ratePerHour} ₹/h · ${o.instanceHours} instance-h`}
                      {o.key === 'reservedIaaS' && `${o.size} · ${o.reservedInstances} reserved × 720 h @ 40% off`}
                      {o.key === 'paas' && `₹${o.ratePerHour}/h · 150 req/s · 1 instance/hour`}
                      {o.key === 'saas' && `${o.users} users × ₹${o.ratePerUserPerMonth}`}
                      {o.key === 'onPremise' && `₹2,40,000 ÷ 36 mo + ₹3,000/mo`}
                    </div>
                  </td>
                  <td className="num">{formatRupees(o.compute)}</td>
                  <td className="num">{formatRupees(o.storage)}</td>
                  <td className="num">{formatRupees(o.transfer)}</td>
                  <td className="num"><strong>{formatRupees(o.total)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: 10 }}>
          Storage = {workload.storageGb} GB × ₹2/GB-month = {formatRupees(result.commonCosts.storage)} ·
          Data transfer out = {workload.dataOutGb} GB × ₹5/GB = {formatRupees(result.commonCosts.transfer)}.
          All prices come from the fictional ABES Cloud rate card; nothing is really charged.
        </p>
      </div>

      <div className="card">
        <h2>Elasticity simulator <span className="muted">(70% utilisation · 1-hour scale-up delay · min 1)</span></h2>
        <div className="metric-grid">
          <div className="metric good">
            <span>Over-provisioning waste</span>
            <strong>{elasticity.overProvisioningWastePct}%</strong>
          </div>
          <div className="metric good">
            <span>Money saved by scaling</span>
            <strong>{formatRupees(elasticity.moneySavedByScaling)}</strong>
            <small className="muted">per 24-hour day ({elasticity.label})</small>
          </div>
          <div className={`metric ${elasticity.breachHours.length ? 'warn' : ''}`}>
            <span>SLA breach hours</span>
            <strong>{elasticity.breachHours.length}</strong>
          </div>
          <div className="metric">
            <span>Fixed peak / peak traffic</span>
            <strong>{elasticity.fixedPeak} inst.</strong>
            <small className="muted">{workload.peakRps} req/s peak</small>
          </div>
        </div>
        <ElasticityChart elasticity={elasticity} />
        <div style={{ marginTop: 12, fontSize: 13 }}>
          {elasticity.breachHours.length ? (
            <>
              <strong>SLA breach hours caused by the 1-hour scale-up delay:</strong>{' '}
              <div className="pill-list" style={{ marginTop: 6 }}>
                {elasticity.breachHours.map((h) => <span className="pill" key={h}>Hour {h}:00</span>)}
              </div>
            </>
          ) : (
            <span className="badge badge-success">No SLA breach hours — elastic provisioning meets demand at every hour.</span>
          )}
        </div>
        <div className="btn-row" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
            Export report as PDF
          </button>
          <span className="muted">
            Fixed peak: {elasticity.fixedInstanceHours} instance-hours · Elastic: {elasticity.billedInstanceHours} instance-hours ·
            Needed: {elasticity.neededInstanceHours} instance-hours · Monthly fixed {formatRupees(elasticity.fixedProvisioningMonthlyCost)} vs elastic {formatRupees(elasticity.elasticMonthlyCost)}
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Bonus · Break-even chart</h2>
          <BreakEvenChart breakEven={bonus.breakEven} />
          <p className="muted" style={{ marginTop: 8 }}>
            {bonus.breakEven.breakEvenMonth
              ? `On-premise becomes cheaper than the cheapest cloud plan (${cheapestOption.label}) in month ${bonus.breakEven.breakEvenMonth}.`
              : 'On-premise does not become cheaper than the cheapest cloud plan within the 36-month amortisation window.'}
          </p>
        </div>
        <div className="card">
          <h2>Bonus · Cheapest mixed plan</h2>
          <p className="muted">Reserved instances for the base load + on-demand for peaks, searched over all IaaS sizes and reservation counts.</p>
          <div className="metric-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
            <div className="metric"><span>Reserved base</span><strong>{bonus.mixedPlan.reservedInstances} × {bonus.mixedPlan.size}</strong></div>
            <div className="metric"><span>Peak on-demand</span><strong>+{bonus.mixedPlan.peakOnDemandInstances} inst.</strong></div>
            <div className="metric good"><span>Reserved compute</span><strong>{formatRupees(bonus.mixedPlan.reservedCompute)}</strong></div>
            <div className="metric good"><span>Mixed total / month</span><strong>{formatRupees(bonus.mixedPlan.total)}</strong></div>
          </div>
          <p className="muted">
            On-demand compute {formatRupees(bonus.mixedPlan.onDemandCompute)} + storage {formatRupees(bonus.mixedPlan.storage)} +
            transfer {formatRupees(bonus.mixedPlan.transfer)} · SLA breaches: {bonus.mixedPlan.slaBreachHours.length}.
          </p>
        </div>
      </div>

      {showSave && (
        <div className="card">
          <h2>Save &amp; share this scenario</h2>
          <p className="muted">Stored in Neon Postgres with its own shareable URL at <code>/scenario/{'{id}'}</code>, and usable in side-by-side <a href="/compare">comparison</a>.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={saveScenario} disabled={saveState.status === 'saving'}>
              {saveState.status === 'saving' ? 'Saving…' : 'Save scenario'}
            </button>
            {saveState.status === 'saved' && (
              <span>
                {saveState.message} <a href={saveState.url}>{saveState.url}</a>
              </span>
            )}
          </div>
          {saveState.status === 'error' && <div className="alert alert-error" style={{ marginTop: 12 }}>{saveState.message}</div>}
        </div>
      )}
    </div>
  );
}
