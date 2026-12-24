'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatRupees } from '../../../config/system.js';

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/scenarios', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load scenarios.');
        setScenarios(data.scenarios || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1 className="page-title">Saved scenarios</h1>
      <p className="page-subtitle">Persisted in Neon Postgres — every scenario has a shareable <code>/scenario/{'{id}'}</code> URL.</p>
      {error && <div className="alert alert-error">{error}</div>}
      {loading && <div className="card">Loading scenarios…</div>}
      {!loading && !error && scenarios.length === 0 && (
        <div className="card">No saved scenarios yet. <Link href="/">Create an estimate</Link> and click “Save scenario”.</div>
      )}
      {scenarios.length > 0 && (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Users</th>
                <th>Peak req/s</th>
                <th>Recommendation</th>
                <th>Cheapest / month</th>
                <th>Saved</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/scenario/${s.id}`}><strong>{s.name}</strong></Link><div className="muted">/{s.id}</div></td>
                  <td>{s.workload.users}</td>
                  <td>{s.estimate?.workload?.peakRps}</td>
                  <td>{s.estimate?.recommendation?.deploymentModel} · {s.estimate?.recommendation?.serviceModel}</td>
                  <td>{formatRupees(s.estimate?.cheapestOption?.total)}</td>
                  <td className="muted">{new Date(s.created_at).toLocaleString('en-IN')}</td>
                  <td>
                    <Link className="btn btn-ghost btn-sm" href={`/compare?a=${s.id}`}>Compare</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 10 }}>
            Open <Link href="/compare">Side-by-side comparison</Link> to compare any two saved scenarios.
          </p>
        </div>
      )}
    </>
  );
}
