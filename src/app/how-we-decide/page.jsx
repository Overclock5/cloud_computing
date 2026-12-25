import Link from 'next/link';
import { SYSTEM } from '../../../config/system.js';
import { recommendationRules } from '../../lib/engine.js';
import { TRAFFIC_TEMPLATES } from '../../lib/templates.js';

export const metadata = { title: 'How we decide · CloudWise' };

export default function HowWeDecidePage() {
  const rules = recommendationRules();
  return (
    <>
      <h1 className="page-title">How we decide</h1>
      <p className="page-subtitle">Every recommendation rule, system parameter, rate-card entry and formula — nothing hidden.</p>

      <div className="card">
        <h2>Recommendation rules (all rules, in order)</h2>
        {rules.map((r) => (
          <div className="rule-card" key={r.id}>
            <h3><span className="badge badge-primary">{r.id}</span> {r.title}</h3>
            <p className="muted"><code>{r.condition}</code></p>
            <p style={{ margin: '6px 0 0', fontSize: 13 }}>{r.explanation}</p>
          </div>
        ))}
        <p className="muted">
          Exactly one service model and one deployment model are returned. The reason string is built from the user&apos;s
          actual inputs (users, peak req/s, OS control, campus residency and monthly totals).
        </p>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>System parameters</h2>
          <table>
            <tbody>
              <tr><td>Target utilisation</td><td>{SYSTEM.targetUtilisation * 100}% per instance</td></tr>
              <tr><td>Minimum instances</td><td>{SYSTEM.minInstances} at every hour</td></tr>
              <tr><td>Scale-up delay</td><td>{SYSTEM.scaleUpDelayHours} hour (new instance serves from next hour)</td></tr>
              <tr><td>PaaS scaling step</td><td>{SYSTEM.paasScaleStep} instance at a time</td></tr>
              <tr><td>Month</td><td>{SYSTEM.daysPerMonth} days = {SYSTEM.hoursPerMonth} hours</td></tr>
              <tr><td>Storage</td><td>₹{SYSTEM.storageRatePerGbMonth} per GB-month</td></tr>
              <tr><td>Data transfer out</td><td>₹{SYSTEM.dataOutRatePerGb} per GB</td></tr>
              <tr><td>Config file</td><td><code>config/system.js</code></td></tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>ABES Cloud rate card (fictional)</h2>
          <table>
            <thead><tr><th>Option</th><th>Price</th><th>Capacity</th></tr></thead>
            <tbody>
              {SYSTEM.iaasSizes.map((s) => (
                <tr key={s.key}>
                  <td>{s.label} ({s.vcpu} vCPU, {s.ramGb} GB)</td>
                  <td>₹{s.ratePerHour}/hour</td>
                  <td>{s.capacityRps} req/s</td>
                </tr>
              ))}
              <tr><td>Reserved IaaS (any size)</td><td>40% off · all 720 hours</td><td>Same as on-demand</td></tr>
              <tr><td>PaaS app instance</td><td>₹{SYSTEM.paas.ratePerHour}/hour</td><td>{SYSTEM.paas.capacityRps} req/s</td></tr>
              <tr><td>SaaS subscription</td><td>₹{SYSTEM.saas.ratePerUserPerMonth}/user/month</td><td>Unlimited</td></tr>
              <tr><td>On-premise server (= VM Large)</td><td>₹2,40,000 / 36 mo + ₹3,000/mo</td><td>{SYSTEM.onPremise.capacityRps} req/s</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Formulas</h2>
        <div className="code-block">
{`instancesNeeded(hour) = max(1, ceil(rps[hour] / (capacity * 0.70)))

Elastic provisioning with 1-hour scale-up delay:
  available[0] = 1
  at end of hour h-1: launch max(0, needed[h-1] - available[h-1])
  available[h] = min(available[h-1] + launched, max(1, needed[h]))
  PaaS caps launched at 1 instance per hour.
  SLA breach hour: available[h] < needed[h]  (traffic exceeds served capacity)

Fixed provisioning for peak: peak = max(needed[0..23]) for every hour
  fixedInstanceHours = peak * 24
  overProvisioningWastePct = (fixedInstanceHours - sum(needed)) / fixedInstanceHours * 100
  moneySavedByScaling = (fixedInstanceHours - sum(available)) * hourlyRate

Monthly totals (30 days = 720 hours):
  on-demand IaaS = min over sizes of sum(available) * size.ratePerHour
  reserved IaaS  = min over sizes of peak(size) * size.ratePerHour * 0.60 * 720
  PaaS           = sum(available_PaaS) * 6
  SaaS           = users * 150
  on-premise     = 240000 / 36 + 3000
  storage        = storageGb * 2      transfer out = dataOutGb * 5
  option total   = compute + storage + transfer`}
        </div>
      </div>

      <div className="card">
        <h2>Traffic templates</h2>
        <div className="grid-2">
          {Object.entries(TRAFFIC_TEMPLATES).map(([key, t]) => (
            <div className="rule-card" key={key}>
              <h3>{t.label}</h3>
              <p className="muted">{t.description}</p>
              <code>[{t.values.join(', ')}]</code>
            </div>
          ))}
        </div>
        <p className="muted">Back to the <Link href="/">workload advisor</Link>.</p>
      </div>
    </>
  );
}
