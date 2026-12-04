'use strict';

const { esc, money, fmtDate, videoEmbed, statusBadge, flash, layout, emptyState, icon, waNumber } = require('./ui');
const video = require('./video');
const { KIDS } = require('./kids-content');

/* Protected player: direct file URLs are proxied through a signed, expiring
   link tied to the student, and the account name is watermarked on the video. */
function videoPlayer(lesson, user) {
  if (!lesson.video_url) return videoEmbed('', lesson.title);
  const mark = `<div class="video-mark">${esc(user.name)} • ${esc(user.email)}</div>`;
  if (!video.isFile(lesson.video_url)) {
    return `<div class="video-guard" oncontextmenu="return false">
      ${videoEmbed(lesson.video_url, lesson.title)}
      ${mark}
    </div>`;
  }
  const { exp, t } = video.sign(user.id, lesson.id);
  return `<div class="video-guard" oncontextmenu="return false">
    <div class="video-frame">
      <video controls controlsList="nodownload noplaybackrate" disablePictureInPicture playsinline preload="metadata" src="/stream/${lesson.id}?e=${exp}&amp;t=${t}"></video>
    </div>
    ${mark}
  </div>`;
}

function courseCard(c, opts = {}) {
  return `<article class="course-card">
    <a class="course-cover cover-${esc(c.cover_color)}" href="/courses/${c.id}">
      <span class="cover-emoji">${esc(c.cover_emoji)}</span>
      <span class="cover-badge">${esc(c.level)}</span>
    </a>
    <div class="course-body">
      <h3><a href="/courses/${c.id}">${esc(c.title)}</a></h3>
      <p class="course-summary">${esc(c.summary)}</p>
      ${c.supervisor ? `<p class="supervisor-line">${icon('grad', 14)} إشراف: ${esc(String(c.supervisor).split('،')[0])}</p>` : ''}
      <div class="course-meta">
        <span>${c.lesson_count} درس</span>
        ${c.duration_hours ? `<span>${esc(c.duration_hours)}</span>` : ''}
        <span>${esc(c.level)}</span>
      </div>
      <div class="course-foot">
        <div class="price">${money(c.price)}${c.old_price > c.price ? `<s>${money(c.old_price)}</s>` : ''}</div>
        <a class="btn btn-primary btn-sm" href="${opts.href || `/courses/${c.id}`}">${opts.cta || 'التفاصيل'}</a>
      </div>
    </div>
  </article>`;
}


/* سلايدر الصور — الصور بتيجي من لوحة التحكم، وكل صورة بتتعرض بمقاس الإطار
   نفسه (object-fit: cover) فمهما كان مقاس الصورة الأصلي مبتتشوهش. */
function homeSlider(slides) {
  const list = (slides || []).filter((s) => s && s.id);
  if (!list.length) return '';
  const items = list.map((s, i) => `
      <figure class="slide${i === 0 ? ' is-active' : ''}" data-slide="${i}">
        <img src="/slides/${s.id}/image" alt="${esc(s.title || 'صورة')}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
        ${(s.title || s.subtitle || s.link_url) ? `<figcaption class="slide-caption">
          ${s.title ? `<strong>${esc(s.title)}</strong>` : ''}
          ${s.subtitle ? `<span>${esc(s.subtitle)}</span>` : ''}
          ${s.link_url ? `<a class="btn btn-primary btn-sm slide-cta" href="${esc(s.link_url)}">اعرف أكثر</a>` : ''}
        </figcaption>` : ''}
      </figure>`).join('');
  const many = list.length > 1;
  return `<section class="slider-wrap" aria-label="صور الأكاديمية">
    <div class="container">
      <div class="slider" id="homeSlider" data-count="${list.length}">
        <div class="slider-track">${items}</div>
        ${many ? `<button class="slider-nav prev" type="button" aria-label="السابق">‹</button>
        <button class="slider-nav next" type="button" aria-label="التالي">›</button>
        <div class="slider-dots" role="tablist">
          ${list.map((s, i) => `<button type="button" class="slider-dot${i === 0 ? ' is-active' : ''}" data-goto="${i}" aria-label="صورة ${i + 1}"></button>`).join('')}
        </div>` : ''}
      </div>
    </div>
  </section>`;
}

