/**
 * Neon Postgres persistence for saved scenarios.
 * Uses @neondatabase/serverless over HTTP so the Next.js API routes stay stateless.
 * No secrets in this file — DATABASE_URL comes from Vercel environment variables.
 */

import { neon } from '@neondatabase/serverless';
import { randomBytes } from 'node:crypto';

let sqlClient = null;

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    const err = new Error(
      'DATABASE_URL is not configured. Add your Neon Postgres connection string as a Vercel environment variable to save scenarios.',
    );
    err.status = 503;
    throw err;
  }
  if (!sqlClient) sqlClient = neon(url);
  return sqlClient;
}

export async function ensureSchema() {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS scenarios (
      id VARCHAR(24) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      workload JSONB NOT NULL,
      estimate JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export function newScenarioId() {
  return randomBytes(6).toString('hex');
}

export async function insertScenario(name, workload, result) {
  await ensureSchema();
  const sql = getSql();
  const id = newScenarioId();
  const rows = await sql`
    INSERT INTO scenarios (id, name, workload, estimate)
    VALUES (${id}, ${name}, ${JSON.stringify(workload)}, ${JSON.stringify(result)})
    RETURNING id, name, workload, estimate, created_at
  `;
  return rows[0];
}

export async function listScenarios() {
  await ensureSchema();
  const sql = getSql();
  return sql`
    SELECT id, name, workload, estimate, created_at
    FROM scenarios
    ORDER BY created_at DESC
    LIMIT 100
  `;
}

export async function getScenario(id) {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, workload, estimate, created_at
    FROM scenarios
    WHERE id = ${String(id).slice(0, 24)}
    LIMIT 1
  `;
  return rows[0] || null;
}

export async function deleteScenario(id) {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    DELETE FROM scenarios WHERE id = ${String(id).slice(0, 24)} RETURNING id
  `;
  return rows.length > 0;
}
