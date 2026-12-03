'use strict';

const { db, getSettings, DEFAULT_SETTINGS } = require('./db');
const { hashPassword } = require('./auth');

const { COURSES } = require('./content');

async function seed() {
  const settingsCount = (await db.prepare('SELECT COUNT(*) AS c FROM settings').get()).c;
  if (!settingsCount) {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, value);
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@tecnosoft.academy';
  const adminPassword = process.env.ADMIN_PASSWORD || 'TecnoSoft@2026';
  const admin = await db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!admin) {
    await db.prepare(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin')"
    ).run('أ. عمرو محمد', adminEmail, '01000000000', hashPassword(adminPassword));
  }

  const courseCount = (await db.prepare('SELECT COUNT(*) AS c FROM courses').get()).c;
  if (!courseCount) {
    for (const [index, c] of COURSES.entries()) {
      const info = await db.prepare(
          `INSERT INTO courses (title, slug, summary, description, price, old_price, cover_emoji, cover_color, level, duration_hours, published, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .run(c.title, c.slug, c.summary, c.description, c.price, c.old_price, c.cover_emoji, c.cover_color, c.level, c.duration_hours, index);
      const courseId = Number(info.lastInsertRowid);
      for (const [i, l] of c.lessons.entries()) {
        await db.prepare(
          `INSERT INTO lessons (course_id, title, description, video_url, duration_min, sort_order, is_free)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(courseId, l[0], l[1], l[2], l[3], i, l[4]);
      }
    }
  }

  return { adminEmail, adminPassword };
}

module.exports = { seed };
