'use strict';

/*
 * Initialise the production Postgres database (Supabase) and seed it.
 * Run: DATABASE_URL=postgres://... node init-db.js
 *
 * Safe to run more than once: the schema is CREATE TABLE IF NOT EXISTS and each
 * seeding block only runs when its table is empty.
 */

const fs = require('fs');
const path = require('path');
const pg = require('./pgdb');
const { COURSES, DEFAULT_SETTINGS } = require('./content');
const { hashPassword } = require('./auth');

async function main() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pg.pool.query(schema);
  console.log('schema applied');

  const settingsCount = await pg.one('SELECT COUNT(*)::int AS c FROM settings');
  if (!settingsCount.c) {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await pg.run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
    }
    console.log('settings seeded:', Object.keys(DEFAULT_SETTINGS).length);
  } else {
    console.log('settings already present:', settingsCount.c);
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@tecnosoft.academy';
  const adminPassword = process.env.ADMIN_PASSWORD || 'TecnoSoft@2026';
  const admin = await pg.one("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (!admin) {
    const created = await pg.run(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin') RETURNING id",
      ['أ. عمرو محمد', adminEmail, '01000000000', hashPassword(adminPassword)]
    );
    console.log('admin created:', adminEmail, 'id', created.id);
  } else {
    console.log('admin already exists, id', admin.id);
  }

  const courseCount = await pg.one('SELECT COUNT(*)::int AS c FROM courses');
  if (courseCount.c) {
    console.log('courses already present:', courseCount.c);
    await pg.close();
    return;
  }

  let order = 0;
  for (const course of COURSES) {
    const row = await pg.run(
      `INSERT INTO courses (title, slug, summary, description, price, old_price, cover_emoji,
         cover_color, level, duration_hours, published, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?) RETURNING id`,
      [
        course.title,
        course.slug,
        course.summary,
        course.description,
        course.price,
        course.old_price,
        course.cover_emoji,
        course.cover_color,
        course.level,
        course.duration_hours,
        order++
      ]
    );
    let lessonOrder = 0;
    for (const [title, description, videoUrl, durationMin, isFree] of course.lessons) {
      await pg.run(
        `INSERT INTO lessons (course_id, title, description, video_url, duration_min, sort_order, is_free)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [row.id, title, description, videoUrl, durationMin, lessonOrder++, Boolean(isFree)]
      );
    }
    console.log('course seeded:', course.title, 'lessons', course.lessons.length);
  }

  await pg.close();
  console.log('DONE');
}

main().catch(async (err) => {
  console.error('INIT FAILED:', err.message);
  try {
    await pg.close();
  } catch {}
  process.exit(1);
});
