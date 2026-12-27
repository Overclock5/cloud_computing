'use client';

import { useEffect, useState } from 'react';
import { estimate } from '../lib/engine.js';
import { DEFAULT_WORKLOAD, TRAFFIC_TEMPLATES } from '../lib/templates.js';
import EstimateView from '../components/EstimateView.jsx';

export default function HomePage() {
  const [form, setForm] = useState(DEFAULT_WORKLOAD);
  const [result, setResult] = useState(() => estimate(DEFAULT_WORKLOAD));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Keep the traffic inputs in sync when the user picks a built-in template.
  useEffect(() => {
    if (form.template && TRAFFIC_TEMPLATES[form.template] && form.trafficDirty !== true) {
      setForm((prev) => ({ ...prev, traffic: [...TRAFFIC_TEMPLATES[form.template].values] }));
    }
  }, [form.template, form.trafficDirty]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function updateTraffic(hour, value) {
    setForm((prev) => {
      const traffic = [...prev.traffic];
      traffic[hour] = value === '' ? '' : Number(value);
      return { ...prev, traffic, trafficDirty: true };
    });
  }

  async function runEstimate(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = { ...form };
      delete payload.trafficDirty;
      const res = await fetch('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.details?.length ? data.details.join(' ') : (data.error || 'Estimate failed.'));
        return;
      }
      setResult(data);
    } catch (err) {
      setError(`Could not reach /api/estimate: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="mesh-hero page-hero no-print">
        <div className="hero-content">
          <h1 className="hero-title">Choose the right cloud model. See the real monthly cost.</h1>
          <p className="hero-subtitle">
            Describe a workload against the fictional ABES Cloud rate card. Get one service model, one deployment model,
            a 5-option monthly cost comparison and a 24-hour elasticity simulation — no real charges.
          </p>
        </div>
      </section>

      <div className="layout-main">
        <div className="advisor-column">
          <form className="card" onSubmit={runEstimate}>
            <h2>1. Workload form</h2>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="field-group">
              <label className="field" htmlFor="name">Scenario name</label>
              <input id="name" type="text" value={form.name} onChange={(e) => update('name', e.target.value)} />
            </div>

            <div className="grid-2">
              <div className="field-group">
                <label className="field" htmlFor="users">Users</label>
                <input id="users" type="number" min="1" step="1" value={form.users} onChange={(e) => update('users', e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field" htmlFor="template">Traffic template</label>
                <select
                  id="template"
                  value={form.template || ''}
                  onChange={(e) => {
                    const key = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      template: key || null,
                      trafficDirty: false,
                      traffic: key ? [...TRAFFIC_TEMPLATES[key].values] : prev.traffic,
                    }));
                  }}
                >
                  <option value="">Custom (edit 24 values)</option>
                  {Object.entries(TRAFFIC_TEMPLATES).map(([key, t]) => (
                    <option key={key} value={key}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field">24-hour traffic curve (requests per second, hour 0–23)</label>
              <div className="traffic-grid">
                {form.traffic.map((val, hour) => (
                  <div className="traffic-cell" key={hour}>
                    <label htmlFor={`h-${hour}`}>{String(hour).padStart(2, '0')}:00</label>
                    <input
                      id={`h-${hour}`}
                      type="number"
                      min="0"
                      step="1"
                      value={val}
                      onChange={(e) => updateTraffic(hour, e.target.value)}
                    />
                  </div>
                ))}
              </div>
              <div className="muted" style={{ marginTop: 6 }}>
                {form.template && TRAFFIC_TEMPLATES[form.template]?.description}
              </div>
            </div>

            <div className="grid-2">
              <div className="field-group">
                <label className="field" htmlFor="storageGb">Storage (GB)</label>
                <input id="storageGb" type="number" min="0" step="1" value={form.storageGb} onChange={(e) => update('storageGb', e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field" htmlFor="dataOutGb">Data transfer out (GB)</label>
                <input id="dataOutGb" type="number" min="0" step="1" value={form.dataOutGb} onChange={(e) => update('dataOutGb', e.target.value)} />
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.needsOsControl}
                onChange={(e) => update('needsOsControl', e.target.checked)}
              />
              <span>
                OS-level control needed?
                <small>Drives IaaS vs managed PaaS/SaaS in the recommendation.</small>
              </span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.dataOnCampus}
                onChange={(e) => update('dataOnCampus', e.target.checked)}
              />
              <span>
                Must data stay on campus?
                <small>Drives private or hybrid deployment in the recommendation.</small>
              </span>
            </label>

            <div className="btn-row" style={{ marginTop: 18 }}>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? 'Computing…' : 'Run estimate'}
              </button>
              <span className="muted">Calls POST /api/estimate</span>
            </div>
        </form>

          <aside className="card rate-ref no-print">
            <h2>ABES Cloud rate card <span className="muted">(quick reference)</span></h2>
            <table className="ref-table">
              <thead>
                <tr><th>Service</th><th>Rate</th><th>Capacity</th></tr>
              </thead>
              <tbody>
                <tr><td>IaaS S / M / L</td><td className="num">₹4 / ₹8 / ₹16 per h</td><td className="num">100 / 200 / 400 rps</td></tr>
                <tr><td>Reserved IaaS</td><td className="num">40% off · 720 h</td><td className="num">same as IaaS</td></tr>
                <tr><td>PaaS instance</td><td className="num">₹6 per h</td><td className="num">150 rps · +1/h</td></tr>
                <tr><td>SaaS</td><td className="num">₹150 / user / mo</td><td className="num">unlimited</td></tr>
                <tr><td>On-premise</td><td className="num">₹2,40,000 / 36 mo + ₹3,000 / mo</td><td className="num">400 rps</td></tr>
                <tr><td>Storage · Data out</td><td className="num">₹2 / GB-mo · ₹5 / GB</td><td>—</td></tr>
              </tbody>
            </table>
            <p className="muted" style={{ marginTop: 10 }}>
              Elastic rule: <code>instances = max(1, ceil(rps ÷ (capacity × 0.70)))</code> with a 1-hour scale-up delay.{' '}
              <a href="/how-we-decide">All rules &amp; formulas →</a>
            </p>
          </aside>
        </div>

        <EstimateView result={result} />
      </div>
    </>
  );
}
