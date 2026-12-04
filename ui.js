'use strict';

const { getSettings } = require('./db');


const ICONS = {
  lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 3v18"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 6a3 3 0 0 1 0 6"/><path d="M18 20a5 5 0 0 0-2-4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/>',
  chart: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3.5 3 14.5 0 18-3-3.5-3-14.5 0-18z"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M16 8l4 4-4 4"/><path d="M20 12H9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
  grad: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-6 6-3-3-4 4"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.5"/>',
  robot: '<rect x="5" y="9" width="14" height="10" rx="3"/><circle cx="10" cy="14" r="1"/><circle cx="14" cy="14" r="1"/><path d="M12 9V5.5"/><circle cx="12" cy="4" r="1.2"/><path d="M5 13H3.5M20.5 13H19"/>',
  star: '<path d="M12 3.5l2.6 5.5 6 .7-4.5 4.1 1.2 5.9-5.3-3-5.3 3 1.2-5.9L3.4 9.7l6-.7z"/>',
  phone: '<path d="M5 3.5h3.6l1.7 4.6-2.2 1.6a12.5 12.5 0 0 0 6.2 6.2l1.6-2.2 4.6 1.7V19a1.8 1.8 0 0 1-2 1.8A17.5 17.5 0 0 1 3.2 5.5a1.8 1.8 0 0 1 1.8-2z"/>'
};

function icon(name, size = 18) {
  return `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(n) {
  const v = Number(n) || 0;
  if (v <= 0) return 'مجاني';
  return `${v.toLocaleString('en-US')} ج.م`;
}

function fmtDate(value, withTime = false) {
  if (!value) return '—';
  let d;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value)) d = new Date(value.replace(' ', 'T') + 'Z');
  else d = new Date(value);
  if (isNaN(d.getTime())) return esc(value);
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      timeZone: 'Africa/Cairo',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {})
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function videoEmbed(url, title = '') {
  const raw = String(url || '').trim();
  if (!raw) {
    return `<div class="video-empty"><span>🎬</span><p>الفيديو هيتضاف قريب</p></div>`;
  }
  let m;
  if ((m = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/))) {
    return `<div class="video-frame"><iframe src="https://www.youtube.com/embed/${esc(m[1])}?rel=0" title="${esc(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if ((m = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/))) {
    return `<div class="video-frame"><iframe src="https://player.vimeo.com/video/${esc(m[1])}" title="${esc(title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if ((m = raw.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) {
    return `<div class="video-frame"><iframe src="https://drive.google.com/file/d/${esc(m[1])}/preview" title="${esc(title)}" allow="autoplay" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if (/\.(mp4|webm|ogg|m4v)(\?|$)/i.test(raw)) {
    return `<div class="video-frame"><video controls preload="metadata" playsinline src="${esc(raw)}"></video></div>`;
  }
  return `<div class="video-frame"><iframe src="${esc(raw)}" title="${esc(title)}" allowfullscreen loading="lazy"></iframe></div>`;
}

function statusBadge(status) {
  const map = {
    pending: ['قيد المراجعة', 'warn'],
    active: ['مفتوح', 'ok'],
    approved: ['تم التأكيد', 'ok'],
    rejected: ['مرفوض', 'bad']
  };
  const [label, tone] = map[status] || [status, 'muted'];
  return `<span class="badge badge-${tone}">${esc(label)}</span>`;
}

function flash(req) {
  const url = new URL(req.url, 'http://x');
  const ok = url.searchParams.get('ok');
  const err = url.searchParams.get('err');
  if (!ok && !err) return '';
  return `${err ? `<div class="flash flash-err">${esc(err)}</div>` : ''}${ok ? `<div class="flash flash-ok">${esc(ok)}</div>` : ''}`;
}


