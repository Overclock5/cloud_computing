import { NextResponse } from 'next/server';
import { estimate, parseWorkload, recommendationRules } from '../../../lib/engine.js';

export const dynamic = 'force-dynamic';

function handleError(err) {
  return NextResponse.json(
    { error: err.message || 'Could not compute estimate.', details: err.details || [] },
    { status: err.status || 500 },
  );
}

/** POST /api/estimate — body is the workload JSON, response is the full cost breakdown. */
export async function POST(request) {
  try {
    const body = await request.json();
    return NextResponse.json(estimate(body), { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleError(err);
  }
}

/** Optional convenience: GET /api/estimate?template=college-erp&users=120 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const params = Object.fromEntries(searchParams.entries());
    const { workload, errors } = parseWorkload(params);
    if (errors.length) return NextResponse.json({ error: errors.join(' '), details: errors }, { status: 400 });
    return NextResponse.json(estimate(workload), { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleError(err);
  }
}

/** GET /api/estimate/rules is served by /how-we-decide; exposed here for API consumers too. */
export async function OPTIONS() {
  return NextResponse.json(
    { endpoint: 'POST /api/estimate', recommendationRules: recommendationRules().map((r) => r.id) },
    { status: 200 },
  );
}
