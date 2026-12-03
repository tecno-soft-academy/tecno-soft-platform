'use strict';

/*
 * Postgres data layer (Supabase in production, pglite in local tests).
 *
 * The SQLite build (db.js) stays as the local development default. This module
 * exposes the same ideas with an async API: q / one / many / run.
 * Placeholders are written as `?` and converted to $1..$n here, so the SQL in
 * the app keeps one style.
 */

const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const isSupabase = /supabase\.co|supabase\.com/.test(connectionString);

const pool = new Pool({
  connectionString,
  max: Number(process.env.PG_POOL_MAX || 8),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  ssl: isSupabase || process.env.PG_SSL === '1' ? { rejectUnauthorized: false } : undefined
});

function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function q(sql, params = []) {
  const res = await pool.query(toPg(sql), params);
  return res;
}

async function many(sql, params = []) {
  const res = await q(sql, params);
  return res.rows;
}

async function one(sql, params = []) {
  const res = await q(sql, params);
  return res.rows[0] || null;
}

async function run(sql, params = []) {
  const res = await q(sql, params);
  return { changes: res.rowCount, id: res.rows[0] && res.rows[0].id };
}

const SCHEMA = require('fs').readFileSync(require('path').join(__dirname, 'schema.sql'), 'utf8');

async function initSchema() {
  await pool.query(SCHEMA);
}

async function getSettings() {
  const rows = await many('SELECT key, value FROM settings');
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

async function setSetting(key, value) {
  await run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, String(value ?? '')]
  );
}

async function log(actorId, action, detail = '') {
  await run('INSERT INTO logs (actor_id, action, detail) VALUES (?, ?, ?)', [actorId, action, detail]);
}

async function close() {
  await pool.end();
}

module.exports = { pool, q, one, many, run, initSchema, getSettings, setSetting, log, close, toPg };
