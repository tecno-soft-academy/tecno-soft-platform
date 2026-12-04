'use strict';
/* Adds the AI assistant: endpoint, widget, admin knowledge-base page. */
const fs = require('fs');

function patch(file, pairs) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!s.includes(from)) throw new Error(`anchor missing in ${file}: ${from.slice(0, 80)}`);
    s = s.replace(from, to);
  }
  fs.writeFileSync(file, s);
  console.log('patched', file);
}

/* --------------------------------- settings -------------------------------- */

patch('content.js', [
  [
    "  contact_phone: '01099321173'",
    `  contact_phone: '01099321173',
  assistant_enabled: '1',
  assistant_faq: \`س: عندكم كورسات للمبتدئين؟
ج: أيوه، أغلب الكورسات مستوى «مبتدئ» ومش محتاجة خبرة سابقة.

س: الكورس بيفضل مفتوح لمدة قد إيه؟
ج: الوصول للكورس غير محدود بعد ما يفتح على حسابك.

س: ينفع أدرس من الموبايل؟
ج: أيوه، المنصة شغالة على الموبايل والتابلت والكمبيوتر.\``
  ]
]);

/* ---------------------------------- server --------------------------------- */

patch('server.js', [
  [
    "const pub = require('./pages-public');",
    "const pub = require('./pages-public');\nconst assistant = require('./assistant');"
  ],
  // handle the assistant endpoint before the CSRF-guarded form handling
  [
    `    if (pathname === '/favicon.ico') return send(res, 204, '');`,
    `    if (pathname === '/favicon.ico') return send(res, 204, '');

    if (pathname === '/assistant' && method === 'POST') return handleAssistant(req, res);`
  ],
  // the handler itself, right before serveStatic
  [
    `function serveStatic(pathname, res) {`,
    `/* -------------------------------- assistant -------------------------------- */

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
      \`SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
       FROM courses c WHERE c.published = 1 ORDER BY c.sort_order, c.id\`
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

function serveStatic(pathname, res) {`
  ],
  // admin: assistant knowledge base
  [
    `  if (pathname === '/admin/messages') {
    const students = await db`,
    `  if (pathname === '/admin/assistant') {
    return send(res, 200, adm.adminAssistant({ user, settings, req }));
  }

  if (pathname === '/admin/messages') {
    const students = await db`
  ],
  [
    `  if (pathname === '/admin/settings') {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {`,
    `  if (pathname === '/admin/assistant') {
    await setSetting('assistant_faq', str(body.assistant_faq, 8000));
    await setSetting('assistant_enabled', body.assistant_enabled ? '1' : '0');
    log(user.id, 'assistant_update', '');
    return redirectMsg(res, '/admin/assistant', 'ok', 'تم حفظ معلومات المساعد.');
  }

  if (pathname === '/admin/settings') {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {`
  ]
]);

/* ------------------------------- admin page -------------------------------- */

patch('pages-admin.js', [
  [
    `function adminSettings({ user, settings, req }) {`,
    `function adminAssistant({ user, settings, req }) {
  const on = String(settings.assistant_enabled) !== '0';
  return adminShell({
    title: 'المساعد الذكي',
    user,
    settings,
    req,
    active: 'assistant',
    body: \`
    <div class="panel">
      <h2>المساعد الذكي</h2>
      <p class="muted">المساعد بيرد على الطلاب والزوار من بيانات الموقع نفسه: الكورسات وأسعارها، طرق الدفع، أرقام التواصل، وأي أسئلة تضيفها هنا.</p>
      <form method="post" action="/admin/assistant" class="form">
        <input type="hidden" name="_csrf" value="\${esc(user.csrf)}">
        <label class="check-row"><input type="checkbox" name="assistant_enabled" value="1" \${on ? 'checked' : ''}> تشغيل المساعد على الموقع</label>
        <label>أسئلة وأجوبة إضافية
          <textarea name="assistant_faq" rows="14" dir="rtl">\${esc(settings.assistant_faq || '')}</textarea>
        </label>
        <p class="muted small">اكتب كل سؤال في سطر يبدأ بـ «س:» والجواب في السطر اللي بعده يبدأ بـ «ج:»، وسيب سطر فاضي بين كل سؤال والتاني.</p>
        <div class="form-actions"><button class="btn btn-primary" type="submit">حفظ</button></div>
      </form>
    </div>
    <div class="panel">
      <h2>جرّب المساعد</h2>
      <p class="muted">افتح أي صفحة من الموقع واضغط الزر الأزرق اللي تحت على اليمين.</p>
    </div>\`
  });
}

function adminSettings({ user, settings, req }) {`
  ],
  [
    "module.exports = { adminDashboard, adminPayments, adminStudents, adminStudent, adminCourses, adminCourseEdit, adminSettings, adminMessages };",
    "module.exports = { adminDashboard, adminPayments, adminStudents, adminStudent, adminCourses, adminCourseEdit, adminSettings, adminMessages, adminAssistant };"
  ]
]);

