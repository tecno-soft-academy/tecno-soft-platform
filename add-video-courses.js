'use strict';
/* Adds the verified Arabic video courses (Excel / Python / C++) to the live DB. */
const fs = require('fs');
const { Client } = require('pg');

const pw = fs.readFileSync('/home/sandbox/.vault/supabase-db-tecno-soft-platform-101cdc/password', 'utf8').trim();
const SUP = 'الدكتور عمرو الغفاري، دكتور الحاسبات والمعلومات والذكاء الاصطناعي';

const EXCEL = {
  slug: 'excel-basics',
  title: 'إكسل بالفيديو: من الصفر للاحتراف',
  summary: '٨ فيديوهات عربية مختارة تعلّمك إكسل من أول واجهة البرنامج لحد Pivot Tables — مجاناً بالكامل.',
  description: 'مجموعة فيديوهات عربية مجانية من قناة «Mohamed Al Assaal - اتعلم مع العسال» على يوتيوب، مرتبة من الأسهل للأصعب: واجهة البرنامج، التواريخ، العمليات الحسابية، الفلاتر، منع التكرار، VLOOKUP، IF، وأخيراً Pivot Tables.\nكل درس فيه لينك الفيديو الأصلي واسم القناة صاحبة الشرح.',
  emoji: '📊', color: 'amber', level: 'مبتدئ', hours: 'ساعة و٢٤ دقيقة',
  lessons: [
    ['أساسيات إكسل: واجهة البرنامج وبداية الشغل', 'uRs8_EJqTFo', 15],
    ['التعامل مع التاريخ في إكسل', 'XcuXLqLNJCY', 10],
    ['العمليات الحسابية في إكسل', 'KoE-9Ux0AXw', 9],
    ['الفلاتر: استخراج وعرض بيانات محددة', 'tVa-KQhcSWA', 8],
    ['نسخ البيانات بدون تكرار', '8RQmilwZfWY', 8],
    ['معادلة VLOOKUP للبحث في الجداول', '4tMORHaUbZA', 8],
    ['معادلة IF الشرطية', 'LS02GT5fvro', 7],
    ['Pivot Tables: تلخيص وتحليل البيانات', 'IM666zAXFtc', 19]
  ],
  channel: 'Mohamed Al Assaal - اتعلم مع العسال',
  author: 'محمد العسال'
};

const PYTHON = {
  slug: 'python-videos',
  title: 'بايثون بالفيديو: الأساسيات خطوة بخطوة',
  summary: '٩ فيديوهات عربية من سلسلة الزيرو تبدأ معاك من أول سطر كود لحد المتغيرات وأنواع البيانات — مجاناً.',
  description: 'مجموعة فيديوهات عربية مجانية من قناة «Elzero Web School» (أسامة الزيرو) على يوتيوب: مقدمة عن لغة بايثون، تجهيز بيئة العمل، أول تطبيق، التعليقات، التعامل مع البيانات، أنواع البيانات، والمتغيرات في جزأين، وأحرف الـ Escaping.\nكل درس فيه لينك الفيديو الأصلي واسم القناة صاحبة الشرح.',
  emoji: '🐍', color: 'blue', level: 'مبتدئ', hours: 'ساعة و١١ دقيقة',
  lessons: [
    ['مقدمة عن الدورة وما هي لغة Python', 'mvZHDpCHphk', 12],
    ['ماذا تحتاج لتبدأ التعلم بشكل سليم', '02a5T6ktx8M', 7],
    ['بنية الكود وكتابة أول تطبيق بسيط', 'xiMHoMVWdI4', 9],
    ['نظام التعليقات Comments', 'YsENRLNaYug', 7],
    ['كيفية التعامل مع البيانات في Python', 'zlkIcCHj3Dg', 4],
    ['نظرة عامة على أنواع البيانات', '43lT7k0Zws0', 7],
    ['المتغيرات — الجزء الأول', 'hQnZxqp3Q0Y', 8],
    ['المتغيرات — الجزء الثاني', 'U0307lBCiDk', 7],
    ['أحرف الـ Escaping والتعامل معها', 'cr2Nk2E0f5A', 10]
  ],
  channel: 'Elzero Web School',
  author: 'أسامة الزيرو (Osama Elzero)'
};

