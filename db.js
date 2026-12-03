'use strict';

/*
 * One data layer, two engines.
 *
 * - DATABASE_URL set  -> Postgres (Supabase in production, PGlite in local tests)
 * - DATABASE_URL unset -> local SQLite file (developer convenience)
 *
 * The app writes SQLite-style SQL with `?` placeholders; this module rewrites
 * them to `$1..$n` for Postgres. Every query call returns a Promise, so the
 * server code is async throughout.
 */

const path = require('path');
const fs = require('fs');
const { DEFAULT_SETTINGS } = require('./content');

const usePg = Boolean(process.env.DATABASE_URL);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');

let sqliteDb = null;
let pool = null;
let cache = { ...DEFAULT_SETTINGS };
let cacheLoaded = false;

/* ------------------------------- Postgres ---------------------------------- */

function getPool() {
  if (!pool) {
    const { Pool, types } = require('pg');
    // COUNT(*) and SUM() come back as strings by default; the app does maths on them.
    types.setTypeParser(20, (v) => parseInt(v, 10)); // int8
    types.setTypeParser(1700, (v) => parseFloat(v)); // numeric
    const isSupabase = /supabase\.co|supabase\.com/.test(process.env.DATABASE_URL);
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 4),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      ssl: isSupabase || process.env.PG_SSL === '1' ? { rejectUnauthorized: false } : undefined
    });
    pool.on('error', (err) => console.error('PG pool error', err.message));
  }
  return pool;
}

function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function normalize(sql) {
  return String(sql)
    .replace(/datetime\('now'\)/gi, 'now()')
    .trim()
    .replace(/;$/, '');
}

async function pgGet(sql, params) {
  const res = await getPool().query(toPg(normalize(sql)), params);
  return res.rows[0] || null;
}

async function pgAll(sql, params) {
  const res = await getPool().query(toPg(normalize(sql)), params);
  return res.rows;
}

async function pgRun(sql, params) {
  const text = normalize(sql);
  const isInsert = /^insert\s/i.test(text);
  const table = (text.match(/^insert\s+into\s+"?([a-z_]+)"?/i) || [])[1] || '';
  const NO_ID_TABLES = ['settings', 'message_recipients', 'lesson_progress'];
  const wantsId = isInsert && !/returning\s/i.test(text) && !NO_ID_TABLES.includes(table.toLowerCase());
  if (wantsId) {
    try {
      const res = await getPool().query(toPg(text) + ' RETURNING id', params);
      return { changes: res.rowCount, lastInsertRowid: res.rows[0] ? res.rows[0].id : undefined };
    } catch (err) {
      // Tables keyed by a composite primary key have no id column to return.
      if (err && err.code === '42703') {
        const res = await getPool().query(toPg(text), params);
        return { changes: res.rowCount, lastInsertRowid: undefined };
      }
      throw err;
    }
  }
  const res = await getPool().query(toPg(text), params);
  return { changes: res.rowCount, lastInsertRowid: res.rows[0] ? res.rows[0].id : undefined };
}

/* -------------------------------- SQLite ----------------------------------- */

function getSqlite() {
  if (!sqliteDb) {
    const { DatabaseSync } = require('node:sqlite');
    fs.mkdirSync(DATA_DIR, { recursive: true });
    sqliteDb = new DatabaseSync(path.join(DATA_DIR, 'tecno.db'));
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    sqliteDb.exec(require('./sqlite-schema'));
  }
  return sqliteDb;
}

/* ------------------------------ public API --------------------------------- */

const db = {
  prepare(sql) {
    return {
      async get(...params) {
        if (usePg) return pgGet(sql, params);
        return getSqlite().prepare(sql).get(...params) || null;
      },
      async all(...params) {
        if (usePg) return pgAll(sql, params);
        return getSqlite().prepare(sql).all(...params);
      },
      async run(...params) {
        if (usePg) return pgRun(sql, params);
        const info = getSqlite().prepare(sql).run(...params);
        return { changes: info.changes, lastInsertRowid: info.lastInsertRowid };
      }
    };
  },
  async exec(sql) {
    if (usePg) {
      await getPool().query(sql);
      return;
    }
    getSqlite().exec(sql);
  }
};

/* Settings are read all over the render layer, so they live in memory and are
   refreshed once per cold start; writes update the cache immediately. */
function getSettings() {
  return cache;
}

async function loadSettings() {
  const rows = usePg
    ? await pgAll('SELECT key, value FROM settings', [])
    : getSqlite().prepare('SELECT key, value FROM settings').all();
  const next = { ...DEFAULT_SETTINGS };
  for (const r of rows) next[r.key] = r.value;
  cache = next;
  cacheLoaded = true;
  return cache;
}

function setSetting(key, value) {
  const v = String(value ?? '');
  cache[key] = v;
  const p = usePg
    ? pgRun('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, v])
    : Promise.resolve(
        getSqlite()
          .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
          .run(key, v)
      );
  return p.catch((err) => console.error('setSetting failed', key, err.message));
}

function log(actorId, action, detail = '') {
  const sql = 'INSERT INTO logs (actor_id, action, detail) VALUES (?, ?, ?)';
  const p = usePg
    ? pgRun(sql, [actorId, action, detail])
    : Promise.resolve(getSqlite().prepare(sql).run(actorId, action, detail));
  return p.catch((err) => console.error('log failed', err.message));
}

async function init() {
  if (usePg) {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await getPool().query(schema);
  } else {
    getSqlite();
  }
  await loadSettings();
}

module.exports = { db, DATA_DIR, getSettings, loadSettings, setSetting, DEFAULT_SETTINGS, log, init, usePg, isCacheLoaded: () => cacheLoaded };