function homePage({ settings, courses, stats, user, req, slides }) {
  const cards = courses.map((c) => courseCard(c)).join('');
  return layout({
    title: settings.academy_name,
    settings,
    user,
    active: 'home',
    body: `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="pill">${esc(settings.announcement)}</span>
          <h1>${esc(settings.hero_title)}</h1>
          <p>${esc(settings.hero_text)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/courses">تصفح الكورسات</a>
            <a class="btn btn-ghost btn-lg" href="/register">إنشاء حساب مجاني</a>
          </div>
          <div class="hero-stats">
            <div><strong>${stats.students}</strong><span>طالب مسجل</span></div>
            <div><strong>${stats.courses}</strong><span>كورس متاح</span></div>
            <div><strong>${stats.lessons}</strong><span>درس مصور</span></div>
          </div>
        </div>
        <div class="hero-art">
          <div class="hero-card">
            <div class="hero-card-top"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>
            <div class="hero-code">
              <p><span class="c-key">def</span> <span class="c-fn">start_learning</span>():</p>
              <p class="indent">course = <span class="c-str">"python_basics"</span></p>
              <p class="indent"><span class="c-key">while</span> <span class="c-fn">not</span> graduated:</p>
              <p class="indent2">practice()</p>
              <p class="indent2">ask_teacher()</p>
              <p class="indent"><span class="c-key">return</span> <span class="c-str">"junior_developer"</span></p>
            </div>
            <div class="hero-float">✅ فيديوهات مفتوحة بعد تأكيد الدفع</div>
          </div>
        </div>
      </div>
    </section>

    ${homeSlider(slides)}

    <section class="section" id="courses">
      <div class="container">
        <div class="section-head">
          <div><span class="eyebrow">الكورسات</span><h2>ابدأ من الكورس اللي يناسبك</h2></div>
          <a class="link-more" href="/courses">كل الكورسات ←</a>
        </div>
        <div class="course-grid">${cards}</div>
      </div>
    </section>

    <section class="section section-alt" id="why">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">ليه تكنو سوفت</span><h2>تعلّم بطريقة تفرق معاك</h2></div></div>
        <div class="features">
          <div class="feature"><span>🎯</span><h3>شرح عملي خطوة بخطوة</h3><p>كل مفهوم بنطبقه على مثال حقيقي، وكل درس فيه تمارين تقيس فهمك.</p></div>
          <div class="feature"><span>👨‍🏫</span><h3>متابعة من المهندسين المدربين</h3><p>تقدر تسأل في أي وقت، وبنراجع شغلك ونوجهك للتحسين.</p></div>
          <div class="feature"><span>🔒</span><h3>محتوى محمي بحسابك</h3><p>الفيديوهات بتتفتح على حسابك بعد تأكيد السداد، ومحدش يقدر يشيرها.</p></div>
          <div class="feature"><span>💳</span><h3>دفع سهل محلي</h3><p>إنستاباي أو فودافون كاش، وبتأكيد يدوي سريع من الإدارة.</p></div>
        </div>
      </div>
    </section>

    <section class="section" id="how">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">طريقة الاشتراك</span><h2>٣ خطوات وتبدأ</h2></div></div>
        <div class="steps">
          <div class="step"><span class="step-num">1</span><h3>أنشئ حسابك</h3><p>سجّل بالاسم والإيميل ورقم الموبايل، واختار الكورس اللي عايزه.</p></div>
          <div class="step"><span class="step-num">2</span><h3>حوّل المبلغ</h3><p>حوّل على إنستاباي أو فودافون كاش، وابعت رقم العملية من صفحة الكورس.</p></div>
          <div class="step"><span class="step-num">3</span><h3>افتح الفيديوهات</h3><p>بمجرد ما الإدارة تأكد السداد، الكورس بيتفتح على حسابك فورًا.</p></div>
        </div>
      </div>
    </section>

    <section class="cta-band">
      <div class="container cta-inner">
        <div><h2>جاهز تبدأ؟</h2><p>سجّل حسابك دلوقتي واختار أول كورس ليك.</p></div>
        <a class="btn btn-light btn-lg" href="/register">إنشاء حساب</a>
      </div>
    </section>

    ${flash(req)}
    ${(slides && slides.length) ? '<script src="/public/slider.js?v=2" defer></script>' : ''}
    `
  });
}

function coursesPage({ settings, courses, user, req, q }) {
  const cards = courses.length
    ? courses.map((c) => courseCard(c)).join('')
    : emptyState(icon('search', 30), 'مفيش كورسات مطابقة', 'جرّب كلمة بحث تانية أو تصفح كل الكورسات.', '<a class="btn btn-primary" href="/courses">كل الكورسات</a>');
  return layout({
    title: 'الكورسات',
    settings,
    user,
    active: 'courses',
    body: `
    <section class="page-head">
      <div class="container">
        <span class="eyebrow">الكورسات</span>
        <h1>كل كورسات ${esc(settings.academy_short)}</h1>
        <p class="muted">اختار الكورس، سجّل، وابدأ التعلم من أي مكان.</p>
        <form class="search-form" method="get" action="/courses">
          <input type="search" name="q" value="${esc(q || '')}" placeholder="ابحث عن كورس...">
          <button class="btn btn-primary" type="submit">بحث</button>
        </form>
      </div>
    </section>
    <section class="section">
      <div class="container">
        ${flash(req)}
        <div class="course-grid">${cards}</div>
      </div>
    </section>`
  });
}

