'use strict';
/* Adds the free courses from content.js to the live database, if missing. */
const fs = require('fs');
const { Client } = require('pg');
const { COURSES } = require('./content');

const pw = fs.readFileSync('/home/sandbox/.vault/supabase-db-tecno-soft-platform-101cdc/password', 'utf8').trim();

(async () => {
  const c = new Client({
    host: 'aws-1-eu-central-1.pooler.supabase.com',
    port: 5432,
    user: 'postgres.ebdrcchxsqyjdtgnbvwp',
    password: pw,
    database: 'postgres',
    ssl: { rejectUnauthorized: false }
  });
  await c.connect();

  let order = (await c.query('select coalesce(max(sort_order),0) as m from courses')).rows[0].m;
  for (const course of COURSES) {
    const exists = await c.query('select id from courses where slug = $1', [course.slug]);
    if (exists.rows.length) {
      console.log('skip (exists):', course.slug);
      continue;
    }
    order += 1;
    const row = await c.query(
      `INSERT INTO courses (title, slug, summary, description, price, old_price, cover_emoji, cover_color, level, duration_hours, published, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,$11) RETURNING id`,
      [course.title, course.slug, course.summary, course.description, course.price, course.old_price, course.cover_emoji, course.cover_color, course.level, course.duration_hours, order]
    );
    const id = row.rows[0].id;
    let i = 0;
    for (const [title, description, videoUrl, durationMin, isFree] of course.lessons) {
      await c.query(
        `INSERT INTO lessons (course_id, title, description, video_url, duration_min, sort_order, is_free)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [id, title, description, videoUrl, durationMin, i++, isFree ? 1 : 0]
      );
    }
    console.log('added:', course.title, 'id', id, 'lessons', course.lessons.length);
  }

  await c.query(
    "INSERT INTO settings (key, value) VALUES ('contact_phone','01099321173') ON CONFLICT (key) DO UPDATE SET value = excluded.value"
  );

  const summary = await c.query(
    "select id, title, price from courses order by sort_order, id"
  );
  console.log('catalogue now:', JSON.stringify(summary.rows));
  await c.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
