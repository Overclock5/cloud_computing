import { NextResponse } from 'next/server';
import { SYSTEM } from '../../../config/system.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const commit = (
    process.env.VERCEL_GIT_COMMIT_SHA
    || process.env.COMMIT_SHA
    || 'local'
  ).slice(0, 7);

  return NextResponse.json(
    {
      roll_no: process.env.ROLL_NO || 'SET_ROLL_NO',
      problem: SYSTEM.problemNumber,
      commit,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
