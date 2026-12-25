import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getScenario } from '../../../lib/db.js';
import EstimateView from '../../../components/EstimateView.jsx';

export const dynamic = 'force-dynamic';

export default async function ScenarioPage({ params }) {
  const { id } = await params;
  let scenario;
  try {
    scenario = await getScenario(id);
  } catch (err) {
    return (
      <>
        <h1 className="page-title">Saved scenario · {id}</h1>
        <div className="alert alert-error">{err.message}</div>
      </>
    );
  }
  if (!scenario) notFound();

  return (
    <>
      <h1 className="page-title">Saved scenario · {scenario.name}</h1>
      <p className="page-subtitle">
        Shareable URL <code>/scenario/{id}</code> ·{' '}
        <Link href={`/compare?a=${id}`}>Compare with another scenario</Link> ·{' '}
        <Link href="/scenarios">All saved scenarios</Link>
      </p>
      <EstimateView result={scenario.estimate} showSave={false} />
    </>
  );
}
