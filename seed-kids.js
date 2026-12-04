'use strict';
/* يزرع صور تبويب AI Kids وفيديوهاته في قاعدة البيانات (مرة واحدة فقط). */
const fs = require('fs');
const { Client } = require('pg');

const pw = fs.readFileSync('/home/sandbox/.vault/supabase-db-tecno-soft-platform-101cdc/password', 'utf8').trim();

const SLIDES = [
  ['/tmp/kid-1.jpg', 'AI Kids — الحضانة التكنولوجية الذكية', 'من سن 3 سنوات، تحت إشراف د. عمرو الغفاري', '/register?kids=1'],
  ['/tmp/kid-2.jpg', 'منهج متكامل يجمع الأساسيات والتكنولوجيا', 'لغة وحساب وعلوم وقيم، مع روبوتات وذكاء اصطناعي', '/register?kids=1'],
  ['/tmp/kid-3.jpg', 'الفئة الأولى: 3 سنوات', 'تعلم بالحواس والحركة واللعب، بلا شاشات تقريباً', '/register?kids=1'],
  ['/tmp/kid-4.jpg', 'الفئة الثانية: 5 سنوات', 'مسار تكنولوجي متدرج يبدأ من مفاهيم البرمجة', '/register?kids=1'],
  ['/tmp/kid-5.jpg', 'متابعة بالذكاء الاصطناعي', 'تقدم كل طفل يُتابع، وتقارير دورية لولي الأمر', '/register?kids=1']
];

const VIDEOS = [
  ['فيديو 1', 'https://youtu.be/xmN9qatOC1o'],
  ['فيديو 2', 'https://youtu.be/nwKWcY8diJM'],
  ['فيديو 3', 'https://youtu.be/igo3lBlVIlM']
];

(async () => {
  const c = new Client({
    host: 'aws-1-eu-central-1.pooler.supabase.com', port: 5432,
    user: 'postgres.ebdrcchxsqyjdtgnbvwp', password: pw, database: 'postgres',
    ssl: { rejectUnauthorized: false }
  });
  await c.connect();

  await c.query("ALTER TABLE slides ADD COLUMN IF NOT EXISTS gallery TEXT NOT NULL DEFAULT 'home'");
  await c.query(`CREATE TABLE IF NOT EXISTS kids_videos (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);

  const haveSlides = (await c.query("SELECT COUNT(*)::int AS c FROM slides WHERE gallery = 'kids'")).rows[0].c;
  if (haveSlides === 0) {
    let order = 0;
    for (const [file, title, subtitle, link] of SLIDES) {
      order += 1;
      const data = fs.readFileSync(file).toString('base64');
      await c.query(
        'INSERT INTO slides (title, subtitle, link_url, image_mime, image_data, sort_order, published, gallery) VALUES ($1,$2,$3,$4,$5,$6,1,$7)',
        [title, subtitle, link, 'image/jpeg', data, order, 'kids']
      );
      console.log('kids slide:', title, Math.round(data.length / 1024) + 'KB b64');
    }
  } else {
    console.log('kids slides already present:', haveSlides);
  }

  const haveVideos = (await c.query('SELECT COUNT(*)::int AS c FROM kids_videos')).rows[0].c;
  if (haveVideos === 0) {
    let order = 0;
    for (const [title, url] of VIDEOS) {
      order += 1;
      await c.query('INSERT INTO kids_videos (title, url, sort_order, published) VALUES ($1,$2,$3,1)', [title, url, order]);
      console.log('kids video:', title, url);
    }
  } else {
    console.log('kids videos already present:', haveVideos);
  }

  const s = await c.query("SELECT id, title, gallery, sort_order, length(image_data) AS b FROM slides ORDER BY gallery, sort_order, id");
  console.log(JSON.stringify(s.rows));
  const v = await c.query('SELECT id, title, url, sort_order FROM kids_videos ORDER BY sort_order, id');
  console.log(JSON.stringify(v.rows));
  await c.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
