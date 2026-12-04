'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const { Readable } = require('stream');

const { db, getSettings, setSetting, log, DEFAULT_SETTINGS, init: initDb, loadSettings } = require('./db');
const video = require('./video');
const auth = require('./auth');
const { seed } = require('./seed');
const { esc } = require('./ui');
const pub = require('./pages-public');
const assistant = require('./assistant');
const adm = require('./pages-admin');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const secureCookies = process.env.NODE_ENV === 'production' || process.env.SECURE_COOKIES === '1';


/* ---------------------------------- helpers --------------------------------- */

function send(res, status, body, headers = {}) {
  const buf = Buffer.from(body);
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': buf.length,
    ...headers
  });
  res.end(buf);
}

function redirect(res, location, extraHeaders = {}) {
  res.writeHead(302, { Location: location, ...extraHeaders });
  res.end();
}

function redirectMsg(res, pathname, key, message) {
  redirect(res, `${pathname}${pathname.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(message)}`);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 1024 * 1024) {
        reject(new Error('too-large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const out = {};
      for (const [k, v] of new URLSearchParams(raw)) out[k] = v;
      resolve(out);
    });
    req.on('error', reject);
  });
}

function readRaw(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error('too-large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/* Minimal multipart/form-data reader so the admin can attach PDF/HTML files to
   a message. Uploads are capped and stored in the database, because the hosting
   filesystem is wiped on every restart. */
async function readMultipart(req, maxBytes = 12 * 1024 * 1024) {
  const ct = String(req.headers['content-type'] || '');
  const bm = ct.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!bm) throw new Error('bad-multipart');
  const boundary = Buffer.from('--' + (bm[1] || bm[2]).trim());
  const raw = await readRaw(req, maxBytes);
  const fields = {};
  const files = [];
  let idx = raw.indexOf(boundary);
  while (idx !== -1) {
    let start = idx + boundary.length;
    if (raw.slice(start, start + 2).toString() === '--') break;
    if (raw.slice(start, start + 2).toString() === '\r\n') start += 2;
    const next = raw.indexOf(boundary, start);
    if (next === -1) break;
    const part = raw.slice(start, next - 2);
    const sep = part.indexOf('\r\n\r\n');
    if (sep !== -1) {
      const head = part.slice(0, sep).toString('utf8');
      const content = part.slice(sep + 4);
      const nameM = head.match(/name="([^"]*)"/i);
      const fileM = head.match(/filename="([^"]*)"/i);
      const typeM = head.match(/content-type:\s*([^\r\n]+)/i);
      const name = nameM ? nameM[1] : '';
      if (fileM && fileM[1] && content.length) {
        files.push({
          field: name,
          filename: fileM[1],
          mime: typeM ? typeM[1].trim() : 'application/octet-stream',
          data: content
        });
      } else if (name) {
        fields[name] = content.toString('utf8');
      }
    }
    idx = next;
  }
  return { fields, files };
}

function str(v, max = 500) {
  return String(v ?? '').trim().slice(0, max);
}

function int(v, fallback = 0) {
  const n = parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? n : fallback;
}

function isEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || ''));
}

function safeUrl(v) {
  const s = str(v, 2000);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) return '';
  return s;
}

function slugify(value) {
  const base = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `course-${Date.now().toString(36)}`;
}

async function uniqueSlug(base) {
  let slug = base;
  let i = 2;
  while (await db.prepare('SELECT 1 FROM courses WHERE slug = ?').get(slug)) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

function csrfToken(req, res) {
  const cookies = auth.parseCookies(req);
  let token = cookies.ts_csrf;
  if (!token || token.length < 20) {
    token = crypto.randomBytes(24).toString('hex');
    res.setHeader('Set-Cookie', `ts_csrf=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${secureCookies ? '; Secure' : ''}`);
  }
  return token;
}

function checkCsrf(req, body, session) {
  const cookies = auth.parseCookies(req);
  const expected = session ? session.csrf : cookies.ts_csrf;
  const got = body && body._csrf;
  if (!expected || !got) return false;
  try {
    return expected.length === got.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(got));
  } catch {
    return false;
  }
}

const loginAttempts = new Map();
function loginAllowed(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.until) return true;
  return rec.count < 12;
}
function noteLoginFail(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.until) loginAttempts.set(ip, { count: 1, until: now + 15 * 60 * 1000 });
  else rec.count += 1;
}
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}

/* ----------------------------------- data ----------------------------------- */

const courseStats = async () =>
  await db.prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS student_count
       FROM courses c`
    )
    .all();

async function getCourse(id) {
  return await db.prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
       FROM courses c WHERE c.id = ?`
    )
    .get(id);
}

async function getLessons(courseId) {
  return await db.prepare('SELECT * FROM lessons WHERE course_id = ? ORDER BY sort_order, id').all(courseId);
}

async function getEnrollment(userId, courseId) {
  return await db.prepare('SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?').get(userId, courseId);
}

async function pendingCount() {
  return (await db.prepare("SELECT COUNT(*) AS c FROM payments WHERE status = 'pending'").get()).c;
}

async function unreadCount(userId) {
  return (await db.prepare('SELECT COUNT(*) AS c FROM message_recipients WHERE user_id = ? AND read_at IS NULL').get(userId)).c;
}

async function withSession(req) {
  const session = await auth.getSession(req);
  if (!session) return null;
  const user = { ...session.user, csrf: session.csrf };
  if (user.role === 'admin') user.pendingCount = await pendingCount();
  else user.unreadCount = await unreadCount(user.id);
  return user;
}

async function requireLogin(req, res) {
  const user = await withSession(req);
  if (!user) {
    redirectMsg(res, '/login', 'err', 'سجّل الدخول الأول عشان تكمل.');
    return null;
  }
  return user;
}

async function requireAdmin(req, res) {
  const user = await withSession(req);
  if (!user) {
    redirectMsg(res, '/login', 'err', 'سجّل الدخول الأول.');
    return null;
  }
  if (user.role !== 'admin') {
    redirectMsg(res, '/dashboard', 'err', 'الصفحة دي للإدارة فقط.');
    return null;
  }
  return user;
}


/* -------------------------------- streaming -------------------------------- */

async function streamVideo(req, res, lesson) {
  let target;
  try {
    target = new URL(lesson.video_url);
  } catch {
    return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
  }
  if (!/^https?:$/.test(target.protocol)) {
    return send(res, 400, 'Bad video URL', { 'Content-Type': 'text/plain' });
  }
  const headers = {};
  if (req.headers.range) headers.Range = req.headers.range;
  let upstream;
  try {
    upstream = await fetch(target, { headers, redirect: 'follow' });
  } catch {
    return send(res, 502, 'Video source unavailable', { 'Content-Type': 'text/plain' });
  }
  if (!upstream.ok && upstream.status !== 206) {
    return send(res, 502, 'Video source unavailable', { 'Content-Type': 'text/plain' });
  }
  const out = {
    'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store, private',
    'Content-Disposition': 'inline'
  };
  const len = upstream.headers.get('content-length');
  const range = upstream.headers.get('content-range');
  if (len) out['Content-Length'] = len;
  if (range) out['Content-Range'] = range;
  res.writeHead(upstream.status === 206 ? 206 : 200, out);
  if (!upstream.body) return res.end();
  Readable.fromWeb(upstream.body).on('error', () => res.destroy()).pipe(res);
}

/* ---------------------------------- routing --------------------------------- */


/* الإعدادات محفوظة في الذاكرة لكل نسخة من السيرفر؛ بنعيد تحميلها كل فترة قصيرة
   عشان أي تغيير من لوحة التحكم (زي رقم الواتساب) يظهر على كل النسخ من غير نشر. */
