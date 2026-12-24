import { NextResponse } from 'next/server';
import { deleteScenario, getScenario } from '../../../../lib/db.js';

export const dynamic = 'force-dynamic';

function handleError(err) {
  return NextResponse.json({ error: err.message || 'Database error.' }, { status: err.status || 500 });
}

/** GET /api/scenarios/{id} */
export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const row = await getScenario(id);
    if (!row) return NextResponse.json({ error: `Scenario "${id}" not found.` }, { status: 404 });
    return NextResponse.json({ scenario: row }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleError(err);
  }
}

/** DELETE /api/scenarios/{id} */
export async function DELETE(_request, context) {
  try {
    const { id } = await context.params;
    const removed = await deleteScenario(id);
    if (!removed) return NextResponse.json({ error: `Scenario "${id}" not found.` }, { status: 404 });
    return NextResponse.json({ deleted: id });
  } catch (err) {
    return handleError(err);
  }
}
