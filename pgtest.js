'use strict';

/* Validates schema.sql and the async query style against a real Postgres
   (PGlite, in-process). Run: node pgtest.js */

const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');

function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

(async () => {
  const db = new PGlite();
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.exec(schema);
  console.log('schema applied');

  const one = async (sql, params = []) => (await db.query(toPg(sql), params)).rows[0] || null;
  const many = async (sql, params = []) => (await db.query(toPg(sql), params)).rows;
  const run = async (sql, params = []) => {
    const r = await db.query(toPg(sql), params);
    return { changes: r.affectedRows, row: r.rows[0] };
  };

  await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', ['academy_name', 'تكنو سوفت أكاديمية']);
  const s = await one('SELECT value FROM settings WHERE key = ?', ['academy_name']);
  console.log('settings:', s.value);

  const u = await run(
    "INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?) RETURNING id",
    ['طالب تجريبي', 'test@example.com', '01000000000', 'scrypt$x$y']
  );
  console.log('user id:', u.row.id);

  const c = await run(
    "INSERT INTO courses (title, slug, summary, description, price) VALUES (?, ?, ?, ?, ?) RETURNING id",
    ['كورس تجريبي', 'demo-course', 'ملخص', 'وصف', 450]
  );
  await run('INSERT INTO lessons (course_id, title, video_url, sort_order, is_free) VALUES (?, ?, ?, ?, ?)', [c.row.id, 'الدرس الأول', 'https://example.com/v.mp4', 0, true]);

  await run(
    "INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'pending', 'payment') ON CONFLICT (user_id, course_id) DO UPDATE SET status = CASE WHEN enrollments.status = 'active' THEN 'active' ELSE 'pending' END, updated_at = now()",
    [u.row.id, c.row.id]
  );
  await run(
    "INSERT INTO enrollments (user_id, course_id, status, source) VALUES (?, ?, 'active', 'admin') ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'active', updated_at = now()",
    [u.row.id, c.row.id]
  );
  const enr = await one('SELECT status FROM enrollments WHERE user_id = ? AND course_id = ?', [u.row.id, c.row.id]);
  console.log('enrollment after approve:', enr.status);

  await run(
    "INSERT INTO payments (user_id, course_id, method, amount, reference, sender_phone, status) VALUES (?, ?, 'instapay', 450, 'TRX1', '0100', 'pending')",
    [u.row.id, c.row.id]
  );
  const stats = await one("SELECT COUNT(*)::int AS c, COALESCE(SUM(amount),0)::int AS total FROM payments WHERE status = 'pending'");
  console.log('pending payments:', stats.c, 'total:', stats.total);

  const list = await many(
    `SELECT c.*, (SELECT COUNT(*)::int FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
       (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS student_count
     FROM courses c WHERE c.published = TRUE ORDER BY c.sort_order, c.id`
  );
  console.log('course list:', list.length, list[0].title, 'lessons:', list[0].lesson_count, 'students:', list[0].student_count);

  await run("INSERT INTO lesson_progress (user_id, lesson_id) VALUES (?, ?) ON CONFLICT DO NOTHING", [u.row.id, 1]);
  const prog = await one('SELECT COUNT(*)::int AS c FROM lesson_progress WHERE user_id = ?', [u.row.id]);
  console.log('progress rows:', prog.c);

  // admin messaging: one message to a course, one attachment, unread count
  const m = await run(
    `INSERT INTO messages (course_id, user_id, audience, subject, body, recipients, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    [c.row.id, null, 'course', 'موعد الحصة القادمة', 'الحصة السبت 7 مساءً.', 1, 1]
  );
  await run('INSERT INTO message_recipients (message_id, user_id) VALUES (?, ?)', [m.row.id, u.row.id]);
  await run(
    'INSERT INTO message_files (message_id, filename, mime_type, byte_size, data) VALUES (?, ?, ?, ?, ?)',
    [m.row.id, 'notes.pdf', 'application/pdf', 4, Buffer.from('%PDF').toString('base64')]
  );
  const unread = await one(
    'SELECT COUNT(*)::int AS c FROM message_recipients WHERE user_id = ? AND read_at IS NULL',
    [u.row.id]
  );
  const inbox = await many(
    `SELECT m.id, m.subject, mr.read_at, (SELECT COUNT(*)::int FROM message_files f WHERE f.message_id = m.id) AS file_count
     FROM message_recipients mr JOIN messages m ON m.id = mr.message_id WHERE mr.user_id = ?`,
    [u.row.id]
  );
  console.log('messages: unread', unread.c, 'inbox rows', inbox.length, 'files', inbox[0].file_count);

  await db.close();
  console.log('ALL PG CHECKS PASSED');
})().catch((e) => {
  console.error('PG TEST FAILED:', e.message);
  process.exit(1);
});
