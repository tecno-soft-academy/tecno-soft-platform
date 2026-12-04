'use strict';
/* Seeds the initial slider images into the live database (only if empty). */
const fs = require('fs');
const { Client } = require('pg');

const pw = fs.readFileSync('/home/sandbox/.vault/supabase-db-tecno-soft-platform-101cdc/password', 'utf8').trim();

const SLIDES = [
  ['/tmp/slide1.jpg', 'ابدأ رحلتك في البرمجة', 'كورسات عربية عملية من الصفر لحد أول مشروع حقيقي', '/courses'],
  ['/tmp/slide2.jpg', 'كورسات مجانية بالكامل', 'إكسل وبايثون و++C بفيديوهات عربية مختارة', '/courses'],
  ['/tmp/slide3.jpg', 'الدفع سهل من مصر', 'إنستاباي أو فودافون كاش، وتأكيد سريع من الإدارة', '/courses']
];

(async () => {
  const c = new Client({
    host: 'aws-1-eu-central-1.pooler.supabase.com', port: 5432,
    user: 'postgres.ebdrcchxsqyjdtgnbvwp', password: pw, database: 'postgres',
    ssl: { rejectUnauthorized: false }
  });
  await c.connect();
  await c.query(`CREATE TABLE IF NOT EXISTS slides (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL DEFAULT '',
    subtitle TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    image_mime TEXT NOT NULL DEFAULT 'image/jpeg',
    image_data TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);

  const count = (await c.query('SELECT COUNT(*)::int AS c FROM slides')).rows[0].c;
  if (count > 0) {
    console.log('slides already present:', count);
  } else {
    let order = 0;
    for (const [file, title, subtitle, link] of SLIDES) {
      const data = fs.readFileSync(file).toString('base64');
      order += 1;
      await c.query(
        'INSERT INTO slides (title, subtitle, link_url, image_mime, image_data, sort_order, published) VALUES ($1,$2,$3,$4,$5,$6,1)',
        [title, subtitle, link, 'image/jpeg', data, order]
      );
      console.log('added slide:', title, Math.round(data.length / 1024) + 'KB base64');
    }
  }
  const rows = await c.query('SELECT id, title, published, sort_order, length(image_data) AS bytes FROM slides ORDER BY sort_order, id');
  console.log(JSON.stringify(rows.rows));
  await c.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