/* ---------------------------------- widget --------------------------------- */

patch('ui.js', [
  [
    '<link rel="stylesheet" href="/public/styles.css?v=3">',
    '<link rel="stylesheet" href="/public/styles.css?v=4">'
  ],
  [
    `</body>`,
    `  \${String(s.assistant_enabled) === '0' ? '' : \`
  <button type="button" class="ai-fab" id="aiFab" aria-label="المساعد الذكي">🤖<span>مساعد</span></button>
  <section class="ai-panel" id="aiPanel" hidden>
    <header class="ai-head">
      <strong>المساعد الذكي</strong>
      <button type="button" class="ai-close" id="aiClose" aria-label="إغلاق">×</button>
    </header>
    <div class="ai-body" id="aiBody">
      <div class="ai-msg bot">أهلاً بيك في \${esc(s.academy_name)} 👋 اسألني عن الكورسات، الأسعار، طرق الدفع، أو التواصل.</div>
      <div class="ai-chips">
        <button type="button" class="ai-chip" data-q="إيه أسعار الكورسات؟">أسعار الكورسات</button>
        <button type="button" class="ai-chip" data-q="إزاي أدفع؟">طرق الدفع</button>
        <button type="button" class="ai-chip" data-q="عندكم كورسات مجانية؟">كورسات مجانية</button>
        <button type="button" class="ai-chip" data-q="إيه رقم الواتساب؟">التواصل</button>
      </div>
    </div>
    <form class="ai-form" id="aiForm">
      <input type="text" id="aiInput" placeholder="اكتب سؤالك…" maxlength="500" autocomplete="off">
      <button type="submit" class="btn btn-primary btn-sm">إرسال</button>
    </form>
  </section>
  <script src="/public/assistant.js" defer></script>\`}
</body>`
  ]
]);

/* ----------------------------------- css ----------------------------------- */

fs.appendFileSync(
  'public/styles.css',
  `
.ai-fab { position: fixed; left: 18px; bottom: 18px; z-index: 60; display: flex; align-items: center; gap: 8px; padding: 12px 16px; border: 0; border-radius: 999px; background: #0d3a9e; color: #fff; font: inherit; font-weight: 700; cursor: pointer; box-shadow: 0 10px 24px rgba(7,27,69,.28); }
.ai-fab span { font-size: 14px; }
.ai-panel { position: fixed; left: 18px; bottom: 78px; z-index: 61; width: min(360px, calc(100vw - 36px)); max-height: min(70vh, 560px); display: flex; flex-direction: column; background: #fff; border: 1px solid #e2e8f4; border-radius: 18px; box-shadow: 0 18px 44px rgba(7,27,69,.22); overflow: hidden; }
.ai-panel[hidden] { display: none; }
.ai-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: #071b45; color: #fff; }
.ai-close { background: none; border: 0; color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }
.ai-body { padding: 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; background: #f6f8fd; flex: 1; }
.ai-msg { max-width: 88%; padding: 9px 12px; border-radius: 14px; font-size: 14px; line-height: 1.75; white-space: pre-wrap; }
.ai-msg.bot { align-self: flex-start; background: #fff; border: 1px solid #e2e8f4; }
.ai-msg.user { align-self: flex-end; background: #1c8ee4; color: #fff; }
.ai-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.ai-chip { border: 1px solid #cfe0fb; background: #eaf3ff; color: #0d3a9e; border-radius: 999px; padding: 6px 10px; font: inherit; font-size: 12px; cursor: pointer; }
.ai-form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #e2e8f4; background: #fff; }
.ai-form input { flex: 1; border: 1px solid #d7e0ef; border-radius: 10px; padding: 9px 11px; font: inherit; }
.check-row { display: flex; align-items: center; gap: 8px; }
@media (max-width: 520px) { .ai-panel { left: 8px; right: 8px; width: auto; } .ai-fab { left: 12px; bottom: 12px; } }
`
);
console.log('css appended');