/* أيقونة روبوت المساعد — SVG مرسومة مرة واحدة وتُستخدم في الزرار والهيدر */
function robotAvatar(idSuffix) {
  const s = String(idSuffix || 'a');
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" class="robot-svg">
  <defs>
    <linearGradient id="rh${s}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d7e6ff"/>
    </linearGradient>
    <linearGradient id="rv${s}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#16346f"/><stop offset="1" stop-color="#061634"/>
    </linearGradient>
    <radialGradient id="rg${s}">
      <stop offset="0" stop-color="#7dd3fc" stop-opacity=".85"/>
      <stop offset="1" stop-color="#7dd3fc" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="24" cy="8.5" r="7.5" fill="url(#rg${s})"/>
  <path d="M24 16.4V11" stroke="#eaf7ff" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="24" cy="9.4" r="2.5" fill="#a5e4ff" class="robot-dot"/>
  <rect x="6.4" y="20" width="4.2" height="9" rx="2.1" fill="#c7d8f7"/>
  <rect x="37.4" y="20" width="4.2" height="9" rx="2.1" fill="#c7d8f7"/>
  <rect x="9.6" y="15" width="28.8" height="23" rx="9.4" fill="url(#rh${s})"/>
  <rect x="13.6" y="19.2" width="20.8" height="14.6" rx="7" fill="url(#rv${s})"/>
  <circle cx="20" cy="25.4" r="2.35" fill="#eaf7ff"/>
  <circle cx="28" cy="25.4" r="2.35" fill="#eaf7ff"/>
  <circle cx="20.8" cy="24.6" r=".85" fill="#7dd3fc"/>
  <circle cx="28.8" cy="24.6" r=".85" fill="#7dd3fc"/>
  <path d="M20.6 29.8q3.4 2.3 6.8 0" stroke="#7dd3fc" stroke-width="1.7" fill="none" stroke-linecap="round"/>
</svg>`;
}


/* رقم الواتساب يُقرأ من إعدادات لوحة التحكم وقت بناء الصفحة، فالتغيير يسري فورًا */
function waNumber(settings) {
  return String((settings && settings.whatsapp_number) || '').replace(/[^0-9]/g, '');
}

const WHATSAPP_GLYPH = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.04 3C9.42 3 4.06 8.36 4.06 14.98c0 2.11.55 4.17 1.6 5.99L3 29l8.2-2.6a11.9 11.9 0 0 0 4.84 1.03h.01c6.62 0 11.98-5.36 11.98-11.98C28.03 8.36 22.66 3 16.04 3zm0 21.9c-1.5 0-2.98-.4-4.27-1.16l-.31-.18-4.86 1.54 1.55-4.74-.2-.32a9.9 9.9 0 0 1-1.52-5.3c0-5.5 4.48-9.97 9.98-9.97 5.5 0 9.97 4.47 9.97 9.97 0 5.5-4.47 9.96-9.97 9.96zm5.47-7.46c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.5-.9-.8-1.5-1.79-1.68-2.09-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35z"/></svg>';

function waFab(settings) {
  const num = waNumber(settings);
  if (!num) return '';
  return `<a class="wa-fab" href="https://wa.me/${num}" target="_blank" rel="noopener" aria-label="تواصل واتساب">
  <span class="wa-fab-icon">${WHATSAPP_GLYPH}</span>
  <span class="wa-fab-tip">تواصل واتساب</span>
</a>`;
}

function layout({ title, body, user, active = '', bodyClass = '', settings }) {
  const s = settings || getSettings();
  const year = new Date().getFullYear();
  const NAV_ICONS = { home: 'home', courses: 'grad', kids: 'robot', why: 'star', contact: 'phone' };
  const navItem = (href, label, key) =>
    `<a href="${href}" class="nav-link${active === key ? ' is-active' : ''}">${icon(NAV_ICONS[key] || 'info', 15)}<span>${label}</span></a>`;

  const userArea = user
    ? `<div class="user-menu">
         ${user.role === 'admin' ? `<a class="btn btn-ghost btn-sm hide-xs" href="/admin">لوحة التحكم</a>` : ''}
         ${user.role === 'admin' ? '' : `<a class="btn btn-ghost btn-sm inbox-link" href="/inbox">${icon('mail', 16)} الوارد${user.unreadCount ? `<span class="nav-badge">${user.unreadCount}</span>` : ''}</a>`}
         <a class="btn btn-primary btn-sm" href="${user.role === 'admin' ? '/admin' : '/dashboard'}">حسابي</a>
         <form method="post" action="/logout" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-quiet btn-sm" type="submit">خروج</button></form>
       </div>`
    : `<div class="user-menu">
         <a class="btn btn-ghost btn-sm" href="/login">دخول</a>
         <a class="btn btn-primary btn-sm hide-sm" href="/register">إنشاء حساب</a>
       </div>`;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(s.academy_name)}</title>
<meta name="description" content="${esc(s.tagline)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&family=Noto+Color+Emoji&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/public/styles.css?v=18">
<link rel="icon" type="image/png" href="/public/favicon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#071b45">
<link rel="apple-touch-icon" href="/public/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="تكنو سوفت">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
</head>
<body class="${esc(bodyClass)}">
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/">
      <img class="brand-logo" src="/public/logo-mark-128.png" alt="${esc(s.academy_name)}" width="46" height="46">
      <span class="brand-text"><strong>${esc(s.academy_name)}</strong><small>Programming &amp; AI</small></span>
    </a>
    <nav class="main-nav">
      ${navItem('/', 'الرئيسية', 'home')}
      ${navItem('/courses', 'الكورسات', 'courses')}
      ${navItem('/kids', 'الحضانة AI Kids', 'kids')}
      ${navItem('/#why', 'ليه إحنا', 'why')}
      ${navItem('/#contact', 'تواصل معنا', 'contact')}
    </nav>
    ${userArea}
    <button class="menu-toggle" type="button" aria-label="القائمة" onclick="document.body.classList.toggle('nav-open')">☰</button>
  </div>
</header>
<main>${body}</main>
<footer class="site-footer" id="contact">
  <div class="container footer-grid">
    <div>
      <div class="brand brand-footer"><img class="brand-logo" src="/public/logo-192.jpg" alt="${esc(s.academy_name)}" width="64" height="64"><span class="brand-text"><strong>${esc(s.academy_name)}</strong><small>Programming &amp; AI</small></span></div>
      <p class="muted">${esc(s.tagline)}</p>
      <p class="muted small">${esc(s.address_text)}</p>
    </div>
    <div>
      <h4>روابط سريعة</h4>
      <a href="/courses">الكورسات</a>
      <a href="/login">دخول الطلاب</a>
      <a href="/register">إنشاء حساب</a>
      <a href="/#how">طريقة الاشتراك</a>
    </div>
    <div>
      <h4>تواصل معنا</h4>
      <a href="mailto:${esc(s.support_email)}">${esc(s.support_email)}</a>
      <a href="https://wa.me/${waNumber(s) || '#'}" target="_blank" rel="noopener">واتساب</a>
      <p class="muted small">الدفع عبر إنستاباي أو فودافون كاش</p>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© ${year} ${esc(s.academy_name)} — جميع الحقوق محفوظة</span>
    <span class="muted small">صُنع بحب في مصر</span>
  </div>
</footer>
<div class="install-banner" id="installBanner" hidden>
  <img class="install-icon" src="/public/icon-192.png" alt="" width="44" height="44">
  <div class="install-copy">
    <strong id="installTitle">ثبّت المنصة على جهازك</strong>
    <span id="installText">افتحها من أيقونة على الشاشة، أسرع ومن غير متصفح.</span>
    <ol class="install-steps" id="installSteps" hidden></ol>
  </div>
  <div class="install-actions">
    <button type="button" class="btn btn-primary btn-sm" id="installBtn">تثبيت</button>
    <button type="button" class="btn btn-ghost btn-sm" id="installCopy" hidden>انسخ اللينك</button>
    <button type="button" class="install-close" id="installClose" aria-label="إغلاق">×</button>
  </div>
</div>
<script src="/public/app.js"></script>
<script src="/public/pwa.js?v=2" defer></script>
  ${String(s.assistant_enabled) === '0' ? '' : `
  ${waFab(s)}
  <button type="button" class="ai-fab" id="aiFab" aria-label="المساعد الذكي — اسألني"><span class="ai-fab-avatar">${robotAvatar('fab')}</span><span class="ai-fab-tip">اسألني</span><span class="ai-online" aria-hidden="true"></span></button>
  <section class="ai-panel" id="aiPanel" hidden>
    <header class="ai-head">
      <span class="ai-head-avatar">${robotAvatar('head')}</span>
      <strong>المساعد الذكي</strong>
      <button type="button" class="ai-close" id="aiClose" aria-label="إغلاق">×</button>
    </header>
    <div class="ai-body" id="aiBody">
      <div class="ai-msg bot">أهلاً بيك في ${esc(s.academy_name)} 👋 اسألني عن الكورسات، الأسعار، طرق الدفع، أو التواصل.</div>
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
  <script src="/public/assistant.js" defer></script>`}
</body>
</html>`;
}

function emptyState(icon, title, text, action = '') {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}

module.exports = { waNumber, waFab,  esc, money, fmtDate, videoEmbed, statusBadge, flash, layout, emptyState, icon };
