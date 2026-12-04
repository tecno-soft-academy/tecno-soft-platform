'use strict';

const { esc, money, fmtDate, statusBadge, flash, icon } = require('./ui');

function adminShell({ title, user, settings, active, body, req }) {
  const item = (href, label, key, badge = '') =>
    `<a href="${href}" class="side-link${active === key ? ' is-active' : ''}"><span>${label}</span>${badge}</a>`;
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | لوحة التحكم</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&family=Noto+Color+Emoji&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/public/styles.css">
<link rel="icon" type="image/png" href="/public/favicon.png">
</head>
<body class="admin-body">
<div class="admin-shell">
  <aside class="admin-side">
    <a class="brand" href="/admin">
      <img class="brand-logo" src="/public/logo-mark-128.png" alt="${esc(settings.academy_name)}" width="46" height="46">
      <span class="brand-text"><strong>${esc(settings.academy_short)}</strong><small>لوحة التحكم</small></span>
    </a>
    <nav class="side-nav">
      ${item('/admin', `${icon('chart')} نظرة عامة`, 'dashboard')}
      ${item('/admin/payments', `${icon('card')} المدفوعات`, 'payments', adminBadge(user.pendingCount))}
      ${item('/admin/students', `${icon('users')} الطلاب`, 'students')}
      ${item('/admin/courses', `${icon('book')} الكورسات`, 'courses')}
      ${item('/admin/messages', `${icon('mail')} الرسائل`, 'messages')}
      ${item('/admin/slider', `${icon('image')} سلايدر الصور`, 'slider')}
      ${item('/admin/kids', `${icon('image')} الحضانة AI Kids`, 'kids')}
      ${item('/admin/assistant', `${icon('mail')} المساعد الذكي`, 'assistant')}
      ${item('/admin/settings', `${icon('gear')} الإعدادات`, 'settings')}
    </nav>
    <div class="side-foot">
      <a class="side-link" href="/" target="_blank">${icon('globe')} عرض الموقع</a>
      <form method="post" action="/logout"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="side-link as-button" type="submit">${icon('logout')} خروج</button></form>
      <div class="side-user"><span class="avatar">${esc((user.name || 'A').slice(0, 1))}</span><div><strong>${esc(user.name)}</strong><small>مدير النظام</small></div></div>
    </div>
  </aside>
  <div class="admin-main">
    <header class="admin-top">
      <h1>${esc(title)}</h1>
      <div class="admin-top-actions">
        <a class="btn btn-ghost btn-sm" href="/" target="_blank">زيارة الموقع ↗</a>
      </div>
    </header>
    <div class="admin-content">${flash(req)}${body}</div>
  </div>
</div>
<script src="/public/app.js"></script>
</body>
</html>`;
}

function adminBadge(n) {
  return n ? `<span class="nav-badge">${n}</span>` : '';
}

function adminDashboard({ user, settings, req, stats, pendingPayments, recentStudents, topCourses }) {
  const payRows = pendingPayments.length
    ? pendingPayments
        .map(
          (p) => `<tr>
        <td><strong>${esc(p.student_name)}</strong><div class="muted small" dir="ltr">${esc(p.student_email)}</div></td>
        <td>${esc(p.course_title)}<div class="muted small">${p.method === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}</div></td>
        <td>${money(p.amount)}</td>
        <td dir="ltr">${esc(p.reference)}</td>
        <td class="nowrap">${fmtDate(p.created_at, true)}</td>
        <td class="actions">
          <form method="post" action="/admin/payments/${p.id}/approve" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-ok btn-sm" type="submit">تأكيد وفتح</button></form>
          <a class="btn btn-quiet btn-sm" href="/admin/payments">مراجعة</a>
        </td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="6" class="muted center">مفيش طلبات دفع قيد المراجعة</td></tr>`;

  const studentRows = recentStudents
    .map(
      (s) => `<tr><td><a href="/admin/students/${s.id}">${esc(s.name)}</a></td><td dir="ltr" class="small">${esc(s.email)}</td><td>${s.enrollments}</td></tr>`
    )
    .join('');

  const courseRows = topCourses
    .map(
      (c) => `<div class="rank-row"><span class="rank-emoji cover-${esc(c.cover_color)}">${esc(c.cover_emoji)}</span><div class="rank-body"><strong>${esc(c.title)}</strong><span class="muted small">${c.students} طالب • ${c.lessons} درس</span></div><span class="rank-price">${money(c.price)}</span></div>`
    )
    .join('');

  return adminShell({
    title: 'نظرة عامة',
    user,
    settings,
    req,
    active: 'dashboard',
    body: `
    <div class="stat-grid">
      <div class="stat-card"><span class="stat-icon">${icon('users', 22)}</span><div><strong>${stats.students}</strong><span>إجمالي الطلاب</span></div></div>
      <div class="stat-card"><span class="stat-icon">${icon('grad', 22)}</span><div><strong>${stats.activeEnrollments}</strong><span>اشتراك مفتوح</span></div></div>
      <div class="stat-card"><span class="stat-icon">${icon('clock', 22)}</span><div><strong>${stats.pendingPayments}</strong><span>طلب دفع معلق</span></div></div>
      <div class="stat-card"><span class="stat-icon">${icon('money', 22)}</span><div><strong>${money(stats.revenue)}</strong><span>إجمالي المحصل</span></div></div>
    </div>

    <div class="panel">
      <div class="panel-head"><h2>طلبات دفع بانتظار المراجعة</h2><a class="link-more" href="/admin/payments">كل المدفوعات ←</a></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>الطالب</th><th>الكورس / الطريقة</th><th>المبلغ</th><th>رقم العملية</th><th>التاريخ</th><th>إجراء</th></tr></thead>
        <tbody>${payRows}</tbody>
      </table></div>
    </div>

    <div class="admin-grid">
      <div class="panel">
        <div class="panel-head"><h2>الكورسات</h2><a class="link-more" href="/admin/courses">إدارة ←</a></div>
        <div class="rank-list">${courseRows}</div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>أحدث الطلاب</h2><a class="link-more" href="/admin/students">كل الطلاب ←</a></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>الاسم</th><th>الإيميل</th><th>كورسات</th></tr></thead>
          <tbody>${studentRows || '<tr><td colspan="3" class="muted center">مفيش طلاب لسه</td></tr>'}</tbody>
        </table></div>
      </div>
    </div>`
  });
}

function adminPayments({ user, settings, req, rows, tab, counts }) {
  const tabs = [
    ['pending', 'قيد المراجعة', counts.pending],
    ['approved', 'مؤكدة', counts.approved],
    ['rejected', 'مرفوضة', counts.rejected],
    ['all', 'الكل', counts.all]
  ]
    .map(([key, label, n]) => `<a class="tab${tab === key ? ' is-active' : ''}" href="/admin/payments?tab=${key}">${label} <span>${n}</span></a>`)
    .join('');

  const body = rows.length
    ? rows
        .map(
          (p) => `<tr>
        <td><strong>${esc(p.student_name)}</strong><div class="muted small" dir="ltr">${esc(p.student_email)}</div><div class="muted small" dir="ltr">${esc(p.sender_phone || '')}</div></td>
        <td><a href="/admin/students/${p.user_id}">${esc(p.course_title)}</a><div class="muted small">${p.method === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}</div></td>
        <td>${money(p.amount)}</td>
        <td dir="ltr">${esc(p.reference)}</td>
        <td>${fmtDate(p.created_at, true)}</td>
        <td>${statusBadge(p.status)}${p.admin_note ? `<div class="muted small">${esc(p.admin_note)}</div>` : ''}</td>
        <td class="actions">
          ${p.status === 'pending' ? `<form method="post" action="/admin/payments/${p.id}/approve" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-ok btn-sm" type="submit">تأكيد وفتح الكورس</button></form>` : ''}
          ${p.status !== 'rejected' ? `<form method="post" action="/admin/payments/${p.id}/reject" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="note" value="لم يتم العثور على التحويل"><button class="btn btn-quiet btn-sm" type="submit">رفض</button></form>` : ''}
        </td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="7" class="muted center">مفيش طلبات في القسم ده</td></tr>`;

  return adminShell({
    title: 'المدفوعات',
    user,
    settings,
    req,
    active: 'payments',
    body: `
    <div class="panel">
      <div class="tabs">${tabs}</div>
      <p class="muted small">راجع رقم العملية في كشف الحساب أو المحفظة، وبعد ما تتأكد اضغط "تأكيد وفتح الكورس" — الكورس هيتفتح للطالب فورًا.</p>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>الطالب</th><th>الكورس / الطريقة</th><th>المبلغ</th><th>رقم العملية</th><th>التاريخ</th><th>الحالة</th><th>إجراء</th></tr></thead>
        <tbody>${body}</tbody>
      </table></div>
    </div>`
  });
}

function adminStudents({ user, settings, req, rows, q }) {
  const body = rows.length
    ? rows
        .map(
          (s) => `<tr>
        <td><a href="/admin/students/${s.id}"><strong>${esc(s.name)}</strong></a></td>
        <td dir="ltr">${esc(s.email)}</td>
        <td dir="ltr">${esc(s.phone)}</td>
        <td>${s.enrollments}</td>
        <td>${fmtDate(s.created_at)}</td>
        <td>${s.active ? '<span class="badge badge-ok">نشط</span>' : '<span class="badge badge-bad">موقوف</span>'}</td>
        <td><a class="btn btn-quiet btn-sm" href="/admin/students/${s.id}">فتح</a></td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="7" class="muted center">مفيش طلاب مطابقين</td></tr>`;

  return adminShell({
    title: 'الطلاب',
    user,
    settings,
    req,
    active: 'students',
    body: `
    <div class="panel">
      <div class="panel-head">
        <h2>كل الطلاب (${rows.length})</h2>
        <form method="get" action="/admin/students" class="search-form sm"><input type="search" name="q" value="${esc(q || '')}" placeholder="بحث بالاسم أو الإيميل"><button class="btn btn-ghost btn-sm" type="submit">بحث</button></form>
      </div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>الاسم</th><th>الإيميل</th><th>الموبايل</th><th>كورسات</th><th>التسجيل</th><th>الحالة</th><th></th></tr></thead>
        <tbody>${body}</tbody>
      </table></div>
    </div>

    <div class="panel">
      <h2>إضافة طالب يدويًا</h2>
      <p class="muted small">مفيد لو الطالب حوّل ومش عارف يسجل، أو حابب تفتحله حساب على طول.</p>
      <form method="post" action="/admin/students" class="form form-grid">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label>الاسم<input type="text" name="name" required></label>
        <label>الإيميل<input type="email" name="email" required dir="ltr"></label>
        <label>الموبايل<input type="tel" name="phone" dir="ltr"></label>
        <label>كلمة المرور<input type="text" name="password" placeholder="اتركها فاضية لتوليدها" dir="ltr"></label>
        <div class="form-actions"><button class="btn btn-primary" type="submit">إضافة الطالب</button></div>
      </form>
    </div>`
  });
}

function adminStudent({ user, settings, req, student, enrollments, payments, courses }) {
  const enrRows = enrollments.length
    ? enrollments
        .map(
          (e) => `<tr>
        <td>${esc(e.course_title)}</td>
        <td>${statusBadge(e.status)}</td>
        <td>${fmtDate(e.updated_at)}</td>
        <td class="actions">
          ${e.status !== 'active' ? `<form method="post" action="/admin/students/${student.id}/grant" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="course_id" value="${e.course_id}"><input type="hidden" name="status" value="active"><button class="btn btn-ok btn-sm" type="submit">فتح</button></form>` : `<form method="post" action="/admin/students/${student.id}/grant" class="inline-form"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="course_id" value="${e.course_id}"><input type="hidden" name="status" value="pending"><button class="btn btn-quiet btn-sm" type="submit">إغلاق</button></form>`}
        </td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="4" class="muted center">مفيش اشتراكات</td></tr>`;

  const payRows = payments.length
    ? payments
        .map(
          (p) => `<tr><td>${fmtDate(p.created_at)}</td><td>${esc(p.course_title)}</td><td>${p.method === 'instapay' ? 'إنستاباي' : 'فودافون كاش'}</td><td>${money(p.amount)}</td><td dir="ltr">${esc(p.reference)}</td><td>${statusBadge(p.status)}</td></tr>`
        )
        .join('')
    : `<tr><td colspan="6" class="muted center">مفيش مدفوعات</td></tr>`;

  const courseOptions = courses.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');

  return adminShell({
    title: student.name,
    user,
    settings,
    req,
    active: 'students',
    body: `
    <a class="crumb" href="/admin/students">← كل الطلاب</a>
    <div class="admin-grid">
      <div class="panel">
        <div class="panel-head"><h2>${esc(student.name)}</h2>${student.active ? '<span class="badge badge-ok">نشط</span>' : '<span class="badge badge-bad">موقوف</span>'}</div>
        <form method="post" action="/admin/students/${student.id}" class="form">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <label>الاسم<input type="text" name="name" value="${esc(student.name)}" required></label>
          <label>الإيميل<input type="email" name="email" value="${esc(student.email)}" required dir="ltr"></label>
          <label>الموبايل<input type="tel" name="phone" value="${esc(student.phone)}" dir="ltr"></label>
          <label class="check"><input type="checkbox" name="active" value="1" ${student.active ? 'checked' : ''}> الحساب نشط</label>
          <button class="btn btn-primary" type="submit">حفظ</button>
        </form>
        <hr>
        <form method="post" action="/admin/students/${student.id}/password" class="form">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <label>كلمة مرور جديدة<input type="text" name="password" placeholder="6 أحرف على الأقل" required dir="ltr"></label>
          <button class="btn btn-ghost" type="submit">تعيين كلمة المرور</button>
        </form>
      </div>
      <div class="panel">
        <h2>فتح كورس يدويًا</h2>
        <p class="muted small">استخدمها لما تتأكد إن الطالب دفع، أو كهدية/تفعيل من الإدارة.</p>
        <form method="post" action="/admin/students/${student.id}/grant" class="form">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <input type="hidden" name="status" value="active">
          <label>الكورس<select name="course_id" required>${courseOptions}</select></label>
          <button class="btn btn-ok" type="submit">فتح الكورس للطالب</button>
        </form>
        <hr>
        <div class="summary-row"><span>تاريخ التسجيل</span><strong>${fmtDate(student.created_at, true)}</strong></div>
        <div class="summary-row"><span>كورسات مفتوحة</span><strong>${enrollments.filter((e) => e.status === 'active').length}</strong></div>
      </div>
    </div>

    <div class="panel">
      <h2>الاشتراكات</h2>
      <div class="table-wrap"><table class="table"><thead><tr><th>الكورس</th><th>الحالة</th><th>آخر تحديث</th><th>إجراء</th></tr></thead><tbody>${enrRows}</tbody></table></div>
    </div>

    <div class="panel">
      <h2>سجل المدفوعات</h2>
      <div class="table-wrap"><table class="table"><thead><tr><th>التاريخ</th><th>الكورس</th><th>الطريقة</th><th>المبلغ</th><th>رقم العملية</th><th>الحالة</th></tr></thead><tbody>${payRows}</tbody></table></div>
    </div>`
  });
}

function adminCourses({ user, settings, req, rows }) {
  const body = rows.length
    ? rows
        .map(
          (c) => `<tr>
        <td><span class="mini-cover cover-${esc(c.cover_color)}">${esc(c.cover_emoji)}</span> <a href="/admin/courses/${c.id}"><strong>${esc(c.title)}</strong></a><div class="muted small">${esc(c.slug)}</div></td>
        <td>${money(c.price)}</td>
        <td>${c.lessons}</td>
        <td>${c.students}</td>
        <td>${c.published ? '<span class="badge badge-ok">منشور</span>' : '<span class="badge badge-muted">مخفي</span>'}</td>
        <td><a class="btn btn-quiet btn-sm" href="/admin/courses/${c.id}">تعديل</a></td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="6" class="muted center">مفيش كورسات</td></tr>`;

  return adminShell({
    title: 'الكورسات',
    user,
    settings,
    req,
    active: 'courses',
    body: `
    <div class="panel">
      <div class="panel-head"><h2>كل الكورسات (${rows.length})</h2><a class="btn btn-primary btn-sm" href="/admin/courses/new">+ كورس جديد</a></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>الكورس</th><th>السعر</th><th>دروس</th><th>طلاب</th><th>الحالة</th><th></th></tr></thead><tbody>${body}</tbody></table></div>
    </div>`
  });
}

function adminCourseEdit({ user, settings, req, course, lessons, isNew }) {
  const action = isNew ? '/admin/courses' : `/admin/courses/${course.id}`;
  const lessonRows = lessons
    .map(
      (l) => `<tr>
      <td>${l.sort_order + 1}</td>
      <td><input form="lesson-${l.id}" type="text" name="title" value="${esc(l.title)}" required></td>
      <td><input form="lesson-${l.id}" type="text" name="video_url" value="${esc(l.video_url)}" dir="ltr" placeholder="رابط يوتيوب أو MP4"></td>
      <td><input form="lesson-${l.id}" type="number" name="duration_min" value="${l.duration_min}" min="0" style="width:80px"></td>
      <td><input form="lesson-${l.id}" type="number" name="sort_order" value="${l.sort_order}" min="0" style="width:70px"></td>
      <td class="center"><input form="lesson-${l.id}" type="checkbox" name="is_free" value="1" ${l.is_free ? 'checked' : ''}></td>
      <td class="actions">
        <button form="lesson-${l.id}" class="btn btn-quiet btn-sm" type="submit">حفظ</button>
        <form method="post" action="/admin/courses/${course.id}/lessons/${l.id}/delete" class="inline-form" onsubmit="return confirm('متأكد من حذف الدرس؟')"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-danger btn-sm" type="submit">حذف</button></form>
      </td>
    </tr>`
    )
    .join('');

  const lessonForms = lessons
    .map(
      (l) => `<form id="lesson-${l.id}" method="post" action="/admin/courses/${course.id}/lessons/${l.id}"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"></form>`
    )
    .join('');

  return adminShell({
    title: isNew ? 'كورس جديد' : course.title,
    user,
    settings,
    req,
    active: 'courses',
    body: `
    <a class="crumb" href="/admin/courses">← كل الكورسات</a>
    <div class="panel">
      <h2>${isNew ? 'بيانات الكورس' : 'تعديل الكورس'}</h2>
      <form method="post" action="${action}" class="form form-grid">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label class="span-2">عنوان الكورس<input type="text" name="title" value="${esc(course.title)}" required></label>
        <label>الرابط المختصر (slug)<input type="text" name="slug" value="${esc(course.slug)}" dir="ltr" placeholder="python-basics"></label>
        <label>المستوى<input type="text" name="level" value="${esc(course.level)}"></label>
        <label>السعر (ج.م)<input type="number" name="price" value="${course.price}" min="0" required></label>
        <label>السعر قبل الخصم<input type="number" name="old_price" value="${course.old_price}" min="0"></label>
        <label>المدة<input type="text" name="duration_hours" value="${esc(course.duration_hours)}" placeholder="12 ساعة"></label>
        <label>أيقونة الكورس<input type="text" name="cover_emoji" value="${esc(course.cover_emoji)}" maxlength="4"></label>
        <label>لون الغلاف
          <select name="cover_color">
            ${['blue', 'cyan', 'amber', 'violet', 'green', 'rose'].map((c) => `<option value="${c}" ${course.cover_color === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </label>
        <label>ترتيب العرض<input type="number" name="sort_order" value="${course.sort_order}" min="0"></label>
        <label class="check span-2"><input type="checkbox" name="published" value="1" ${course.published ? 'checked' : ''}> الكورس منشور ويظهر في الموقع</label>
        <label class="span-2">وصف مختصر (يظهر في الكارت)<textarea name="summary" rows="2" required>${esc(course.summary)}</textarea></label>
        <label class="span-2">الوصف الكامل<textarea name="description" rows="5">${esc(course.description)}</textarea></label>
        <div class="form-actions span-2">
          <button class="btn btn-primary" type="submit">${isNew ? 'إنشاء الكورس' : 'حفظ التعديلات'}</button>
          ${isNew ? '' : `<a class="btn btn-ghost" href="/courses/${course.id}" target="_blank">معاينة في الموقع</a>`}
        </div>
      </form>
    </div>

    ${isNew ? '' : `
    <div class="panel">
      <div class="panel-head"><h2>الدروس (${lessons.length})</h2></div>
      <div class="table-wrap"><table class="table lessons-admin">
        <thead><tr><th>#</th><th>العنوان</th><th>رابط الفيديو</th><th>المدة (د)</th><th>الترتيب</th><th>معاينة</th><th></th></tr></thead>
        <tbody>${lessonRows || '<tr><td colspan="7" class="muted center">مفيش دروس لسه — ضيف أول درس تحت</td></tr>'}</tbody>
      </table></div>
      <div class="hidden-forms">${lessonForms}</div>
      <hr>
      <h3>إضافة درس جديد</h3>
      <form method="post" action="/admin/courses/${course.id}/lessons" class="form form-grid">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label class="span-2">عنوان الدرس<input type="text" name="title" required></label>
        <label class="span-2">رابط الفيديو<input type="text" name="video_url" dir="ltr" placeholder="https://youtu.be/... أو https://site.com/video.mp4"></label>
        <label>المدة بالدقائق<input type="number" name="duration_min" min="0" value="0"></label>
        <label>الترتيب<input type="number" name="sort_order" min="0" value="${lessons.length}"></label>
        <label class="check span-2"><input type="checkbox" name="is_free" value="1"> درس معاينة مجانية (يظهر لغير المشتركين)</label>
        <label class="span-2">وصف الدرس<textarea name="description" rows="2"></textarea></label>
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">إضافة الدرس</button></div>
      </form>
    </div>
    <div class="panel danger-panel">
      <h2>منطقة الخطر</h2>
      <form method="post" action="/admin/courses/${course.id}/delete" onsubmit="return confirm('حذف الكورس نهائيًا مع كل دروسه واشتراكاته؟')">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <button class="btn btn-danger" type="submit">حذف الكورس</button>
      </form>
    </div>`}`
  });
}

function adminAssistant({ user, settings, req }) {
  const on = String(settings.assistant_enabled) !== '0';
  return adminShell({
    title: 'المساعد الذكي',
    user,
    settings,
    req,
    active: 'assistant',
    body: `
    <div class="panel">
      <h2>المساعد الذكي</h2>
      <p class="muted">المساعد بيرد على الطلاب والزوار من بيانات الموقع نفسه: الكورسات وأسعارها، طرق الدفع، أرقام التواصل، وأي أسئلة تضيفها هنا.</p>
      <form method="post" action="/admin/assistant" class="form">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label class="check-row"><input type="checkbox" name="assistant_enabled" value="1" ${on ? 'checked' : ''}> تشغيل المساعد على الموقع</label>
        <label>أسئلة وأجوبة إضافية
          <textarea name="assistant_faq" rows="14" dir="rtl">${esc(settings.assistant_faq || '')}</textarea>
        </label>
        <p class="muted small">اكتب كل سؤال في سطر يبدأ بـ «س:» والجواب في السطر اللي بعده يبدأ بـ «ج:»، وسيب سطر فاضي بين كل سؤال والتاني.</p>
        <div class="form-actions"><button class="btn btn-primary" type="submit">حفظ</button></div>
      </form>
    </div>
    <div class="panel">
      <h2>جرّب المساعد</h2>
      <p class="muted">افتح أي صفحة من الموقع واضغط الزر الأزرق اللي تحت على اليمين.</p>
    </div>`
  });
}


function adminSlider({ user, settings, req, slides }) {
  const list = slides || [];
  const rows = list.map((s, i) => `
    <div class="slide-row">
      <img class="slide-thumb" src="/slides/${s.id}/image" alt="">
      <div class="slide-meta">
        <strong>${esc(s.title || 'بدون عنوان')}</strong>
        ${s.subtitle ? `<span class="muted small">${esc(s.subtitle)}</span>` : ''}
        <span class="small ${s.published ? 'ok-text' : 'muted'}">${s.published ? 'ظاهرة على الموقع' : 'مخفية'}</span>
      </div>
      <div class="slide-actions">
        <form method="post" action="/admin/slider/${s.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="up">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === 0 ? 'disabled' : ''} aria-label="لأعلى">↑</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="down">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === list.length - 1 ? 'disabled' : ''} aria-label="لأسفل">↓</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/toggle">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-quiet btn-sm" type="submit">${s.published ? 'إخفاء' : 'إظهار'}</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/delete" onsubmit="return confirm('متأكد إنك عايز تحذف الصورة؟')">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-danger btn-sm" type="submit">حذف</button>
        </form>
      </div>
    </div>`).join('');

  return adminShell({
    title: 'سلايدر الصور',
    user,
    settings,
    req,
    active: 'slider',
    body: `
    <div class="panel">
      <h2>إضافة صورة للسلايدر</h2>
      <p class="muted">ارفع أي صورة، والموقع هيظبط مقاسها تلقائيًا على مقاس السلايدر (1600×600) من غير ما تتشوه — الجزء الزايد بيتقص من الجناب أو من فوق وتحت.</p>
      <form method="post" action="/admin/slider/add" enctype="multipart/form-data" class="form" id="slideForm">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label>الصورة (JPG أو PNG، أقل من 3 ميجا)
          <input type="file" name="image" accept="image/*" required>
        </label>
        <label>عنوان يظهر فوق الصورة (اختياري)
          <input type="text" name="title" maxlength="120" placeholder="مثال: ابدأ رحلتك في البرمجة">
        </label>
        <label>سطر تحت العنوان (اختياري)
          <input type="text" name="subtitle" maxlength="200" placeholder="مثال: كورسات عربية عملية من الصفر">
        </label>
        <label>لينك زرار "اعرف أكثر" (اختياري)
          <input type="text" name="link_url" dir="ltr" placeholder="/courses">
        </label>
        <div class="form-actions"><button class="btn btn-primary" type="submit">إضافة الصورة</button></div>
      </form>
    </div>
    <div class="panel">
      <h2>صور السلايدر (${list.length})</h2>
      ${list.length ? `<div class="slide-list">${rows}</div>` : '<p class="muted">مفيش صور لسه. أضف أول صورة من الفورم اللي فوق.</p>'}
      <p class="muted small">الترتيب من فوق لتحت هو ترتيب ظهور الصور في السلايدر.</p>
    </div>
    <script src="/public/slider-admin.js" defer></script>`
  });
}

function adminSettings({ user, settings, req }) {
  const field = (name, label, opts = {}) => `<label class="${opts.full ? 'span-2' : ''}">${label}${opts.area ? `<textarea name="${name}" rows="3">${esc(settings[name])}</textarea>` : `<input type="${opts.type || 'text'}" name="${name}" value="${esc(settings[name])}" ${opts.ltr ? 'dir="ltr"' : ''}>`}</label>`;
  return adminShell({
    title: 'الإعدادات',
    user,
    settings,
    req,
    active: 'settings',
    body: `
    <div class="panel">
      <h2>بيانات الأكاديمية</h2>
      <form method="post" action="/admin/settings" class="form form-grid">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        ${field('academy_name', 'اسم الأكاديمية')}
        ${field('academy_short', 'الاسم المختصر')}
        ${field('tagline', 'الشعار النصي', { full: true })}
        ${field('hero_title', 'عنوان الصفحة الرئيسية', { full: true })}
        ${field('hero_text', 'نص الصفحة الرئيسية', { area: true, full: true })}
        ${field('about_text', 'نبذة عن الأكاديمية', { area: true, full: true })}
        ${field('announcement', 'شريط الإعلان أعلى الصفحة', { full: true })}
        <h3 class="span-2">بيانات الدفع</h3>
        ${field('instapay_address', 'عنوان إنستاباي', { ltr: true })}
        ${field('vodafone_number', 'رقم فودافون كاش', { ltr: true })}
        ${field('payment_note', 'ملاحظة تحت بيانات الدفع', { area: true, full: true })}
        <h3 class="span-2">التواصل</h3>
        ${field('whatsapp_number', 'رقم واتساب (بصيغة دولية بدون +)', { ltr: true })}
        ${field('support_email', 'إيميل الدعم', { ltr: true })}
        ${field('address_text', 'العنوان')}
        ${field('facebook_url', 'رابط فيسبوك', { ltr: true })}
        ${field('youtube_url', 'رابط يوتيوب', { ltr: true })}
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">حفظ الإعدادات</button></div>
      </form>
    </div>
    <div class="panel">
      <h2>كلمة مرور المدير</h2>
      <form method="post" action="/admin/password" class="form">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label>كلمة المرور الحالية<input type="password" name="current" required></label>
        <label>كلمة المرور الجديدة<input type="password" name="next" required minlength="8"></label>
        <button class="btn btn-ghost" type="submit">تغيير كلمة المرور</button>
      </form>
    </div>`
  });
}

function adminMessages({ user, settings, req, students, courses, sent }) {
  const courseOptions = courses.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
  const studentOptions = students
    .map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(s.email)}</option>`)
    .join('');

  const rows = sent.length
    ? sent
        .map((msg) => {
          const audience =
            msg.audience === 'one'
              ? `طالب واحد: ${esc(msg.student_name || '—')}`
              : `كل طلاب: ${esc(msg.course_title || '—')}`;
          return `<tr>
        <td><strong>${esc(msg.subject)}</strong><details class="msg-details"><summary>عرض النص</summary><div class="msg-preview">${esc(msg.body)}</div></details></td>
        <td>${audience}</td>
        <td>${msg.recipient_count} طالب<div class="muted small">اتقرأت من ${msg.read_count}</div></td>
        <td>${msg.file_count ? `${msg.file_count} مرفق` : '—'}</td>
        <td>${fmtDate(msg.created_at, true)}</td>
      </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" class="muted center">لسه مفيش رسايل مبعوتة</td></tr>`;

  return adminShell({
    title: 'الرسائل',
    user,
    settings,
    req,
    active: 'messages',
    body: `
    <div class="panel">
      <h2 class="panel-title">رسالة جديدة</h2>
      <form method="post" action="/admin/messages" enctype="multipart/form-data" class="compose-form">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <div class="compose-row">
          <label class="field">
            <span>المستلمون</span>
            <select name="audience" id="audience-select" onchange="document.getElementById('course-field').hidden = this.value !== 'course'; document.getElementById('student-field').hidden = this.value !== 'one';">
              <option value="course">كل طلاب كورس</option>
              <option value="one">طالب واحد</option>
            </select>
          </label>
          <label class="field" id="course-field">
            <span>الكورس</span>
            <select name="course_id">${courseOptions || '<option value="0">مفيش كورسات</option>'}</select>
          </label>
          <label class="field" id="student-field" hidden>
            <span>الطالب</span>
            <select name="student_id">${studentOptions || '<option value="0">مفيش طلاب</option>'}</select>
          </label>
        </div>
        <label class="field"><span>عنوان الرسالة</span><input type="text" name="subject" maxlength="200" required placeholder="مثال: موعد الحصة القادمة"></label>
        <label class="field"><span>نص الرسالة</span><textarea name="text" rows="7" maxlength="8000" required placeholder="اكتب الرسالة هنا..."></textarea></label>
        <label class="field"><span>مرفقات (PDF أو HTML، أقصى 4 ميجا للملف)</span><input type="file" name="file1" accept=".pdf,.html,application/pdf,text/html"></label>
        <label class="field"><span>مرفق تاني (اختياري)</span><input type="file" name="file2" accept=".pdf,.html,application/pdf,text/html"></label>
        <p class="muted small">الرسالة بتوصل لصندوق الطالب جوه الموقع، وبتظهر له إشعار بعدد الرسايل الجديدة.</p>
        <button class="btn btn-primary" type="submit">إرسال الرسالة</button>
      </form>
    </div>

    <div class="panel">
      <h2 class="panel-title">الرسايل المبعوتة</h2>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>الرسالة</th><th>المستلمون</th><th>الوصول</th><th>المرفقات</th><th>التاريخ</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </div>`
  });
}

function adminKids({ user, settings, req, slides, videos, requests }) {
  const list = slides || [];
  const vids = videos || [];

  const slideRows = list.map((s, i) => `
    <div class="slide-row">
      <img class="slide-thumb" src="/slides/${s.id}/image" alt="">
      <div class="slide-meta">
        <strong>${esc(s.title || 'بدون تعليق')}</strong>
        ${s.subtitle ? `<span class="muted small">${esc(s.subtitle)}</span>` : ''}
        <span class="small ${s.published ? 'ok-text' : 'muted'}">${s.published ? 'ظاهرة على الصفحة' : 'مخفية'}</span>
      </div>
      <div class="slide-actions">
        <form method="post" action="/admin/slider/${s.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="up">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === 0 ? 'disabled' : ''} aria-label="لأعلى">↑</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="down">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === list.length - 1 ? 'disabled' : ''} aria-label="لأسفل">↓</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/toggle">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-quiet btn-sm" type="submit">${s.published ? 'إخفاء' : 'إظهار'}</button>
        </form>
        <form method="post" action="/admin/slider/${s.id}/delete" onsubmit="return confirm('متأكد إنك عايز تحذف الصورة؟')">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-danger btn-sm" type="submit">حذف</button>
        </form>
      </div>
    </div>`).join('');

  const videoRows = vids.map((v, i) => `
    <div class="slide-row">
      <div class="kv-thumb">🎬</div>
      <div class="slide-meta">
        <strong>${esc(v.title || 'بدون عنوان')}</strong>
        <span class="muted small" dir="ltr">${esc(v.url)}</span>
        <span class="small ${v.published ? 'ok-text' : 'muted'}">${v.published ? 'ظاهر على الصفحة' : 'مخفي'}</span>
      </div>
      <div class="slide-actions">
        <form method="post" action="/admin/kids/videos/${v.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="up">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === 0 ? 'disabled' : ''} aria-label="لأعلى">↑</button>
        </form>
        <form method="post" action="/admin/kids/videos/${v.id}/move">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}"><input type="hidden" name="dir" value="down">
          <button class="btn btn-quiet btn-sm" type="submit" ${i === vids.length - 1 ? 'disabled' : ''} aria-label="لأسفل">↓</button>
        </form>
        <form method="post" action="/admin/kids/videos/${v.id}/toggle">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-quiet btn-sm" type="submit">${v.published ? 'إخفاء' : 'إظهار'}</button>
        </form>
        <form method="post" action="/admin/kids/videos/${v.id}/delete" onsubmit="return confirm('متأكد إنك عايز تحذف الفيديو؟')">
          <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
          <button class="btn btn-danger btn-sm" type="submit">حذف</button>
        </form>
      </div>
    </div>`).join('');

  return adminShell({
    title: 'الحضانة AI Kids',
    user,
    settings,
    req,
    active: 'kids',
    body: `
    <div class="panel">
      <h2>طلبات تسجيل الأطفال (${(requests || []).length})</h2>
      <p class="muted">دي طلبات "سجّل طفلك" من صفحة الحضانة. تواصل مع ولي الأمر على الرقم لتأكيد التسجيل.</p>
      ${(requests || []).length ? `<table class="table">
        <thead><tr><th>الطفل</th><th>السن</th><th>ولي الأمر</th><th>الموبايل</th><th>ملاحظات</th><th>التاريخ</th><th></th></tr></thead>
        <tbody>${requests.map((r) => `<tr>
          <td>${esc(r.child_name)}</td>
          <td>${esc(r.child_age)}</td>
          <td>${esc(r.parent_name)}${r.email ? `<br><span class="muted small" dir="ltr">${esc(r.email)}</span>` : ''}</td>
          <td dir="ltr" class="nowrap">${esc(r.phone)}</td>
          <td>${r.notes ? esc(r.notes) : '<span class="muted">—</span>'}</td>
          <td class="nowrap muted small">${fmtDate(r.created_at, true)}</td>
          <td><form method="post" action="/admin/kids/requests/${r.id}/delete" class="inline-form" onsubmit="return confirm('متأكد إنك عايز تحذف الطلب؟')"><input type="hidden" name="_csrf" value="${esc(user.csrf)}"><button class="btn btn-danger btn-sm" type="submit">حذف</button></form></td>
        </tr>`).join('')}</tbody>
      </table>` : '<p class="muted">مفيش طلبات تسجيل لسه.</p>'}
    </div>

    <div class="panel">
      <h2>فيديوهات AI Kids (${vids.length})</h2>
      <p class="muted">كل فيديو بيظهر كأيقونة (تاب) فوق المشغل، والزائر يبدّل بينهم. اللينك ينفع يوتيوب أو فيميو أو جوجل درايف أو ملف mp4 مباشر.</p>
      <form method="post" action="/admin/kids/videos/add" class="form">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <label>عنوان الفيديو
          <input type="text" name="title" maxlength="160" placeholder="مثال: جولة في الحضانة">
        </label>
        <label>لينك الفيديو
          <input type="text" name="url" dir="ltr" required placeholder="https://youtu.be/xxxxxxxx">
        </label>
        <div class="form-actions"><button class="btn btn-primary" type="submit">إضافة فيديو</button></div>
      </form>
      ${vids.length ? `<div class="slide-list">${videoRows}</div>` : '<p class="muted">مفيش فيديوهات لسه.</p>'}
    </div>

    <div class="panel">
      <h2>صور صفحة AI Kids (${list.length})</h2>
      <p class="muted">ارفع البوستر بأي مقاس، والموقع هيصغّره تلقائيًا ويحافظ على نسبته من غير قص. التعليق بيظهر فوق الصورة.</p>
      <form method="post" action="/admin/slider/add" enctype="multipart/form-data" class="form" id="slideForm" data-mode="fit">
        <input type="hidden" name="_csrf" value="${esc(user.csrf)}">
        <input type="hidden" name="gallery" value="kids">
        <label>الصورة (JPG أو PNG، أقل من 3 ميجا)
          <input type="file" name="image" accept="image/*" required>
        </label>
        <label>تعليق يظهر فوق الصورة (اختياري)
          <input type="text" name="title" maxlength="120" placeholder="مثال: من سن 3 سنوات">
        </label>
        <label>سطر تحت التعليق (اختياري)
          <input type="text" name="subtitle" maxlength="200" placeholder="مثال: تعلم بالحواس والحركة واللعب">
        </label>
        <label>لينك زرار "اعرف أكثر" (اختياري)
          <input type="text" name="link_url" dir="ltr" placeholder="/kids/register">
        </label>
        <div class="form-actions"><button class="btn btn-primary" type="submit">إضافة الصورة</button></div>
      </form>
      ${list.length ? `<div class="slide-list">${slideRows}</div>` : '<p class="muted">مفيش صور لسه.</p>'}
      <p class="muted small">الترتيب من فوق لتحت هو ترتيب ظهور الصور في الصفحة.</p>
    </div>
    <script src="/public/slider-admin.js" defer></script>`
  });
}

module.exports = { adminDashboard, adminPayments, adminStudents, adminStudent, adminCourses, adminCourseEdit, adminSettings, adminMessages, adminAssistant, adminSlider, adminKids };