let settingsRefreshedAt = 0;
async function refreshSettings() {
  if (Date.now() - settingsRefreshedAt < 15000) return;
  settingsRefreshedAt = Date.now();
  try { await loadSettings(); } catch (e) { }
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const method = req.method || 'GET';

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; frame-src https://www.youtube.com https://player.vimeo.com https://drive.google.com; media-src 'self' https: blob:; connect-src 'self'; base-uri 'self'; form-action 'self'"
  );

  try {
    if (pathname.startsWith('/public/')) return serveStatic(pathname, res);
    if (pathname === '/healthz') return send(res, 200, 'ok', { 'Content-Type': 'text/plain' });
    if (pathname === '/favicon.ico') return send(res, 204, '');

    if (pathname === '/manifest.webmanifest') {
      const manifest = {
        id: '/',
        name: 'تكنو سوفت أكاديمية — كورسات برمجة وذكاء اصطناعي',
        short_name: 'تكنو سوفت',
        description: 'كورسات برمجة وذكاء اصطناعي بالعربي: فيديوهات، متابعة، وشهادة إتمام.',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/?source=pwa',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui', 'browser'],
        orientation: 'portrait-primary',
        background_color: '#ffffff',
        theme_color: '#071b45',
        categories: ['education'],
        icons: [
          { src: '/public/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/public/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/public/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'الكورسات', short_name: 'الكورسات', url: '/courses' },
          { name: 'حسابي', short_name: 'حسابي', url: '/account' }
        ]
      };
      return send(res, 200, JSON.stringify(manifest), {
        'Content-Type': 'application/manifest+json; charset=utf-8',
        'Cache-Control': 'public, max-age=600'
      });
    }

    if (pathname === '/sw.js') {
      const sw = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'));
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Content-Length': sw.length,
        'Cache-Control': 'no-cache',
        'Service-Worker-Allowed': '/'
      });
      return res.end(sw);
    }

    await refreshSettings();
    if (pathname === '/assistant' && method === 'POST') return handleAssistant(req, res);

    if (method === 'POST') {
      const ct = String(req.headers['content-type'] || '');
      let body;
      let files = [];
      if (ct.startsWith('multipart/form-data')) {
        const parsed = await readMultipart(req);
        body = parsed.fields;
        files = parsed.files;
      } else {
        body = await readBody(req);
      }
      const session = await auth.getSession(req);
      if (!checkCsrf(req, body, session)) {
        return send(res, 403, page403(), { 'Content-Type': 'text/html; charset=utf-8' });
      }
      return await handlePost(req, res, pathname, url, body, files);
    }

    return await handleGet(req, res, pathname, url);
  } catch (err) {
    console.error('ERROR', err);
    if (!res.headersSent) send(res, 500, page500());
  }
}

/* -------------------------------- assistant -------------------------------- */

const assistantHits = new Map();
function assistantAllowed(ip) {
  const now = Date.now();
  const rec = assistantHits.get(ip);
  if (!rec || now > rec.until) {
    assistantHits.set(ip, { count: 1, until: now + 10 * 60 * 1000 });
    if (assistantHits.size > 5000) assistantHits.clear();
    return true;
  }
  if (rec.count >= 30) return false;
  rec.count += 1;
  return true;
}

async function handleAssistant(req, res) {
  const json = (status, obj) => {
    const buf = Buffer.from(JSON.stringify(obj));
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
    res.end(buf);
  };
  const settings = getSettings();
  if (String(settings.assistant_enabled) === '0') return json(200, { answer: 'المساعد متوقف حاليًا.', source: 'off' });
  if (!assistantAllowed(clientIp(req))) {
    return json(429, { answer: 'بعثت أسئلة كتير في وقت قصير. استنى شوية وجرب تاني.', source: 'rate' });
  }
  let payload;
  try {
    const raw = await readRaw(req, 8 * 1024);
    payload = JSON.parse(raw || '{}');
  } catch {
    return json(400, { answer: 'مش فاهم الطلب.', source: 'bad' });
  }
  const question = str(payload.q, 500);
  if (!question) return json(400, { answer: 'اكتب سؤالك الأول.', source: 'empty' });
  const history = Array.isArray(payload.history) ? payload.history.slice(-4) : [];
  const courses = await db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
       FROM courses c WHERE c.published = 1 ORDER BY c.sort_order, c.id`
    )
    .all();
  try {
    const out = await assistant.answer(question, settings, courses, history);
    log(null, 'assistant_ask', question.slice(0, 120));
    return json(200, out);
  } catch (err) {
    console.error('assistant error', err);
    return json(500, { answer: 'حصل خطأ بسيط، جرب تاني بعد لحظات.', source: 'error' });
  }
}

function serveStatic(pathname, res) {
  const rel = pathname.replace('/public/', '');
  if (!/^[\w.-]+$/.test(rel)) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
  const file = path.join(PUBLIC_DIR, rel);
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const type = rel.endsWith('.css')
      ? 'text/css; charset=utf-8'
      : rel.endsWith('.js')
        ? 'application/javascript; charset=utf-8'
        : rel.endsWith('.svg')
          ? 'image/svg+xml'
          : rel.endsWith('.png')
            ? 'image/png'
            : rel.endsWith('.jpg') || rel.endsWith('.jpeg')
              ? 'image/jpeg'
              : rel.endsWith('.ico')
                ? 'image/x-icon'
                : rel.endsWith('.json') || rel.endsWith('.webmanifest')
                  ? 'application/json; charset=utf-8'
                  : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=300' });
    res.end(data);
  });
}

function page403() {
  const s = getSettings();
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>انتهت صلاحية الصفحة</title><link rel="stylesheet" href="/public/styles.css"></head><body><div class="container narrow" style="padding:80px 20px;text-align:center"><h1>انتهت صلاحية الصفحة</h1><p class="muted">حدّث الصفحة وحاول تاني.</p><a class="btn btn-primary" href="/">الرئيسية</a></div></body></html>`;
}