const CPP = {
  slug: 'cpp-videos',
  title: 'C++ بالفيديو: الأساسيات خطوة بخطوة',
  summary: '٧ فيديوهات عربية تغطي أساسيات ++C: بيئة العمل، المتغيرات، العمليات، الشروط، الحلقات، الدوال والمصفوفات — مجاناً.',
  description: 'مجموعة فيديوهات عربية مجانية من قناة «Yehia Tech يحيى تك» على يوتيوب: إعداد بيئة العمل، المتغيرات وأنواع البيانات، العمليات الحسابية، التحكم في سير البرنامج، الحلقات، الدوال، والمصفوفات.\nكل درس فيه لينك الفيديو الأصلي واسم القناة صاحبة الشرح.',
  emoji: '💻', color: 'violet', level: 'مبتدئ', hours: 'ساعتين و٥٤ دقيقة',
  lessons: [
    ['إعداد بيئة العمل (Environment Setup)', '_11Iu9DbzJA', 24],
    ['المتغيرات وأنواع البيانات', 'KyxSi_MPgUI', 17],
    ['العمليات الحسابية (Operators)', 'XoF3VxEBqNw', 15],
    ['التحكم في سير البرنامج (if / else)', 'QNN2eTt0faE', 24],
    ['الحلقات (for / while / do-while)', '9X5R5tvQAes', 40],
    ['الدوال (Functions)', 'DHACB9cY_sk', 30],
    ['المصفوفات (Arrays)', 'bQX6v_pUXfg', 24]
  ],
  channel: 'Yehia Tech يحيى تك',
  author: 'يحيى — Yehia Tech'
};

function lessonDesc(course, title, vid) {
  return `الفيديو الأصلي: «${title}» — قناة ${course.channel} على يوتيوب، بشرح ${course.author}.\nالمشاهدة المباشرة على يوتيوب: https://www.youtube.com/watch?v=${vid}`;
}

(async () => {
  const c = new Client({ host: 'aws-1-eu-central-1.pooler.supabase.com', port: 5432,
    user: 'postgres.ebdrcchxsqyjdtgnbvwp', password: pw, database: 'postgres', ssl: { rejectUnauthorized: false } });
  await c.connect();
  await c.query("ALTER TABLE courses ADD COLUMN IF NOT EXISTS supervisor TEXT NOT NULL DEFAULT ''");

  let order = (await c.query('select coalesce(max(sort_order),0) as m from courses')).rows[0].m;

  for (const course of [EXCEL, PYTHON, CPP]) {
    const found = await c.query('select id from courses where slug = $1', [course.slug]);
    let id;
    if (found.rows.length) {
      id = found.rows[0].id;
      await c.query(
        `UPDATE courses SET title=$1, summary=$2, description=$3, price=0, old_price=0, cover_emoji=$4,
           cover_color=$5, level=$6, duration_hours=$7, published=1, supervisor=$8 WHERE id=$9`,
        [course.title, course.summary, course.description, course.emoji, course.color, course.level, course.hours, SUP, id]
      );
      await c.query('DELETE FROM lessons WHERE course_id = $1', [id]);
      console.log('updated:', course.title, 'id', id);
    } else {
      order += 1;
      const row = await c.query(
        `INSERT INTO courses (title, slug, summary, description, price, old_price, cover_emoji, cover_color,
           level, duration_hours, published, sort_order, supervisor)
         VALUES ($1,$2,$3,$4,0,0,$5,$6,$7,$8,1,$9,$10) RETURNING id`,
        [course.title, course.slug, course.summary, course.description, course.emoji, course.color,
         course.level, course.hours, order, SUP]
      );
      id = row.rows[0].id;
      console.log('added:', course.title, 'id', id);
    }
    let i = 0;
    for (const [title, vid, mins] of course.lessons) {
      await c.query(
        `INSERT INTO lessons (course_id, title, description, video_url, duration_min, sort_order, is_free)
         VALUES ($1,$2,$3,$4,$5,$6,0)`,
        [id, title, lessonDesc(course, title, vid), `https://www.youtube.com/watch?v=${vid}`, mins, i++]
      );
    }
    console.log('  lessons:', course.lessons.length);
  }

  const summary = await c.query(
    `select c.id, c.title, c.price, c.supervisor <> '' as sup, count(l.id) as lessons
     from courses c left join lessons l on l.course_id = c.id
     group by c.id order by c.sort_order, c.id`);
  console.log(JSON.stringify(summary.rows));
  await c.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