function coursePage({ settings, course, lessons, user, enrollment, payment, req }) {
  const isActive = enrollment && enrollment.status === 'active';
  const isFree = Number(course.price) <= 0;
  const contact = settings.contact_phone || '01099321173';
  const priceCard = isActive
    ? `<div class="buy-box">
         <div class="buy-state ok">✅ الكورس مفتوح على حسابك</div>
         <a class="btn btn-primary btn-block btn-lg" href="/learn/${course.id}">ابدأ المشاهدة</a>
       </div>`
    : enrollment && enrollment.status === 'pending'
      ? `<div class="buy-box">
           <div class="buy-state warn">⏳ في انتظار تأكيد السداد</div>
           <p class="muted small">هنراجع التحويل ونفتح الكورس على حسابك في أقرب وقت.</p>
           <a class="btn btn-ghost btn-block" href="/pay/${course.id}">تفاصيل الدفع</a>
         </div>`
      : isFree
        ? `<div class="buy-box">
           <div class="buy-price free">مجاني</div>
           <ul class="buy-list">
             <li><span class="tick">${icon('check', 15)}</span> وصول كامل لكل الدروس</li>
             <li><span class="tick">${icon('check', 15)}</span> بدون أي دفع</li>
             <li><span class="tick">${icon('check', 15)}</span> شهادة إتمام</li>
           </ul>
           <p class="muted small center free-line">كورس مجاني بالكامل • للاستفسار: <a href="tel:${esc(contact)}" dir="ltr">${esc(contact)}</a></p>
           ${user ? `<form method="post" action="/enroll/${course.id}"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-primary btn-block btn-lg" type="submit">سجّل مجاناً</button></form>` : `<a class="btn btn-primary btn-block btn-lg" href="/register?course=${course.id}">سجّل مجاناً</a>`}
         </div>`
        : `<div class="buy-box">
           <div class="buy-price">${money(course.price)}${course.old_price > course.price ? `<s>${money(course.old_price)}</s>` : ''}</div>
           <ul class="buy-list">
             <li><span class="tick">${icon('check', 15)}</span> وصول كامل لكل الدروس</li>
             <li><span class="tick">${icon('check', 15)}</span> متابعة من المهندسين المدربين</li>
             <li><span class="tick">${icon('check', 15)}</span> شهادة إتمام</li>
             <li><span class="tick">${icon('check', 15)}</span> وصول لمدة غير محدودة</li>
           </ul>
           ${user ? `<a class="btn btn-primary btn-block btn-lg" href="/pay/${course.id}">اشترك في الكورس</a>` : `<a class="btn btn-primary btn-block btn-lg" href="/register?course=${course.id}">سجّل واشترك</a>`}
           <p class="muted small center">الدفع عبر إنستاباي أو فودافون كاش</p>
         </div>`;

  const lessonRows = lessons
    .map(
      (l, i) => `<li class="lesson-row ${l.is_free ? 'is-free' : ''}">
        <span class="lesson-index">${l.is_free ? icon('play', 15) : i + 1}</span>
        <div class="lesson-info">
          <strong>${esc(l.title)}</strong>
          <span class="muted small">${l.duration_min ? l.duration_min + ' دقيقة' : ''} ${l.is_free ? ' • معاينة مجانية' : ''}</span>
        </div>
        ${l.is_free ? `<a class="btn btn-quiet btn-sm" href="/preview/${l.id}">معاينة</a>` : isActive ? `<a class="btn btn-quiet btn-sm" href="/learn/${course.id}/${l.id}">مشاهدة</a>` : `<span class="lock" title="مقفول">${icon('lock', 17)}</span>`}
      </li>`
    )
    .join('');

  return layout({
    title: course.title,
    settings,
    user,
    active: 'courses',
    body: `
    <section class="course-hero cover-${esc(course.cover_color)}">
      <div class="container course-hero-inner">
        <div class="course-hero-copy">
          <a class="crumb" href="/courses">← كل الكورسات</a>
          <h1>${esc(course.title)}</h1>
          <p>${esc(course.summary)}</p>
          ${isFree ? `<p class="free-note">كورس مجاني • للتواصل والاستفسار: <a href="tel:${esc(contact)}" dir="ltr">${esc(contact)}</a></p>` : ''}
          ${course.supervisor ? `<p class="supervisor-note">تحت إشراف ${esc(course.supervisor)}</p>` : ''}
          <div class="course-hero-meta">
            <span>${icon('grad')} ${esc(course.level)}</span>
            <span>${icon('video')} ${lessons.length} درس</span>
            ${course.duration_hours ? `<span>${icon('clock')} ${esc(course.duration_hours)}</span>` : ''}
            <span>${icon('globe')} شرح بالعربي</span>
          </div>
        </div>
        <div class="course-hero-icon">${esc(course.cover_emoji)}</div>
      </div>
    </section>

    <section class="section">
      <div class="container course-layout">
        <div class="course-main">
          ${flash(req)}
          <div class="panel">
            <h2>عن الكورس</h2>
            <p class="prose">${esc(course.description).replace(/\n/g, '<br>')}</p>
          </div>
          <div class="panel">
            <div class="panel-head"><h2>محتوى الكورس</h2><span class="muted small">${lessons.length} درس</span></div>
            <ul class="lesson-list">${lessonRows || '<li class="muted">الدروس هتتضاف قريب</li>'}</ul>
          </div>
        </div>
        <aside class="course-side">
          ${priceCard}
          <div class="panel small-panel">
            <h3>محتاج مساعدة؟</h3>
            <p class="muted small">كلّمنا على واتساب أو ابعت إيميل وهنرد عليك.</p>
            <a class="btn btn-ghost btn-block btn-sm" href="https://wa.me/${waNumber(settings)}" target="_blank" rel="noopener">واتساب الأكاديمية</a>
          </div>
        </aside>
      </div>
    </section>`
  });
}

function previewPage({ settings, lesson, course, user }) {
  return layout({
    title: lesson.title,
    settings,
    user,
    active: 'courses',
    body: `
    <section class="section">
      <div class="container narrow">
        <a class="crumb" href="/courses/${course.id}">← ${esc(course.title)}</a>
        <h1 class="page-title">${esc(lesson.title)}</h1>
        <p class="muted">معاينة مجانية</p>
        ${videoEmbed(lesson.video_url, lesson.title)}
        ${lesson.description ? `<div class="panel"><p class="prose">${esc(lesson.description)}</p></div>` : ''}
        <div class="panel center-panel">
          <h3>عايز تكمل الكورس؟</h3>
          <p class="muted">اشترك وافتح كل الدروس على حسابك.</p>
          <a class="btn btn-primary" href="/courses/${course.id}">تفاصيل الكورس</a>
        </div>
      </div>
    </section>`
  });
}

function authPage({ settings, mode, user, req, courseId }) {
  const isLogin = mode === 'login';
  return layout({
    title: isLogin ? 'دخول' : 'إنشاء حساب',
    settings,
    user,
    body: `
    <section class="auth-wrap">
      <div class="auth-card">
        <div class="auth-head">
          <img class="brand-logo lg" src="/public/logo-192.jpg" alt="Tecno Soft" width="76" height="76">
          <h1>${isLogin ? 'أهلاً بيك تاني 👋' : 'اعمل حسابك في دقيقة'}</h1>
          <p class="muted">${isLogin ? 'ادخل على حسابك وكمّل الكورسات اللي بدأتها.' : 'سجّل بياناتك واختار كورسك وابدأ التعلم.'}</p>
        </div>
        ${flash(req)}
        <form method="post" action="${isLogin ? '/login' : '/register'}" class="form">
          <input type="hidden" name="_csrf" value="${esc(user ? user.csrf : req.csrf)}">
          ${courseId ? `<input type="hidden" name="course" value="${esc(courseId)}">` : ''}
          ${isLogin ? '' : `<label>الاسم بالكامل<input type="text" name="name" required placeholder="مثال: أحمد محمد"></label>`}
          <label>البريد الإلكتروني<input type="email" name="email" required placeholder="you@example.com" dir="ltr"></label>
          ${isLogin ? '' : `<label>رقم الموبايل<input type="tel" name="phone" required placeholder="01xxxxxxxxx" dir="ltr"></label>`}
          <label>كلمة المرور<input type="password" name="password" required minlength="6" placeholder="6 أحرف على الأقل"></label>
          <button class="btn btn-primary btn-block btn-lg" type="submit">${isLogin ? 'دخول' : 'إنشاء الحساب'}</button>
        </form>
        <p class="auth-switch">${isLogin ? 'معندكش حساب؟' : 'عندك حساب بالفعل؟'} <a href="${isLogin ? '/register' : '/login'}">${isLogin ? 'أنشئ حساب' : 'ادخل'}</a></p>
      </div>
    </section>`
  });
}

function dashboardPage({ settings, user, req, courses, stats, payments }) {
  const cards = courses.length
    ? courses
        .map((c) => {
          const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
          return `<article class="my-course">
            <div class="my-course-cover cover-${esc(c.cover_color)}">${esc(c.cover_emoji)}</div>
            <div class="my-course-body">
              <h3>${esc(c.title)}</h3>
              <div class="progress"><span style="width:${pct}%"></span></div>
              <div class="my-course-meta"><span>${c.done} من ${c.total} درس</span><span>${pct}%</span></div>
              <a class="btn btn-primary btn-sm" href="/learn/${c.id}">${pct > 0 ? 'كمّل التعلم' : 'ابدأ الآن'}</a>
            </div>
          </article>`;
        })
        .join('')
    : emptyState(icon('book', 30), 'لسه ماعندكش كورسات', 'تصفح الكورسات واشترك في اللي يناسبك.', '<a class="btn btn-primary" href="/courses">تصفح الكورسات</a>');

  const pending = payments.filter((p) => p.status === 'pending');
  const pendingNote = pending.length
    ? `<div class="flash flash-info">⏳ عندك ${pending.length} طلب دفع قيد المراجعة. هنفتح الكورس بعد التأكيد.</div>`
    : '';

  return layout({
    title: 'لوحتي',
    settings,
    user,
    body: `
    <section class="dash-head">
      <div class="container">
        <div>
          <span class="eyebrow">لوحة الطالب</span>
          <h1>أهلاً ${esc(user.name)}</h1>
          <p class="muted">كمّل من حيث ما وقفت.</p>
        </div>
        <div class="dash-stats">
          <div class="mini-stat"><strong>${stats.courses}</strong><span>كورس</span></div>
          <div class="mini-stat"><strong>${stats.lessons}</strong><span>درس مكتمل</span></div>
          <div class="mini-stat"><strong>${stats.certificates}</strong><span>شهادة</span></div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        ${flash(req)}
        ${pendingNote}
        <h2 class="block-title">كورساتي</h2>
        <div class="my-courses">${cards}</div>
        <div class="dash-links">
          <a class="btn btn-ghost" href="/account">بيانات حسابي</a>
          <a class="btn btn-ghost" href="/courses">تصفح كورسات جديدة</a>
        </div>
      </div>
    </section>`
  });
}

function learnPage({ settings, user, course, lessons, current, completedIds, enrollment, req }) {
  const idx = lessons.findIndex((l) => l.id === current.id);
  const prev = idx > 0 ? lessons[idx - 1] : null;
  const next = idx < lessons.length - 1 ? lessons[idx + 1] : null;
  const done = completedIds.has(current.id);
  const pct = lessons.length ? Math.round((completedIds.size / lessons.length) * 100) : 0;

  const sidebar = lessons
    .map(
      (l, i) => `<a class="side-lesson ${l.id === current.id ? 'is-current' : ''} ${completedIds.has(l.id) ? 'is-done' : ''}" href="/learn/${course.id}/${l.id}">
        <span class="side-check">${completedIds.has(l.id) ? '✓' : i + 1}</span>
        <span class="side-title">${esc(l.title)}</span>
        <span class="side-dur">${l.duration_min ? l.duration_min + 'د' : ''}</span>
      </a>`
    )
    .join('');

  return layout({
    title: current.title,
    settings,
    user,
    bodyClass: 'learn-body',
    body: `
    <div class="learn-bar">
      <div class="container learn-bar-inner">
        <a class="crumb light" href="/dashboard">← لوحتي</a>
        <span class="learn-course">${esc(course.cover_emoji)} ${esc(course.title)}</span>
        <div class="learn-progress"><div class="progress"><span style="width:${pct}%"></span></div><span>${pct}%</span></div>
      </div>
    </div>
    <div class="container learn-layout">
      <aside class="learn-side">
        <h3>محتوى الكورس</h3>
        <div class="side-list">${sidebar}</div>
      </aside>
      <section class="learn-main">
        ${flash(req)}
        ${videoPlayer(current, user)}
        <div class="learn-head">
          <div>
            <h1>${esc(current.title)}</h1>
            <p class="muted">${current.duration_min ? current.duration_min + ' دقيقة' : ''} • الدرس ${idx + 1} من ${lessons.length}</p>
          </div>
          <form method="post" action="/learn/${course.id}/${current.id}/complete" class="inline-form">
            <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
            <button class="btn ${done ? 'btn-quiet' : 'btn-primary'}" type="submit">${done ? '✓ تم إكماله' : 'علّم كمكتمل'}</button>
          </form>
        </div>
        ${current.description ? `<div class="panel"><p class="prose">${esc(current.description)}</p></div>` : ''}
        <div class="learn-nav">
          ${prev ? `<a class="btn btn-ghost" href="/learn/${course.id}/${prev.id}">→ الدرس السابق</a>` : '<span></span>'}
          ${next ? `<a class="btn btn-primary" href="/learn/${course.id}/${next.id}">الدرس التالي ←</a>` : `<a class="btn btn-primary" href="/dashboard">إنهاء الكورس</a>`}
        </div>
      </section>
    </div>`
  });
}

function payPage({ settings, user, course, enrollment, payments, req, selected }) {
  const method = selected || (payments[0] && payments[0].method) || 'instapay';
  const history = payments.length
    ? `<div class="panel"><h3>طلبات الدفع السابقة</h3><div class="table-wrap"><table class="table">
        <thead><tr><th>التاريخ</th><th>الطريقة</th><th>المبلغ</th><th>رقم العملية</th><th>الحالة</th></tr></thead>
        <tbody>${payments
          .map(
            (p) => `<tr><td>${fmtDate(p.created_at)}</td><td>${p.method === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}</td><td>${money(p.amount)}</td><td dir="ltr">${esc(p.reference)}</td><td>${statusBadge(p.status)}</td></tr>`
          )
          .join('')}</tbody></table></div></div>`
    : '';

  const pending = enrollment && enrollment.status === 'pending';
  return layout({
    title: `الدفع - ${course.title}`,
    settings,
    user,
    body: `
    <section class="page-head">
      <div class="container">
        <span class="eyebrow">إتمام الاشتراك</span>
        <h1>${esc(course.title)}</h1>
        <p class="muted">حوّل المبلغ وابعت رقم العملية، وهنفتحلك الكورس بعد التأكيد.</p>
      </div>
    </section>
    <section class="section">
      <div class="container pay-layout">
        <div class="pay-main">
          ${flash(req)}
          <div class="panel">
            <h2>١. حوّل المبلغ</h2>
            <p class="muted">المبلغ المطلوب: <strong class="big-price">${money(course.price)}</strong></p>
            <div class="pay-methods">
              <button type="button" class="pay-method ${method === 'instapay' ? 'is-active' : ''}" data-method="instapay" onclick="selectMethod('instapay')">
                <span class="pm-icon">${icon('card', 22)}</span><span><strong>إنستاباي</strong><small>تحويل فوري من تطبيق البنك</small></span>
              </button>
              <button type="button" class="pay-method ${method === 'vodafone' ? 'is-active' : ''}" data-method="vodafone" onclick="selectMethod('vodafone')">
                <span class="pm-icon">${icon('money', 22)}</span><span><strong>فودافون كاش</strong><small>تحويل من محفظة الموبايل</small></span>
              </button>
            </div>
            <div class="pay-target" id="target-instapay" ${method === 'instapay' ? '' : 'hidden'}>
              <span class="muted small">عنوان إنستاباي</span>
              <div class="copy-row"><code dir="ltr">${esc(settings.instapay_address)}</code><button type="button" class="btn btn-quiet btn-sm" onclick="copyText('${esc(settings.instapay_address)}', this)">نسخ</button></div>
            </div>
            <div class="pay-target" id="target-vodafone" ${method === 'vodafone' ? '' : 'hidden'}>
              <span class="muted small">رقم فودافون كاش</span>
              <div class="copy-row"><code dir="ltr">${esc(settings.vodafone_number)}</code><button type="button" class="btn btn-quiet btn-sm" onclick="copyText('${esc(settings.vodafone_number)}', this)">نسخ</button></div>
            </div>
            <p class="muted small">${esc(settings.payment_note)}</p>
          </div>

          <div class="panel">
            <h2>٢. ابعت بيانات التحويل</h2>
            ${pending ? `<div class="flash flash-info">عندك طلب قيد المراجعة لنفس الكورس. لو حوّلت تاني ابعت البيانات وهنراجعها.</div>` : ''}
            <form method="post" action="/pay/${course.id}" class="form">
              <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
              <div class="form-row">
                <label>طريقة الدفع
                  <select name="method" id="method-select">
                    <option value="instapay" ${method === 'instapay' ? 'selected' : ''}>إنستاباي</option>
                    <option value="vodafone" ${method === 'vodafone' ? 'selected' : ''}>فودافون كاش</option>
                  </select>
                </label>
                <label>المبلغ المحوّل
                  <input type="number" name="amount" value="${course.price}" min="1" required>
                </label>
              </div>
              <label>رقم العملية / المرجع
                <input type="text" name="reference" required placeholder="مثال: 123456789" dir="ltr">
              </label>
              <label>رقم الموبايل اللي حوّلت منه
                <input type="tel" name="sender_phone" placeholder="01xxxxxxxxx" dir="ltr">
              </label>
              <label>ملاحظات (اختياري)
                <textarea name="note" rows="3" placeholder="أي تفاصيل تساعدنا في المراجعة"></textarea>
              </label>
              <button class="btn btn-primary btn-block btn-lg" type="submit">إرسال طلب الدفع</button>
            </form>
          </div>
          ${history}
        </div>
        <aside class="pay-side">
          <div class="panel">
            <h3>ملخص الطلب</h3>
            <div class="summary-row"><span>الكورس</span><strong>${esc(course.title)}</strong></div>
            <div class="summary-row"><span>السعر</span><strong>${money(course.price)}</strong></div>
            <div class="summary-row"><span>الحالة</span><span>${enrollment ? statusBadge(enrollment.status) : '<span class="badge badge-muted">لم يبدأ</span>'}</span></div>
            <hr>
            <p class="muted small">لو محتاج مساعدة في التحويل كلّمنا على واتساب.</p>
            <a class="btn btn-ghost btn-block btn-sm" href="https://wa.me/${waNumber(settings)}" target="_blank" rel="noopener">واتساب الأكاديمية</a>
          </div>
        </aside>
      </div>
    </section>`
  });
}

function accountPage({ settings, user, req, profile, stats, payments }) {
  const rows = payments.length
    ? payments
        .map(
          (p) => `<tr><td>${fmtDate(p.created_at)}</td><td>${esc(p.course_title)}</td><td>${p.method === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}</td><td>${money(p.amount)}</td><td>${statusBadge(p.status)}</td></tr>`
        )
        .join('')
    : '';
  return layout({
    title: 'حسابي',
    settings,
    user,
    body: `
    <section class="page-head">
      <div class="container"><span class="eyebrow">الحساب</span><h1>بياناتي</h1></div>
    </section>
    <section class="section">
      <div class="container account-layout">
        <div class="panel">
          <h2>البيانات الشخصية</h2>
          ${flash(req)}
          <form method="post" action="/account" class="form">
            <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
            <label>الاسم<input type="text" name="name" value="${esc(profile.name)}" required></label>
            <label>البريد الإلكتروني<input type="email" value="${esc(profile.email)}" disabled dir="ltr"></label>
            <label>رقم الموبايل<input type="tel" name="phone" value="${esc(profile.phone)}" dir="ltr"></label>
            <button class="btn btn-primary" type="submit">حفظ التعديلات</button>
          </form>
          <hr>
          <h3>تغيير كلمة المرور</h3>
          <form method="post" action="/account/password" class="form">
            <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
            <label>كلمة المرور الحالية<input type="password" name="current" required></label>
            <label>كلمة المرور الجديدة<input type="password" name="next" required minlength="6"></label>
            <button class="btn btn-ghost" type="submit">تغيير كلمة المرور</button>
          </form>
        </div>
        <div class="panel">
          <h2>ملخص</h2>
          <div class="summary-row"><span>كورسات مفتوحة</span><strong>${stats.courses}</strong></div>
          <div class="summary-row"><span>دروس مكتملة</span><strong>${stats.lessons}</strong></div>
          <div class="summary-row"><span>طلبات دفع</span><strong>${payments.length}</strong></div>
          <hr>
          <h3>سجل المدفوعات</h3>
          ${rows ? `<div class="table-wrap"><table class="table"><thead><tr><th>التاريخ</th><th>الكورس</th><th>الطريقة</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">مفيش مدفوعات لسه.</p>'}
        </div>
      </div>
    </section>`
  });
}