function page500() {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>خطأ</title><link rel="stylesheet" href="/public/styles.css"></head><body><div class="container narrow" style="padding:80px 20px;text-align:center"><h1>حصل خطأ غير متوقع</h1><p class="muted">جرّب تحديث الصفحة، ولو المشكلة مستمرة كلّمنا.</p><a class="btn btn-primary" href="/">الرئيسية</a></div></body></html>`;
}

/* ------------------------------------ GET ----------------------------------- */

async function handleGet(req, res, pathname, url) {
  const settings = getSettings();
  const user = await withSession(req);
  const q = url.searchParams.get('q') || '';
  let m;

  m = pathname.match(/^\/slides\/(\d+)\/image$/);
  if (m) {
    const row = await db.prepare('SELECT image_mime, image_data FROM slides WHERE id = ?').get(int(m[1]));
    if (!row || !row.image_data) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const buf = Buffer.from(row.image_data, 'base64');
    res.writeHead(200, {
      'Content-Type': row.image_mime || 'image/jpeg',
      'Content-Length': buf.length,
      'Cache-Control': 'public, max-age=1800, s-maxage=1800'
    });
    return res.end(buf);
  }

  if (pathname === '/') {
    const courses = await db.prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
         FROM courses c WHERE c.published = 1 ORDER BY c.sort_order, c.id LIMIT 3`
      )
      .all();
    const stats = {
      students: (await db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get()).c,
      courses: (await db.prepare('SELECT COUNT(*) AS c FROM courses WHERE published = 1').get()).c,
      lessons: (await db.prepare('SELECT COUNT(*) AS c FROM lessons').get()).c
    };
    const slides = await db.prepare(
        "SELECT id, title, subtitle, link_url FROM slides WHERE published = 1 AND gallery = 'home' ORDER BY sort_order, id LIMIT 12"
      ).all();
    return send(res, 200, pub.homePage({ settings, courses, stats, user, req, slides }));
  }

  if (pathname === '/kids') {
    const slides = await db.prepare(
      "SELECT id, title, subtitle, link_url FROM slides WHERE published = 1 AND gallery = 'kids' ORDER BY sort_order, id LIMIT 20"
    ).all();
    const videos = await db.prepare(
      'SELECT id, title, url FROM kids_videos WHERE published = 1 ORDER BY sort_order, id LIMIT 12'
    ).all();
    return send(res, 200, pub.kidsPage({ settings, user, req, slides, videos }));
  }

  if (pathname === '/kids/register') {
    const token = user ? user.csrf : csrfToken(req, res);
    return send(res, 200, pub.kidsRegisterPage({ settings, user, req: { ...req, csrf: token } }));
  }

  if (pathname === '/courses') {
    const like = `%${q}%`;
    const courses = await db.prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
         FROM courses c WHERE c.published = 1 AND (? = '' OR c.title LIKE ? OR c.summary LIKE ?)
         ORDER BY c.sort_order, c.id`
      )
      .all(q, like, like);
    return send(res, 200, pub.coursesPage({ settings, courses, user, req, q }));
  }

  if ((m = pathname.match(/^\/courses\/(\d+)$/))) {
    const course = await getCourse(Number(m[1]));
    if (!course || (!course.published && (!user || user.role !== 'admin'))) {
      return send(res, 404, pub.notFoundPage({ settings, user }));
    }
    const lessons = await getLessons(course.id);
    const enrollment = user ? await getEnrollment(user.id, course.id) : null;
    const payment = user
      ? await db.prepare('SELECT * FROM payments WHERE user_id = ? AND course_id = ? ORDER BY id DESC LIMIT 1')
          .get(user.id, course.id)
      : null;
    return send(res, 200, pub.coursePage({ settings, course, lessons, user, enrollment, payment, req }));
  }

  if ((m = pathname.match(/^\/preview\/(\d+)$/))) {
    const lesson = await db.prepare('SELECT * FROM lessons WHERE id = ?').get(Number(m[1]));
    if (!lesson || !lesson.is_free) return send(res, 404, pub.notFoundPage({ settings, user }));
    const course = await getCourse(lesson.course_id);
    return send(res, 200, pub.previewPage({ settings, lesson, course, user }));
  }

  if (pathname === '/login' || pathname === '/register') {
    if (user) return redirect(res, user.role === 'admin' ? '/admin' : '/dashboard');
    const token = csrfToken(req, res);
    const mode = pathname === '/login' ? 'login' : 'register';
    return send(res, 200, pub.authPage({ settings, mode, user: null, req: { ...req, csrf: token }, courseId: url.searchParams.get('course') }));
  }

  if (pathname === '/dashboard') {
    const u = await requireLogin(req, res);
    if (!u) return;
    const courses = await db.prepare(
        `SELECT c.*, e.status,
          (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS total,
          (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l2 ON l2.id = p.lesson_id WHERE l2.course_id = c.id AND p.user_id = ?) AS done
         FROM enrollments e JOIN courses c ON c.id = e.course_id
         WHERE e.user_id = ? AND e.status = 'active' ORDER BY e.updated_at DESC`
      )
      .all(u.id, u.id);
    const stats = {
      courses: courses.length,
      lessons: (await db.prepare('SELECT COUNT(*) AS c FROM lesson_progress WHERE user_id = ?').get(u.id)).c,
      certificates: courses.filter((c) => c.total > 0 && c.done >= c.total).length
    };
    const payments = await db.prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 10')
      .all(u.id);
    return send(res, 200, pub.dashboardPage({ settings, user: u, req, courses, stats, payments }));
  }

  if ((m = pathname.match(/^\/learn\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const course = await getCourse(Number(m[1]));
    if (!course) return send(res, 404, pub.notFoundPage({ settings, user: u }));
    const enr = await getEnrollment(u.id, course.id);
    if (!enr || enr.status !== 'active') {
      return redirectMsg(res, `/courses/${course.id}`, 'err', 'الكورس ده لسه مقفول. اشترك الأول.');
    }
    const lessons = await getLessons(course.id);
    if (!lessons.length) return redirectMsg(res, `/courses/${course.id}`, 'err', 'مفيش دروس في الكورس لسه.');
    return redirect(res, `/learn/${course.id}/${lessons[0].id}`);
  }

  if ((m = pathname.match(/^\/learn\/(\d+)\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const course = await getCourse(Number(m[1]));
    const lesson = await db.prepare('SELECT * FROM lessons WHERE id = ? AND course_id = ?').get(Number(m[2]), Number(m[1]));
    if (!course || !lesson) return send(res, 404, pub.notFoundPage({ settings, user: u }));
    const enr = await getEnrollment(u.id, course.id);
    if (!enr || enr.status !== 'active') {
      return redirectMsg(res, `/courses/${course.id}`, 'err', 'الكورس ده لسه مقفول. اشترك الأول.');
    }
    const lessons = await getLessons(course.id);
    const completedIds = new Set(
      (await db.prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ?').all(u.id)).map((r) => r.lesson_id)
    );
    return send(
      res,
      200,
      pub.learnPage({ settings, user: u, course, lessons, current: lesson, completedIds, enrollment: enr, req })
    );
  }

  if ((m = pathname.match(/^\/stream\/(\d+)$/))) {
    const session = await auth.getSession(req);
    if (!session) return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
    const lesson = await db.prepare('SELECT * FROM lessons WHERE id = ?').get(Number(m[1]));
    if (!lesson) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    if (!video.verify(session.user.id, lesson.id, url.searchParams.get('e'), url.searchParams.get('t'))) {
      return send(res, 403, 'Link expired', { 'Content-Type': 'text/plain' });
    }
    const enr = await getEnrollment(session.user.id, lesson.course_id);
    if (!enr || enr.status !== 'active') {
      return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
    }
    return streamVideo(req, res, lesson);
  }

  if ((m = pathname.match(/^\/pay\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const course = await getCourse(Number(m[1]));
    if (!course) return send(res, 404, pub.notFoundPage({ settings, user: u }));
    if (Number(course.price) <= 0) {
      return redirectMsg(res, `/courses/${course.id}`, 'ok', 'الكورس ده مجاني — اضغط «سجّل مجاناً» وهيفتح على حسابك على طول.');
    }
    const enr = await getEnrollment(u.id, course.id);
    if (enr && enr.status === 'active') return redirectMsg(res, `/learn/${course.id}`, 'ok', 'الكورس مفتوح على حسابك بالفعل.');
    const payments = await db.prepare('SELECT * FROM payments WHERE user_id = ? AND course_id = ? ORDER BY id DESC')
      .all(u.id, course.id);
    return send(res, 200, pub.payPage({ settings, user: u, course, enrollment: enr, payments, req, selected: url.searchParams.get('method') }));
  }

  if (pathname === '/account') {
    const u = await requireLogin(req, res);
    if (!u) return;
    const profile = await db.prepare('SELECT * FROM users WHERE id = ?').get(u.id);
    const stats = {
      courses: (await db.prepare("SELECT COUNT(*) AS c FROM enrollments WHERE user_id = ? AND status = 'active'").get(u.id)).c,
      lessons: (await db.prepare('SELECT COUNT(*) AS c FROM lesson_progress WHERE user_id = ?').get(u.id)).c
    };
    const payments = await db.prepare(
        `SELECT p.*, c.title AS course_title FROM payments p JOIN courses c ON c.id = p.course_id
         WHERE p.user_id = ? ORDER BY p.id DESC LIMIT 20`
      )
      .all(u.id);
    return send(res, 200, pub.accountPage({ settings, user: u, req, profile, stats, payments }));
  }

  if (pathname === '/inbox') {
    const u = await requireLogin(req, res);
    if (!u) return;
    const rows = await db.prepare(
        `SELECT m.id, m.subject, m.body, m.created_at, mr.read_at, c.title AS course_title,
           (SELECT COUNT(*) FROM message_files f WHERE f.message_id = m.id) AS file_count
         FROM message_recipients mr JOIN messages m ON m.id = mr.message_id
         LEFT JOIN courses c ON c.id = m.course_id
         WHERE mr.user_id = ? ORDER BY m.id DESC LIMIT 100`
      )
      .all(u.id);
    const unread = rows.filter((r) => !r.read_at).length;
    return send(res, 200, pub.inboxPage({ settings, user: u, req, rows, unread }));
  }

  if ((m = pathname.match(/^\/inbox\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const msg = await db.prepare(
        `SELECT m.*, c.title AS course_title, mr.read_at FROM messages m
         JOIN message_recipients mr ON mr.message_id = m.id AND mr.user_id = ?
         LEFT JOIN courses c ON c.id = m.course_id
         WHERE m.id = ?`
      )
      .get(u.id, Number(m[1]));
    if (!msg) return send(res, 404, pub.notFoundPage({ settings, user: u }));
    if (!msg.read_at) {
      await db.prepare(
        "UPDATE message_recipients SET read_at = datetime('now') WHERE message_id = ? AND user_id = ? AND read_at IS NULL"
      ).run(msg.id, u.id);
      u.unreadCount = Math.max(0, (u.unreadCount || 0) - 1);
    }
    const files = await db.prepare('SELECT id, filename, mime_type, byte_size FROM message_files WHERE message_id = ? ORDER BY id')
      .all(msg.id);
    return send(res, 200, pub.messagePage({ settings, user: u, req, message: msg, files }));
  }

  if ((m = pathname.match(/^\/inbox\/file\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const file = await db.prepare(
        `SELECT f.* FROM message_files f JOIN message_recipients mr ON mr.message_id = f.message_id
         WHERE f.id = ? AND mr.user_id = ?`
      )
      .get(Number(m[1]), u.id);
    if (!file) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const inline = /^application\/pdf$/i.test(file.mime_type);
    const safeName = String(file.filename || 'file').replace(/[\r\n"]/g, '');
    return send(res, 200, Buffer.from(file.data, 'base64'), {
      'Content-Type': inline ? 'application/pdf' : 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      'Cache-Control': 'private, no-store'
    });
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const u = await requireAdmin(req, res);
    if (!u) return;
    return await handleAdminGet(req, res, pathname, url, settings, u);
  }

  return send(res, 404, pub.notFoundPage({ settings, user }));
}

async function handleAdminGet(req, res, pathname, url, settings, user) {
  let m;
  if (pathname === '/admin') {
    const stats = {
      students: (await db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get()).c,
      activeEnrollments: (await db.prepare("SELECT COUNT(*) AS c FROM enrollments WHERE status = 'active'").get()).c,
      pendingPayments: (await db.prepare("SELECT COUNT(*) AS c FROM payments WHERE status = 'pending'").get()).c,
      revenue: (await db.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE status = 'approved'").get()).s
    };
    const pendingPayments = await db.prepare(
        `SELECT p.*, u.name AS student_name, u.email AS student_email, c.title AS course_title
         FROM payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
         WHERE p.status = 'pending' ORDER BY p.id ASC LIMIT 8`
      )
      .all();
    const recentStudents = await db.prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id AND e.status = 'active') AS enrollments
         FROM users u WHERE u.role = 'student' ORDER BY u.id DESC LIMIT 6`
      )
      .all();
    const topCourses = await db.prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons,
          (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS students
         FROM courses c ORDER BY students DESC, c.sort_order LIMIT 5`
      )
      .all();
    return send(res, 200, adm.adminDashboard({ user, settings, req, stats, pendingPayments, recentStudents, topCourses }));
  }

  if (pathname === '/admin/assistant') {
    return send(res, 200, adm.adminAssistant({ user, settings, req }));
  }

  if (pathname === '/admin/messages') {
    const students = await db.prepare("SELECT id, name, email FROM users WHERE role = 'student' ORDER BY name LIMIT 500")
      .all();
    const courses = await db.prepare('SELECT id, title FROM courses ORDER BY sort_order, id').all();
    const sent = await db.prepare(
        `SELECT m.*, c.title AS course_title, u.name AS student_name,
           (SELECT COUNT(*) FROM message_recipients r WHERE r.message_id = m.id) AS recipient_count,
           (SELECT COUNT(*) FROM message_recipients r WHERE r.message_id = m.id AND r.read_at IS NOT NULL) AS read_count,
           (SELECT COUNT(*) FROM message_files f WHERE f.message_id = m.id) AS file_count
         FROM messages m LEFT JOIN courses c ON c.id = m.course_id LEFT JOIN users u ON u.id = m.user_id
         ORDER BY m.id DESC LIMIT 50`
      )
      .all();
    return send(res, 200, adm.adminMessages({ user, settings, req, students, courses, sent }));
  }

  if (pathname === '/admin/payments') {
    const tab = ['pending', 'approved', 'rejected', 'all'].includes(url.searchParams.get('tab'))
      ? url.searchParams.get('tab')
      : 'pending';
    const where = tab === 'all' ? '' : 'WHERE p.status = ?';
    const rows = await db.prepare(
        `SELECT p.*, u.name AS student_name, u.email AS student_email, c.title AS course_title
         FROM payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
         ${where} ORDER BY p.id DESC LIMIT 300`
      )
      .all(...(tab === 'all' ? [] : [tab]));
    const counts = {
      pending: (await db.prepare("SELECT COUNT(*) AS c FROM payments WHERE status = 'pending'").get()).c,
      approved: (await db.prepare("SELECT COUNT(*) AS c FROM payments WHERE status = 'approved'").get()).c,
      rejected: (await db.prepare("SELECT COUNT(*) AS c FROM payments WHERE status = 'rejected'").get()).c,
      all: (await db.prepare('SELECT COUNT(*) AS c FROM payments').get()).c
    };
    return send(res, 200, adm.adminPayments({ user, settings, req, rows, tab, counts }));
  }

  if (pathname === '/admin/students') {
    const q = url.searchParams.get('q') || '';
    const like = `%${q}%`;
    const rows = await db.prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = u.id AND e.status = 'active') AS enrollments
         FROM users u WHERE u.role = 'student' AND (? = '' OR u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)
         ORDER BY u.id DESC LIMIT 300`
      )
      .all(q, like, like, like);
    return send(res, 200, adm.adminStudents({ user, settings, req, rows, q }));
  }

  if ((m = pathname.match(/^\/admin\/students\/(\d+)$/))) {
    const student = await db.prepare("SELECT * FROM users WHERE id = ? AND role = 'student'").get(Number(m[1]));
    if (!student) return send(res, 404, pub.notFoundPage({ settings, user }));
    const enrollments = await db.prepare(
        `SELECT e.*, c.title AS course_title FROM enrollments e JOIN courses c ON c.id = e.course_id
         WHERE e.user_id = ? ORDER BY e.updated_at DESC`
      )
      .all(student.id);
    const payments = await db.prepare(
        `SELECT p.*, c.title AS course_title FROM payments p JOIN courses c ON c.id = p.course_id
         WHERE p.user_id = ? ORDER BY p.id DESC`
      )
      .all(student.id);
    const courses = await db.prepare('SELECT id, title FROM courses ORDER BY sort_order, id').all();
    return send(res, 200, adm.adminStudent({ user, settings, req, student, enrollments, payments, courses }));
  }

  if (pathname === '/admin/courses') {
    const rows = await db.prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons,
          (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS students
         FROM courses c ORDER BY c.sort_order, c.id`
      )
      .all();
    return send(res, 200, adm.adminCourses({ user, settings, req, rows }));
  }

  if (pathname === '/admin/courses/new') {
    const blank = {
      id: null,
      title: '',
      slug: '',
      summary: '',
      description: '',
      price: 0,
      old_price: 0,
      cover_emoji: '🎓',
      cover_color: 'blue',
      level: 'مبتدئ',
      duration_hours: '',
      published: 1,
      sort_order: 99
    };
    return send(res, 200, adm.adminCourseEdit({ user, settings, req, course: blank, lessons: [], isNew: true }));
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)$/))) {
    const course = await getCourse(Number(m[1]));
    if (!course) return send(res, 404, pub.notFoundPage({ settings, user }));
    const lessons = await getLessons(course.id);
    return send(res, 200, adm.adminCourseEdit({ user, settings, req, course, lessons, isNew: false }));
  }

  if (pathname === '/admin/slider') {
    const slides = await db.prepare(
      "SELECT id, title, subtitle, link_url, published, sort_order FROM slides WHERE gallery = 'home' ORDER BY sort_order, id"
    ).all();
    return send(res, 200, adm.adminSlider({ user, settings, req, slides }));
  }

  if (pathname === '/admin/kids') {
    const slides = await db.prepare(
      "SELECT id, title, subtitle, link_url, published, sort_order FROM slides WHERE gallery = 'kids' ORDER BY sort_order, id"
    ).all();
    const videos = await db.prepare(
      'SELECT id, title, url, published, sort_order FROM kids_videos ORDER BY sort_order, id'
    ).all();
    const requests = await db.prepare(
      'SELECT id, child_name, child_age, parent_name, phone, email, notes, created_at FROM kids_requests ORDER BY created_at DESC, id DESC LIMIT 200'
    ).all();
    return send(res, 200, adm.adminKids({ user, settings, req, slides, videos, requests }));
  }

  if (pathname === '/admin/settings') {
    return send(res, 200, adm.adminSettings({ user, settings, req }));
  }

  return send(res, 404, pub.notFoundPage({ settings, user }));
}

/* ----------------------------------- POST ----------------------------------- */

async function handlePost(req, res, pathname, url, body, files = []) {
  let m;

  if (pathname === '/register') {
    const name = str(body.name, 120);
    const email = str(body.email, 200).toLowerCase();
    const phone = str(body.phone, 40);
    const password = String(body.password || '');
    const courseId = int(body.course);
    if (name.length < 3) return redirectMsg(res, '/register', 'err', 'اكتب اسمك بالكامل.');
    if (!isEmail(email)) return redirectMsg(res, '/register', 'err', 'الإيميل مش صحيح.');
    if (password.length < 6) return redirectMsg(res, '/register', 'err', 'كلمة المرور 6 أحرف على الأقل.');
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return redirectMsg(res, '/register', 'err', 'الإيميل ده مسجل بالفعل، جرّب تدخل.');
    }
    const info = await db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
      .run(name, email, phone, auth.hashPassword(password));
    const userId = Number(info.lastInsertRowid);
    const session = await auth.createSession(userId);
    res.setHeader('Set-Cookie', auth.sessionCookie(session.id, secureCookies));
    log(userId, 'register', email);
    if (courseId) {
      const picked = await getCourse(courseId);
      if (picked && picked.published && Number(picked.price) <= 0) {
        await db
          .prepare(
            "INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'active', 'free') ON CONFLICT(user_id, course_id) DO UPDATE SET status = 'active', updated_at = datetime('now')"
          )
          .run(userId, picked.id);
        log(userId, 'enroll_free', `${picked.id}`);
        return redirectMsg(res, `/learn/${picked.id}`, 'ok', 'حسابك جاهز والكورس مفتوح لك مجانًا 🎉');
      }
      return redirectMsg(res, `/pay/${courseId}`, 'ok', 'تم إنشاء حسابك، كمّل الدفع.');
    }
    return redirectMsg(res, '/dashboard', 'ok', 'أهلاً بيك! حسابك جاهز.');
  }

  if (pathname === '/kids/register') {
    const childName = str(body.child_name, 120);
    const childAge = str(body.child_age, 20);
    const parentName = str(body.parent_name, 120);
    const phone = str(body.phone, 40).replace(/\s+/g, '');
    const email = str(body.email, 200).toLowerCase();
    const notes = str(body.notes, 1000);
    if (childName.length < 3) return redirectMsg(res, '/kids/register', 'err', 'اكتب اسم الطفل بالكامل.');
    if (!childAge) return redirectMsg(res, '/kids/register', 'err', 'اختار سن الطفل.');
    if (parentName.length < 3) return redirectMsg(res, '/kids/register', 'err', 'اكتب اسم ولي الأمر.');
    if (!/^01\d{9}$/.test(phone)) return redirectMsg(res, '/kids/register', 'err', 'رقم الموبايل مش صحيح. اكتبه بالشكل 01xxxxxxxxx.');
    if (email && !isEmail(email)) return redirectMsg(res, '/kids/register', 'err', 'الإيميل مش صحيح.');
    await db.prepare(
      'INSERT INTO kids_requests (child_name, child_age, parent_name, phone, email, notes) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(childName, childAge, parentName, phone, email, notes);
    log(null, 'kids_request', phone);
    return redirectMsg(res, '/kids/register', 'ok', 'وصلنا طلبك. هنتواصل معاك على رقم الموبايل لتأكيد تسجيل طفلك.');
  }

  if (pathname === '/login') {
    const ip = clientIp(req);
    if (!loginAllowed(ip)) return redirectMsg(res, '/login', 'err', 'محاولات دخول كتير. استنى ربع ساعة وحاول تاني.');
    const email = str(body.email, 200).toLowerCase();
    const password = String(body.password || '');
    const row = await db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!row || !auth.verifyPassword(password, row.password_hash)) {
      noteLoginFail(ip);
      return redirectMsg(res, '/login', 'err', 'الإيميل أو كلمة المرور مش صح.');
    }
    if (!row.active) return redirectMsg(res, '/login', 'err', 'الحساب ده موقوف. كلّم الإدارة.');
    await auth.destroySession(req);
    const session = await auth.createSession(row.id);
    res.setHeader('Set-Cookie', auth.sessionCookie(session.id, secureCookies));
    log(row.id, 'login', email);
    return redirect(res, row.role === 'admin' ? '/admin' : '/dashboard');
  }

  if (pathname === '/logout') {
    await auth.destroySession(req);
    res.setHeader('Set-Cookie', auth.clearCookie());
    return redirect(res, '/');
  }

  if ((m = pathname.match(/^\/learn\/(\d+)\/(\d+)\/complete$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const courseId = Number(m[1]);
    const lessonId = Number(m[2]);
    const enr = await getEnrollment(u.id, courseId);
    if (!enr || enr.status !== 'active') return redirectMsg(res, '/dashboard', 'err', 'مش مسموح.');
    const lesson = await db.prepare('SELECT * FROM lessons WHERE id = ? AND course_id = ?').get(lessonId, courseId);
    if (!lesson) return redirect(res, `/learn/${courseId}`);
    const existing = await db.prepare('SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ?').get(u.id, lessonId);
    if (existing) await db.prepare('DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?').run(u.id, lessonId);
    else await db.prepare('INSERT INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)').run(u.id, lessonId);
    const lessons = await getLessons(courseId);
    const next = lessons.find((l) => l.sort_order > lesson.sort_order) || lesson;
    return redirect(res, `/learn/${courseId}/${next.id}`);
  }

  if ((m = pathname.match(/^\/enroll\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const course = await getCourse(Number(m[1]));
    if (!course || !course.published) return redirect(res, '/courses');
    if (Number(course.price) > 0) return redirectMsg(res, `/courses/${course.id}`, 'err', 'الكورس ده مدفوع، كمّل من صفحة الكورس.');
    await db
      .prepare(
        "INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'active', 'free') ON CONFLICT(user_id, course_id) DO UPDATE SET status = 'active', updated_at = datetime('now')"
      )
      .run(u.id, course.id);
    log(u.id, 'enroll_free', `${course.id}`);
    return redirectMsg(res, `/learn/${course.id}`, 'ok', 'تم فتح الكورس على حسابك مجانًا 🎉');
  }

  if ((m = pathname.match(/^\/pay\/(\d+)$/))) {
    const u = await requireLogin(req, res);
    if (!u) return;
    const course = await getCourse(Number(m[1]));
    if (!course) return redirect(res, '/courses');
    if (Number(course.price) <= 0) {
      return redirectMsg(res, `/courses/${course.id}`, 'ok', 'الكورس مجاني، مفيش دفع مطلوب.');
    }
    const method = ['instapay', 'vodafone'].includes(body.method) ? body.method : 'instapay';
    const amount = int(body.amount);
    const reference = str(body.reference, 120);
    const senderPhone = str(body.sender_phone, 40);
    const note = str(body.note, 500);
    if (amount <= 0) return redirectMsg(res, `/pay/${course.id}`, 'err', 'اكتب المبلغ اللي حوّلته.');
    if (reference.length < 3) return redirectMsg(res, `/pay/${course.id}`, 'err', 'اكتب رقم العملية أو المرجع.');
    const existing = await getEnrollment(u.id, course.id);
    if (existing && existing.status === 'active') return redirectMsg(res, `/learn/${course.id}`, 'ok', 'الكورس مفتوح بالفعل.');
    await db.prepare(
      `INSERT INTO payments (user_id, course_id, method, amount, reference, sender_phone, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(u.id, course.id, method, amount, reference, senderPhone, note);
    await db.prepare(
      `INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'pending', 'payment')
       ON CONFLICT(user_id, course_id) DO UPDATE SET status = CASE WHEN enrollments.status = 'active' THEN 'active' ELSE 'pending' END, updated_at = datetime('now')`
    ).run(u.id, course.id);
    log(u.id, 'payment_submit', `${course.id}:${reference}`);
    return redirectMsg(res, `/pay/${course.id}`, 'ok', 'وصلنا طلبك ✅ هنراجع التحويل ونفتح الكورس على حسابك.');
  }

  if (pathname === '/account') {
    const u = await requireLogin(req, res);
    if (!u) return;
    const name = str(body.name, 120);
    const phone = str(body.phone, 40);
    if (name.length < 3) return redirectMsg(res, '/account', 'err', 'اكتب اسمك بالكامل.');
    await db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, u.id);
    return redirectMsg(res, '/account', 'ok', 'تم حفظ بياناتك.');
  }

  if (pathname === '/account/password') {
    const u = await requireLogin(req, res);
    if (!u) return;
    const row = await db.prepare('SELECT * FROM users WHERE id = ?').get(u.id);
    if (!auth.verifyPassword(String(body.current || ''), row.password_hash)) {
      return redirectMsg(res, '/account', 'err', 'كلمة المرور الحالية مش صح.');
    }
    const next = String(body.next || '');
    if (next.length < 6) return redirectMsg(res, '/account', 'err', 'كلمة المرور الجديدة 6 أحرف على الأقل.');
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(next), u.id);
    return redirectMsg(res, '/account', 'ok', 'تم تغيير كلمة المرور.');
  }

  if (pathname.startsWith('/admin')) {
    const u = await requireAdmin(req, res);
    if (!u) return;
    return await handleAdminPost(req, res, pathname, url, body, u, files);
  }

  return redirect(res, '/');
}

