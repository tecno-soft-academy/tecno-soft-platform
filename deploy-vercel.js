'use strict';
/* Deploy the Tecno Soft platform to Vercel through the REST API. */
const fs = require('fs');
const path = require('path');

const TOK = fs.readFileSync('/tmp/vtok', 'utf8').trim();
const TEAM = 'team_F3jnOu8UzZDsycEJ6PY1CzGI';
const NAME = 'tecno-soft-academy';
const ROOT = '/downloads/tecno-soft-platform';
const DBURL = fs.readFileSync('/tmp/dburl', 'utf8').trim();
const API = 'https://api.vercel.com';

const H = { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json' };

async function api(pathname, method = 'GET', body) {
  const res = await fetch(`${API}${pathname}${pathname.includes('?') ? '&' : '?'}teamId=${TEAM}`, {
    method,
    headers: H,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

const SKIP = new Set(['node_modules', '.git', 'data', '.vercel', '.vercelignore']);
const TEXT_EXT = new Set(['.js', '.json', '.css', '.html', '.md', '.sql', '.txt', '.yml', '.yaml', '.sh']);

function collect(dir, base = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collect(abs, rel));
    else {
      const buf = fs.readFileSync(abs);
      const ext = path.extname(entry.name).toLowerCase();
      const isText = TEXT_EXT.has(ext) || entry.name === 'Dockerfile';
      out.push({ file: rel, data: isText ? buf.toString('utf8') : buf.toString('base64'), encoding: isText ? 'utf-8' : 'base64' });
    }
  }
  return out;
}

(async () => {
  const files = collect(ROOT);
  console.log('files:', files.length, 'bytes:', files.reduce((a, f) => a + f.data.length, 0));

  let proj = await api('/v9/projects', 'POST', { name: NAME, framework: null });
  if (proj.status === 409 || (proj.json && proj.json.error && /already exists/i.test(proj.json.error.message || ''))) {
    console.log('project exists');
  } else if (proj.status >= 300) {
    console.log('project create failed', proj.status, proj.text.slice(0, 300));
    process.exit(1);
  } else {
    console.log('project created', proj.json.id, proj.json.name);
  }

  const envs = [
    ['DATABASE_URL', DBURL],
    ['NODE_ENV', 'production'],
    ['ADMIN_EMAIL', 'amr062739@gmail.com'],
    ['ADMIN_PASSWORD', 'Tecno-Soft-Admin-2026!']
  ];
  for (const [key, value] of envs) {
    const r = await api(`/v10/projects/${NAME}/env`, 'POST', { key, value, type: 'encrypted', target: ['production', 'preview', 'development'] });
    console.log('env', key, r.status, r.status >= 300 ? r.text.slice(0, 160) : 'ok');
  }

  const dep = await api('/v13/deployments', 'POST', {
    name: NAME,
    target: 'production',
    files,
    projectSettings: { framework: null, nodeVersion: '22.x' }
  });
  if (dep.status >= 300) {
    console.log('deploy failed', dep.status, dep.text.slice(0, 600));
    process.exit(1);
  }
  const id = dep.json.id;
  console.log('deployment', id, dep.json.url);

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 6000));
    const st = await api(`/v13/deployments/${id}`);
    const ready = st.json && (st.json.readyState || st.json.status);
    console.log('state', ready);
    if (ready === 'READY') {
      console.log('URL https://' + st.json.url);
      console.log('ALIASES', JSON.stringify(st.json.alias || []));
      process.exit(0);
    }
    if (ready === 'ERROR' || ready === 'CANCELED') {
      console.log('build log:', JSON.stringify(st.json).slice(0, 800));
      process.exit(1);
    }
  }
  console.log('timed out waiting');
  process.exit(1);
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