function notFoundPage({ settings, user }) {
  return layout({
    title: 'الصفحة غير موجودة',
    settings,
    user,
    body: `<section class="section"><div class="container narrow center-panel">
      <div class="empty-state"><div class="empty-icon">${icon('info', 30)}</div><h3>الصفحة غير موجودة</h3><p>يمكن الرابط اتغير أو الصفحة اتشالت.</p><a class="btn btn-primary" href="/">الرئيسية</a></div>
    </div></section>`
  });
}

function inboxPage({ settings, user, req, rows, unread }) {
  const list = rows.length
    ? rows
        .map(
          (msg) => `<a class="inbox-item${msg.read_at ? '' : ' is-unread'}" href="/inbox/${msg.id}">
        <div class="inbox-item-main">
          <strong>${esc(msg.subject)}</strong>
          <p class="muted small">${esc(String(msg.body || '').slice(0, 120))}${String(msg.body || '').length > 120 ? '…' : ''}</p>
          <div class="inbox-meta">
            ${msg.course_title ? `<span class="chip">${esc(msg.course_title)}</span>` : ''}
            ${msg.file_count ? `<span class="chip">${msg.file_count} مرفق</span>` : ''}
            <span class="muted small">${fmtDate(msg.created_at, true)}</span>
          </div>
        </div>
        ${msg.read_at ? '' : '<span class="dot" aria-label="جديدة"></span>'}
      </a>`
        )
        .join('')
    : emptyState(icon('info', 30), 'صندوق الوارد فاضي', 'أي رسالة من الأكاديمية هتظهر هنا.', '<a class="btn btn-primary" href="/dashboard">لوحتي</a>');

  return layout({
    title: 'صندوق الوارد',
    settings,
    user,
    active: 'inbox',
    body: `
    <section class="dash-head">
      <div class="container">
        <div>
          <span class="eyebrow">الرسائل</span>
          <h1>صندوق الوارد</h1>
          <p class="muted">${unread ? `عندك ${unread} رسالة جديدة` : 'كل الرسايل اتقرأت'}</p>
        </div>
        <div class="dash-stats"><div class="mini-stat"><strong>${rows.length}</strong><span>رسالة</span></div><div class="mini-stat"><strong>${unread}</strong><span>جديدة</span></div></div>
      </div>
    </section>
    <section class="section"><div class="container narrow">${flash(req)}<div class="inbox-list">${list}</div></div></section>`
  });
}