async function handleAdminPost(req, res, pathname, url, body, user, files = []) {
  let m;

  if (pathname === '/admin/messages') {
    const audience = body.audience === 'one' ? 'one' : 'course';
    const subject = str(body.subject, 200);
    const text = str(body.text, 8000);
    const courseId = int(body.course_id, 0);
    const studentId = int(body.student_id, 0);
    if (subject.length < 2 || text.length < 2) {
      return redirectMsg(res, '/admin/messages', 'err', 'اكتب عنوان الرسالة ونصها.');
    }
    let targets = [];
    if (audience === 'one') {
      const student = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").get(studentId);
      if (!student) return redirectMsg(res, '/admin/messages', 'err', 'اختر الطالب من القائمة.');
      targets = [student.id];
    } else {
      const course = await getCourse(courseId);
      if (!course) return redirectMsg(res, '/admin/messages', 'err', 'اختر الكورس.');
      targets = (await db.prepare("SELECT user_id AS id FROM enrollments WHERE course_id = ? AND status = 'active'").all(courseId)).map(
        (r) => r.id
      );
      if (!targets.length) return redirectMsg(res, '/admin/messages', 'err', 'مفيش طلاب مفعّلين في الكورس ده.');
    }
    const info = await db.prepare(
        `INSERT INTO messages (course_id, user_id, audience, subject, body, recipients, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        audience === 'course' ? courseId : null,
        audience === 'one' ? targets[0] : null,
        audience,
        subject,
        text,
        targets.length,
        user.id
      );
    const messageId = Number(info.lastInsertRowid);
    const addRecipient = db.prepare('INSERT INTO message_recipients (message_id, user_id) VALUES (?, ?)');
    for (const target of targets) await addRecipient.run(messageId, target);
    let saved = 0;
    for (const file of files) {
      if (!file.data || !file.data.length || file.data.length > 4 * 1024 * 1024) continue;
      await db.prepare(
        'INSERT INTO message_files (message_id, filename, mime_type, byte_size, data) VALUES (?, ?, ?, ?, ?)'
      ).run(
        messageId,
        str(file.filename, 160) || 'file',
        str(file.mime, 100) || 'application/octet-stream',
        file.data.length,
        file.data.toString('base64')
      );
      saved += 1;
    }
    log(user.id, 'message_send', `${messageId} -> ${targets.length}${saved ? ` +${saved} files` : ''}`);
    return redirectMsg(
      res,
      '/admin/messages',
      'ok',
      `تم إرسال الرسالة لـ ${targets.length} طالب${saved ? ` ومعاها ${saved} مرفق` : ''} ✅`
    );
  }

  if ((m = pathname.match(/^\/admin\/payments\/(\d+)\/(approve|reject)$/))) {
    const payment = await db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(m[1]));
    if (!payment) return redirectMsg(res, '/admin/payments', 'err', 'طلب الدفع غير موجود.');
    if (m[2] === 'approve') {
      await db.prepare("UPDATE payments SET status = 'approved', reviewed_at = datetime('now') WHERE id = ?").run(payment.id);
      await db.prepare(
        `INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'active', 'admin')
         ON CONFLICT(user_id, course_id) DO UPDATE SET status = 'active', updated_at = datetime('now')`
      ).run(payment.user_id, payment.course_id);
      log(user.id, 'payment_approve', `${payment.id}`);
      return redirectMsg(res, '/admin/payments', 'ok', 'تم تأكيد السداد وفتح الكورس للطالب ✅');
    }
    const note = str(body.note, 300) || 'لم يتم تأكيد التحويل';
    await db.prepare("UPDATE payments SET status = 'rejected', admin_note = ?, reviewed_at = datetime('now') WHERE id = ?").run(note, payment.id);
    const otherApproved = await db.prepare("SELECT 1 FROM payments WHERE user_id = ? AND course_id = ? AND status = 'approved'")
      .get(payment.user_id, payment.course_id);
    if (!otherApproved) {
      await db.prepare(
        "UPDATE enrollments SET status = 'rejected', updated_at = datetime('now') WHERE user_id = ? AND course_id = ? AND status = 'pending'"
      ).run(payment.user_id, payment.course_id);
    }
    log(user.id, 'payment_reject', `${payment.id}`);
    return redirectMsg(res, '/admin/payments', 'ok', 'تم رفض طلب الدفع.');
  }

  if (pathname === '/admin/students') {
    const name = str(body.name, 120);
    const email = str(body.email, 200).toLowerCase();
    const phone = str(body.phone, 40);
    let password = str(body.password, 100);
    if (name.length < 3 || !isEmail(email)) return redirectMsg(res, '/admin/students', 'err', 'راجع الاسم والإيميل.');
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return redirectMsg(res, '/admin/students', 'err', 'الإيميل مسجل بالفعل.');
    }
    if (password.length < 6) password = 'TS' + crypto.randomBytes(4).toString('hex');
    const info = await db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
      .run(name, email, phone, auth.hashPassword(password));
    log(user.id, 'student_create', email);
    return redirectMsg(res, `/admin/students/${info.lastInsertRowid}`, 'ok', `تم إنشاء الطالب. كلمة المرور: ${password}`);
  }

  if ((m = pathname.match(/^\/admin\/students\/(\d+)$/))) {
    const id = Number(m[1]);
    const name = str(body.name, 120);
    const email = str(body.email, 200).toLowerCase();
    const phone = str(body.phone, 40);
    const active = body.active === '1' ? 1 : 0;
    if (name.length < 3 || !isEmail(email)) return redirectMsg(res, `/admin/students/${id}`, 'err', 'راجع الاسم والإيميل.');
    const clash = await db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, id);
    if (clash) return redirectMsg(res, `/admin/students/${id}`, 'err', 'الإيميل مستخدم لحساب تاني.');
    await db.prepare('UPDATE users SET name = ?, email = ?, phone = ?, active = ? WHERE id = ?').run(name, email, phone, active, id);
    log(user.id, 'student_update', `${id}`);
    return redirectMsg(res, `/admin/students/${id}`, 'ok', 'تم حفظ بيانات الطالب.');
  }

  if ((m = pathname.match(/^\/admin\/students\/(\d+)\/password$/))) {
    const id = Number(m[1]);
    const password = String(body.password || '');
    if (password.length < 6) return redirectMsg(res, `/admin/students/${id}`, 'err', 'كلمة المرور 6 أحرف على الأقل.');
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(password), id);
    log(user.id, 'student_password', `${id}`);
    return redirectMsg(res, `/admin/students/${id}`, 'ok', 'تم تعيين كلمة المرور.');
  }

  if ((m = pathname.match(/^\/admin\/students\/(\d+)\/grant$/))) {
    const id = Number(m[1]);
    const courseId = int(body.course_id);
    const status = body.status === 'pending' ? 'pending' : 'active';
    if (!await db.prepare('SELECT 1 FROM courses WHERE id = ?').get(courseId)) {
      return redirectMsg(res, `/admin/students/${id}`, 'err', 'اختار كورس صحيح.');
    }
    await db.prepare(
      `INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, ?, 'admin')
       ON CONFLICT(user_id, course_id) DO UPDATE SET status = ?, updated_at = datetime('now')`
    ).run(id, courseId, status, status);
    log(user.id, 'enrollment_grant', `${id}:${courseId}:${status}`);
    return redirectMsg(res, `/admin/students/${id}`, 'ok', status === 'active' ? 'تم فتح الكورس للطالب.' : 'تم إغلاق الكورس.');
  }

  if (pathname === '/admin/courses') {
    const title = str(body.title, 160);
    if (title.length < 3) return redirectMsg(res, '/admin/courses/new', 'err', 'اكتب عنوان الكورس.');
    const slug = await uniqueSlug(slugify(body.slug || title));
    const info = await db.prepare(
        `INSERT INTO courses (title, slug, summary, description, price, old_price, cover_emoji, cover_color, level, duration_hours, published, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title,
        slug,
        str(body.summary, 300),
        str(body.description, 4000),
        int(body.price),
        int(body.old_price),
        str(body.cover_emoji, 8) || '🎓',
        str(body.cover_color, 20) || 'blue',
        str(body.level, 60) || 'مبتدئ',
        str(body.duration_hours, 40),
        body.published === '1' ? 1 : 0,
        int(body.sort_order, 99)
      );
    log(user.id, 'course_create', `${info.lastInsertRowid}`);
    return redirectMsg(res, `/admin/courses/${info.lastInsertRowid}`, 'ok', 'تم إنشاء الكورس. ضيف الدروس دلوقتي.');
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)$/))) {
    const id = Number(m[1]);
    const title = str(body.title, 160);
    if (title.length < 3) return redirectMsg(res, `/admin/courses/${id}`, 'err', 'اكتب عنوان الكورس.');
    const slugInput = str(body.slug, 120);
    let slug = slugInput ? slugify(slugInput) : (await db.prepare('SELECT slug FROM courses WHERE id = ?').get(id)).slug;
    const clash = await db.prepare('SELECT id FROM courses WHERE slug = ? AND id != ?').get(slug, id);
    if (clash) slug = await uniqueSlug(slug);
    await db.prepare(
      `UPDATE courses SET title = ?, slug = ?, summary = ?, description = ?, price = ?, old_price = ?,
        cover_emoji = ?, cover_color = ?, level = ?, duration_hours = ?, published = ?, sort_order = ?
       WHERE id = ?`
    ).run(
      title,
      slug,
      str(body.summary, 300),
      str(body.description, 4000),
      int(body.price),
      int(body.old_price),
      str(body.cover_emoji, 8) || '🎓',
      str(body.cover_color, 20) || 'blue',
      str(body.level, 60) || 'مبتدئ',
      str(body.duration_hours, 40),
      body.published === '1' ? 1 : 0,
      int(body.sort_order, 99),
      id
    );
    log(user.id, 'course_update', `${id}`);
    return redirectMsg(res, `/admin/courses/${id}`, 'ok', 'تم حفظ الكورس.');
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)\/delete$/))) {
    const id = Number(m[1]);
    await db.prepare('DELETE FROM courses WHERE id = ?').run(id);
    log(user.id, 'course_delete', `${id}`);
    return redirectMsg(res, '/admin/courses', 'ok', 'تم حذف الكورس.');
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)\/lessons$/))) {
    const courseId = Number(m[1]);
    const title = str(body.title, 160);
    if (title.length < 2) return redirectMsg(res, `/admin/courses/${courseId}`, 'err', 'اكتب عنوان الدرس.');
    await db.prepare(
      `INSERT INTO lessons (course_id, title, description, video_url, duration_min, sort_order, is_free)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      courseId,
      title,
      str(body.description, 1000),
      safeUrl(body.video_url),
      int(body.duration_min),
      int(body.sort_order, 0),
      body.is_free === '1' ? 1 : 0
    );
    log(user.id, 'lesson_create', `${courseId}`);
    return redirectMsg(res, `/admin/courses/${courseId}`, 'ok', 'تم إضافة الدرس.');
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)\/lessons\/(\d+)\/delete$/))) {
    await db.prepare('DELETE FROM lessons WHERE id = ? AND course_id = ?').run(Number(m[2]), Number(m[1]));
    log(user.id, 'lesson_delete', `${m[2]}`);
    return redirectMsg(res, `/admin/courses/${m[1]}`, 'ok', 'تم حذف الدرس.');
  }

  if ((m = pathname.match(/^\/admin\/courses\/(\d+)\/lessons\/(\d+)$/))) {
    const courseId = Number(m[1]);
    const lessonId = Number(m[2]);
    const title = str(body.title, 160);
    if (title.length < 2) return redirectMsg(res, `/admin/courses/${courseId}`, 'err', 'اكتب عنوان الدرس.');
    await db.prepare(
      `UPDATE lessons SET title = ?, video_url = ?, duration_min = ?, sort_order = ?, is_free = ?
       WHERE id = ? AND course_id = ?`
    ).run(
      title,
      safeUrl(body.video_url),
      int(body.duration_min),
      int(body.sort_order),
      body.is_free === '1' ? 1 : 0,
      lessonId,
      courseId
    );
    log(user.id, 'lesson_update', `${lessonId}`);
    return redirectMsg(res, `/admin/courses/${courseId}`, 'ok', 'تم حفظ الدرس.');
  }

  if (pathname === '/admin/assistant') {
    await setSetting('assistant_faq', str(body.assistant_faq, 8000));
    await setSetting('assistant_enabled', body.assistant_enabled ? '1' : '0');
    log(user.id, 'assistant_update', '');
    return redirectMsg(res, '/admin/assistant', 'ok', 'تم حفظ معلومات المساعد.');
  }

  if (pathname === '/admin/slider/add') {
    const gallery = str(body.gallery, 10) === 'kids' ? 'kids' : 'home';
    const back = gallery === 'kids' ? '/admin/kids' : '/admin/slider';
    const file = (files || []).find((f) => f.field === 'image');
    if (!file) return redirectMsg(res, back, 'err', 'اختار صورة الأول.');
    if (!/^image\//i.test(file.mime)) return redirectMsg(res, back, 'err', 'الملف لازم يكون صورة.');
    if (file.data.length > 3 * 1024 * 1024) return redirectMsg(res, back, 'err', 'الصورة كبيرة، خليها أقل من 3 ميجا.');
    const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM slides WHERE gallery = ?').get(gallery);
    await db.prepare(
      'INSERT INTO slides (title, subtitle, link_url, image_mime, image_data, sort_order, published, gallery) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    ).run(str(body.title, 120), str(body.subtitle, 200), safeUrl(body.link_url), file.mime, file.data.toString('base64'), (maxRow.m || 0) + 1, gallery);
    log(user.id, 'slide_add', gallery + ':' + file.filename);
    return redirectMsg(res, back, 'ok', 'تمت إضافة الصورة.');
  }

  m = pathname.match(/^\/admin\/slider\/(\d+)\/(delete|move|toggle)$/);
  if (m) {
    const id = int(m[1]);
    const action = m[2];
    const row = await db.prepare('SELECT * FROM slides WHERE id = ?').get(id);
    const back = row && row.gallery === 'kids' ? '/admin/kids' : '/admin/slider';
    if (!row) return redirectMsg(res, back, 'err', 'الصورة مش موجودة.');
    if (action === 'delete') {
      await db.prepare('DELETE FROM slides WHERE id = ?').run(id);
      log(user.id, 'slide_delete', String(id));
      return redirectMsg(res, back, 'ok', 'تم حذف الصورة.');
    }
    if (action === 'toggle') {
      await db.prepare('UPDATE slides SET published = ? WHERE id = ?').run(row.published ? 0 : 1, id);
      return redirectMsg(res, back, 'ok', row.published ? 'تم إخفاء الصورة.' : 'الصورة بقت ظاهرة.');
    }
    const dir = str(body.dir, 10);
    const neighbour = await db.prepare(
      dir === 'up'
        ? 'SELECT * FROM slides WHERE gallery = ? AND (sort_order < ? OR (sort_order = ? AND id < ?)) ORDER BY sort_order DESC, id DESC LIMIT 1'
        : 'SELECT * FROM slides WHERE gallery = ? AND (sort_order > ? OR (sort_order = ? AND id > ?)) ORDER BY sort_order ASC, id ASC LIMIT 1'
    ).get(row.gallery || 'home', row.sort_order, row.sort_order, id);
    if (neighbour) {
      await db.prepare('UPDATE slides SET sort_order = ? WHERE id = ?').run(neighbour.sort_order, row.id);
      await db.prepare('UPDATE slides SET sort_order = ? WHERE id = ?').run(row.sort_order, neighbour.id);
    }
    return redirectMsg(res, back, 'ok', 'تم تغيير الترتيب.');
  }

  m = pathname.match(/^\/admin\/kids\/requests\/(\d+)\/delete$/);
  if (m) {
    await db.prepare('DELETE FROM kids_requests WHERE id = ?').run(int(m[1]));
    log(user.id, 'kids_request_delete', m[1]);
    return redirectMsg(res, '/admin/kids', 'ok', 'تم حذف الطلب.');
  }

  if (pathname === '/admin/kids/videos/add') {
    const url = safeUrl(body.url);
    if (!url) return redirectMsg(res, '/admin/kids', 'err', 'حط لينك الفيديو الأول.');
    const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM kids_videos').get();
    await db.prepare(
      'INSERT INTO kids_videos (title, url, sort_order, published) VALUES (?, ?, ?, 1)'
    ).run(str(body.title, 160) || 'فيديو', url, (maxRow.m || 0) + 1);
    log(user.id, 'kids_video_add', url.slice(0, 120));
    return redirectMsg(res, '/admin/kids', 'ok', 'تمت إضافة الفيديو.');
  }

  m = pathname.match(/^\/admin\/kids\/videos\/(\d+)\/(delete|move|toggle)$/);
  if (m) {
    const id = int(m[1]);
    const action = m[2];
    const row = await db.prepare('SELECT * FROM kids_videos WHERE id = ?').get(id);
    if (!row) return redirectMsg(res, '/admin/kids', 'err', 'الفيديو مش موجود.');
    if (action === 'delete') {
      await db.prepare('DELETE FROM kids_videos WHERE id = ?').run(id);
      log(user.id, 'kids_video_delete', String(id));
      return redirectMsg(res, '/admin/kids', 'ok', 'تم حذف الفيديو.');
    }
    if (action === 'toggle') {
      await db.prepare('UPDATE kids_videos SET published = ? WHERE id = ?').run(row.published ? 0 : 1, id);
      return redirectMsg(res, '/admin/kids', 'ok', row.published ? 'تم إخفاء الفيديو.' : 'الفيديو بقى ظاهر.');
    }
    const dir = str(body.dir, 10);
    const neighbour = await db.prepare(
      dir === 'up'
        ? 'SELECT * FROM kids_videos WHERE sort_order < ? OR (sort_order = ? AND id < ?) ORDER BY sort_order DESC, id DESC LIMIT 1'
        : 'SELECT * FROM kids_videos WHERE sort_order > ? OR (sort_order = ? AND id > ?) ORDER BY sort_order ASC, id ASC LIMIT 1'
    ).get(row.sort_order, row.sort_order, id);
    if (neighbour) {
      await db.prepare('UPDATE kids_videos SET sort_order = ? WHERE id = ?').run(neighbour.sort_order, row.id);
      await db.prepare('UPDATE kids_videos SET sort_order = ? WHERE id = ?').run(row.sort_order, neighbour.id);
    }
    return redirectMsg(res, '/admin/kids', 'ok', 'تم تغيير الترتيب.');
  }

  if (pathname === '/admin/settings') {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (Object.prototype.hasOwnProperty.call(body, key)) await setSetting(key, str(body[key], 2000));
    }
    log(user.id, 'settings_update', '');
    return redirectMsg(res, '/admin/settings', 'ok', 'تم حفظ الإعدادات.');
  }

  if (pathname === '/admin/password') {
    const row = await db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    if (!auth.verifyPassword(String(body.current || ''), row.password_hash)) {
      return redirectMsg(res, '/admin/settings', 'err', 'كلمة المرور الحالية مش صح.');
    }
    const next = String(body.next || '');
    if (next.length < 8) return redirectMsg(res, '/admin/settings', 'err', 'كلمة المرور الجديدة 8 أحرف على الأقل.');
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(auth.hashPassword(next), user.id);
    return redirectMsg(res, '/admin/settings', 'ok', 'تم تغيير كلمة مرور المدير.');
  }

  return redirect(res, '/admin');
}

/* --------------------------------- bootstrap --------------------------------- */

async function init() {
  await initDb();
  await seed();
  await auth.cleanupSessions();
}

let readyPromise = null;
function ready() {
  if (!readyPromise) readyPromise = init().catch((err) => { readyPromise = null; throw err; });
  return readyPromise;
}

async function handler(req, res) {
  await ready();
  return route(req, res);
}

module.exports = { handler, init };

if (require.main === module) {
  ready().then(() => {
    http.createServer(handler).listen(PORT, () => {
      console.log(`Tecno Soft platform running on http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('startup failed', err);
    process.exit(1);
  });
}
