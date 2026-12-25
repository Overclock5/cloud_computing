import { NextResponse } from 'next/server';
import { estimate } from '../../../lib/engine.js';
import { insertScenario, listScenarios } from '../../../lib/db.js';

export const dynamic = 'force-dynamic';

function handleError(err) {
  return NextResponse.json(
    { error: err.message || 'Database error.', details: err.details || [] },
    { status: err.status || 500 },
  );
}

/** GET /api/scenarios — list saved scenarios from Neon Postgres. */
export async function GET() {
  try {
    const rows = await listScenarios();
    return NextResponse.json(
      { scenarios: rows, count: rows.length },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleError(err);
  }
}

/** POST /api/scenarios — body { name, workload }; saves workload + computed estimate. */
export async function POST(request) {
  try {
    const body = await request.json();
    const workload = body.workload ?? body;
    const name = typeof body.name === 'string' && body.name.trim()
      ? body.name.trim().slice(0, 120)
      : (workload.name || 'Untitled scenario');
    const result = estimate({ ...workload, name });
    const row = await insertScenario(name, result.workload, result);
    return NextResponse.json(
      { scenario: row, shareUrl: `/scenario/${row.id}` },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleError(err);
  }
}