function messagePage({ settings, user, req, message, files }) {
  const attachments = files.length
    ? `<div class="msg-files"><h3>المرفقات</h3>${files
        .map(
          (f) => `<a class="msg-file" href="/inbox/file/${f.id}" target="_blank" rel="noopener">${icon('info', 16)}
            <span>${esc(f.filename)}</span><span class="muted small">${Math.max(1, Math.round(f.byte_size / 1024))} ك.ب</span></a>`
        )
        .join('')}</div>`
    : '';

  return layout({
    title: message.subject,
    settings,
    user,
    active: 'inbox',
    body: `
    <section class="section"><div class="container narrow">
      ${flash(req)}
      <a class="back-link" href="/inbox">→ رجوع للوارد</a>
      <article class="panel msg-view">
        <h1>${esc(message.subject)}</h1>
        <div class="msg-meta muted small">
          <span>${fmtDate(message.created_at, true)}</span>
          ${message.course_title ? `<span class="chip">${esc(message.course_title)}</span>` : ''}
        </div>
        <div class="msg-body">${esc(message.body)}</div>
        ${attachments}
      </article>
    </div></section>`
  });
}

/* ===== تبويب الحضانة التكنولوجية الذكية AI Kids ===== */

function kidsSlider(slides) {
  const list = (slides || []).filter((s) => s && s.id);
  if (!list.length) return '';
  const items = list.map((s, i) => `
      <figure class="slide${i === 0 ? ' is-active' : ''}" data-slide="${i}">
        <img src="/slides/${s.id}/image" alt="${esc(s.title || 'صورة')}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
        ${(s.title || s.subtitle || s.link_url) ? `<figcaption class="slide-caption">
          ${s.title ? `<strong>${esc(s.title)}</strong>` : ''}
          ${s.subtitle ? `<span>${esc(s.subtitle)}</span>` : ''}
          ${s.link_url ? `<a class="btn btn-primary btn-sm slide-cta" href="${esc(s.link_url)}">اعرف أكثر</a>` : ''}
        </figcaption>` : ''}
      </figure>`).join('');
  const many = list.length > 1;
  return `<section class="slider-wrap kids-slider-wrap" aria-label="صور الحضانة">
    <div class="container">
      <div class="slider kids" id="kidsSlider" data-count="${list.length}">
        <div class="slider-track">${items}</div>
        ${many ? `<button class="slider-nav prev" type="button" aria-label="السابق">‹</button>
        <button class="slider-nav next" type="button" aria-label="التالي">›</button>
        <div class="slider-dots" role="tablist">
          ${list.map((s, i) => `<button type="button" class="slider-dot${i === 0 ? ' is-active' : ''}" data-goto="${i}" aria-label="صورة ${i + 1}"></button>`).join('')}
        </div>` : ''}
      </div>
    </div>
  </section>`;
}

function kidsVideos(videos) {
  const list = (videos || []).filter((v) => v && v.url);
  if (!list.length) {
    return `<div class="kv-empty">
      <span>🎬</span>
      <p>فيديو AI Kids هيتضاف قريب — يمكن إضافته من لوحة التحكم.</p>
    </div>`;
  }
  const tabs = list.map((v, i) =>
    `<button type="button" class="kv-tab${i === 0 ? ' is-active' : ''}" data-vi="${i}" role="tab" aria-selected="${i === 0 ? 'true' : 'false'}">${esc(v.title || ('فيديو ' + (i + 1)))}</button>`
  ).join('');
  const panes = list.map((v, i) =>
    `<div class="kv-pane${i === 0 ? ' is-active' : ''}" data-pane="${i}" role="tabpanel" data-embed="${esc(videoEmbed(v.url, v.title || 'فيديو'))}">
      ${i === 0 ? videoEmbed(v.url, v.title || 'فيديو') : ''}
    </div>`
  ).join('');
  return `<div class="kids-videos">
    ${list.length > 1 ? `<div class="kv-tabs" role="tablist">${tabs}</div>` : ''}
    <div class="kv-stage">${panes}</div>
  </div>`;
}

function kidsPage({ settings, user, req, slides, videos }) {
  const s = settings;
  const K = KIDS;
  const wa = waNumber(s);
  const faq = K.faq.map((f) => ({ q: f.q, a: f.a === 'ADDRESS' ? (s.address_text || 'يُعلن قريباً') : f.a }));
  const hasSlides = (slides || []).length > 0;
  const hasVideos = (videos || []).length > 0;

  const hero = `
    <section class="kids-hero">
      <div class="container kids-hero-inner">
        <div class="kids-hero-copy">
          <span class="pill">${esc(K.program_en)} — ${esc(K.tagline)}</span>
          <h1>${esc(K.title)}</h1>
          <p class="kids-lead">${esc(K.about_short)}</p>
          <div class="kids-badges">
            ${K.badges.map((b) => `<span class="kids-badge">${esc(b)}</span>`).join('')}
          </div>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/kids/register">سجّل طفلك</a>
            ${wa ? `<a class="btn btn-ghost btn-lg" href="https://wa.me/${wa}" target="_blank" rel="noopener">كلّمنا واتساب</a>` : ''}
          </div>
          <p class="kids-supervisor">${esc(K.supervisor)}</p>
        </div>
        <div class="kids-hero-art" aria-hidden="true">
          <div class="kids-art-card">
            <svg viewBox="0 0 120 120" width="120" height="120" fill="none">
              <circle cx="60" cy="16" r="6" fill="#7dd3fc"/>
              <rect x="57" y="20" width="6" height="10" rx="3" fill="#7dd3fc"/>
              <rect x="16" y="32" width="88" height="70" rx="26" fill="#eaf4ff" stroke="#bcd9ff" stroke-width="3"/>
              <rect x="30" y="50" width="60" height="34" rx="16" fill="#0b3f8f"/>
              <circle cx="48" cy="67" r="7" fill="#7dd3fc"/>
              <circle cx="72" cy="67" r="7" fill="#7dd3fc"/>
              <path d="M50 90c3 5 17 5 20 0" stroke="#0b3f8f" stroke-width="4" stroke-linecap="round"/>
              <rect x="6" y="52" width="12" height="26" rx="6" fill="#9fd0ff"/>
              <rect x="102" y="52" width="12" height="26" rx="6" fill="#9fd0ff"/>
            </svg>
          </div>
          <div class="kids-art-dot kids-art-dot-1"></div>
          <div class="kids-art-dot kids-art-dot-2"></div>
        </div>
      </div>
    </section>`;

  const videoSection = `
    <section class="section" id="kids-video">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">فيديو</span><h2>شوف AI Kids بنفسك</h2></div></div>
        ${kidsVideos(videos)}
        ${hasVideos ? '<p class="kids-note">تقدر تبدّل بين الفيديوهات من التابات فوق.</p>' : ''}
      </div>
    </section>`;

  const aboutSection = `
    <section class="section section-alt" id="kids-about">
      <div class="container narrow">
        <div class="section-head center"><div><span class="eyebrow">نبذة</span><h2>حضانة مختلفة</h2></div></div>
        <p class="kids-paragraph">${esc(K.about_long)}</p>
      </div>
    </section>`;

  const philosophySection = `
    <section class="section" id="kids-philosophy">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">فلسفتنا</span><h2>إزاي بنعلّم</h2></div></div>
        <div class="kids-philosophy">
          ${K.philosophy.map((line, i) => `<div class="kids-quote"><span class="kids-quote-num">${i + 1}</span><p>${esc(line)}</p></div>`).join('')}
        </div>
      </div>
    </section>`;

  const groupsSection = `
    <section class="section section-alt" id="kids-groups">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">الفئات العمرية</span><h2>فئتان، ولكل واحدة عالمها</h2></div></div>
        <div class="kids-groups">
          ${K.age_groups.map((g) => `
            <article class="kids-group-card">
              <div class="kids-group-head">
                <h3>${esc(g.name)}</h3>
                <span class="kids-age">${esc(g.age)}</span>
              </div>
              <ul class="kids-list">
                ${g.features.map((f) => `<li><span class="kids-tick">✓</span>${esc(f)}</li>`).join('')}
              </ul>
            </article>`).join('')}
        </div>
      </div>
    </section>`;

  const excellenceSection = `
    <section class="section" id="kids-excellence">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">نقاط التفوق</span><h2>إيه اللي يميّزنا</h2></div></div>
        <div class="features kids-features">
          ${K.excellence.map((x) => `<div class="feature"><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p></div>`).join('')}
        </div>
      </div>
    </section>`;

  const aiSection = `
    <section class="section" id="kids-ai">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">ذكاء اصطناعي</span><h2>${esc(K.ai.title)}</h2></div></div>
        <p class="kids-note center">${esc(K.ai.intro)}</p>
        <div class="kids-ai-grid">
          ${K.ai.points.map((p) => `<div class="kids-ai-card"><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></div>`).join('')}
        </div>
      </div>
    </section>`;

  const methodologySection = `
    <section class="section section-alt" id="kids-method">
      <div class="container narrow">
        <div class="section-head center"><div><span class="eyebrow">المنهجية</span><h2>طريقة التنفيذ</h2></div></div>
        <ol class="kids-ordered">
          ${K.methodology.map((m) => `<li>${esc(m)}</li>`).join('')}
        </ol>
      </div>
    </section>`;

  const daySection = `
    <section class="section" id="kids-day">
      <div class="container narrow">
        <div class="section-head center"><div><span class="eyebrow">اليوم الدراسي</span><h2>يوم الطفل معانا</h2></div></div>
        <div class="kids-timeline">
          ${K.daily.map((d, i) => `<div class="kids-tl-item"><span class="kids-tl-dot">${i + 1}</span><p>${esc(d)}</p></div>`).join('')}
        </div>
        <p class="kids-note center">${esc(K.daily_note)}</p>
      </div>
    </section>`;

  const outcomesSection = `
    <section class="section section-alt" id="kids-outcomes">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">المخرجات</span><h2>الطفل يخرج بإيه</h2></div></div>
        <ul class="kids-outcomes">
          ${K.outcomes.map((o) => `<li><span class="kids-tick">✓</span>${esc(o)}</li>`).join('')}
        </ul>
      </div>
    </section>`;

  const safetySection = `
    <section class="section" id="kids-safety">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">الأمان</span><h2>بيئة آمنة أولاً</h2></div></div>
        <div class="kids-safety">
          ${K.safety.map((line) => `<div class="kids-safety-item"><span>🛡️</span><p>${esc(line)}</p></div>`).join('')}
        </div>
      </div>
    </section>`;

  const stepsSection = `
    <section class="section section-alt" id="kids-join">
      <div class="container">
        <div class="section-head center"><div><span class="eyebrow">التسجيل</span><h2>إزاي تسجل طفلك</h2></div></div>
        <div class="steps">
          ${K.steps.map((st, i) => `<div class="step"><span class="step-num">${i + 1}</span><p>${esc(st)}</p></div>`).join('')}
        </div>
      </div>
    </section>`;

  const faqSection = `
    <section class="section" id="kids-faq">
      <div class="container narrow">
        <div class="section-head center"><div><span class="eyebrow">أسئلة شائعة</span><h2>أسئلة أولياء الأمور</h2></div></div>
        <div class="kids-faq">
          ${faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
        </div>
      </div>
    </section>`;

  const ctaSection = `
    <section class="kids-cta">
      <div class="container kids-cta-inner">
        <div>
          <h2>جاهز تسجل طفلك في AI Kids؟</h2>
          <p>الأماكن محدودة، وسجل من المنصة في دقيقة.</p>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary btn-lg" href="/kids/register">سجّل طفلك</a>
          ${wa ? `<a class="btn btn-ghost btn-lg" href="https://wa.me/${wa}" target="_blank" rel="noopener">كلّمنا واتساب</a>` : ''}
        </div>
      </div>
    </section>`;

  return layout({
    title: K.short,
    settings: s,
    user,
    active: 'kids',
    body: `
    ${hero}
    ${videoSection}
    ${hasSlides ? kidsSlider(slides) : ''}
    ${aboutSection}
    ${philosophySection}
    ${groupsSection}
    ${excellenceSection}
    ${aiSection}
    ${methodologySection}
    ${daySection}
    ${outcomesSection}
    ${safetySection}
    ${stepsSection}
    ${faqSection}
    ${ctaSection}
    ${hasSlides ? '<script src="/public/slider.js?v=2" defer></script>' : ''}
    ${hasVideos ? '<script src="/public/kids-video.js" defer></script>' : ''}`
  });
}


function kidsRegisterPage({ settings, user, req }) {
  const K = KIDS;
  return layout({
    title: 'تسجيل طفل في الحضانة',
    settings,
    user,
    active: 'kids',
    body: `
    <section class="auth-wrap">
      <div class="auth-card">
        <div class="auth-head">
          <h1>سجّل طفلك في ${esc(K.short)}</h1>
          <p class="muted">املأ البيانات دي وهنتواصل معاك على رقم الموبايل لتأكيد التسجيل.</p>
        </div>
        ${flash(req)}
        <form method="post" action="/kids/register" class="form">
          <input type="hidden" name="_csrf" value="${esc(user ? user.csrf : req.csrf)}">
          <label>اسم الطفل<input type="text" name="child_name" required maxlength="120" placeholder="مثال: يوسف أحمد"></label>
          <label>سن الطفل
            <select name="child_age" required>
              <option value="">اختار السن</option>
              <option value="3">3 سنوات</option>
              <option value="4">4 سنوات</option>
              <option value="5">5 سنوات</option>
              <option value="6+">6 سنوات أو أكبر</option>
            </select>
          </label>
          <label>اسم ولي الأمر<input type="text" name="parent_name" required maxlength="120" placeholder="مثال: أحمد محمد"></label>
          <label>رقم الموبايل<input type="tel" name="phone" required maxlength="20" placeholder="01xxxxxxxxx" dir="ltr"></label>
          <label>البريد الإلكتروني (اختياري)<input type="email" name="email" maxlength="200" placeholder="you@example.com" dir="ltr"></label>
          <label>ملاحظات (اختياري)<textarea name="notes" rows="3" maxlength="1000" placeholder="أي حاجة تحب تعرفنا عليها عن الطفل"></textarea></label>
          <button class="btn btn-primary btn-block btn-lg" type="submit">إرسال طلب التسجيل</button>
        </form>
        <p class="auth-switch"><a href="/kids">رجوع لصفحة الحضانة</a></p>
      </div>
    </section>`
  });
}

module.exports = {
  videoPlayer,
  homePage,
  kidsPage,
  kidsRegisterPage,
  coursesPage,
  coursePage,
  previewPage,
  authPage,
  dashboardPage,
  learnPage,
  payPage,
  accountPage,
  inboxPage,
  messagePage,
  notFoundPage
};
