'use strict';

/* Demo data for local preview only. Run: node demo-data.js */
const { db } = require('./db');
const { hashPassword } = require('./auth');
const { seed } = require('./seed');

seed();

const password = 'Student@123';
const students = [
  ['أحمد محمود', 'ahmed@example.com', '01012345678', [[1, 'active', 'approved', 450]]],
  ['سارة علي', 'sara@example.com', '01123456789', [[2, 'pending', 'pending', 750]]],
  ['محمود حسن', 'mahmoud@example.com', '01234567890', [[3, 'active', 'approved', 350]]],
  ['نورهان سيد', 'nourhan@example.com', '01098765432', [[4, 'pending', 'pending', 600]]],
  ['يوسف إبراهيم', 'yousef@example.com', '01112223334', [[1, 'active', 'approved', 450], [2, 'active', 'approved', 750]]],
  ['مريم خالد', 'mariam@example.com', '01055556666', []]
];

const insertUser = db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)');
const insertEnroll = db.prepare(
  "INSERT INTO enrollments (user_id, course_id, status, source, created_at, updated_at) VALUES (?, ?, ?, 'admin', datetime('now', '-6 days'), datetime('now', '-4 days'))"
);
const insertPayment = db.prepare(
  `INSERT INTO payments (user_id, course_id, method, amount, reference, sender_phone, status, created_at, reviewed_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '-3 days'), ?)`
);

for (const [name, email, phone, courses] of students) {
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) continue;
  const info = insertUser.run(name, email, phone, hashPassword(password));
  const uid = Number(info.lastInsertRowid);
  for (const [courseId, status, payStatus, amount] of courses) {
    insertEnroll.run(uid, courseId, status);
    insertPayment.run(
      uid,
      courseId,
      courseId % 2 === 0 ? 'vodafone' : 'instapay',
      amount,
      'TRX' + (100000 + uid * 7 + courseId),
      phone,
      payStatus,
      payStatus === 'approved' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null
    );
  }
}

// progress for the first active student
const ahmed = db.prepare('SELECT id FROM users WHERE email = ?').get('ahmed@example.com');
if (ahmed) {
  const lessons = db.prepare('SELECT id FROM lessons WHERE course_id = 1 ORDER BY sort_order LIMIT 2').all();
  for (const l of lessons) {
    db.prepare('INSERT OR IGNORE INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)').run(ahmed.id, l.id);
  }
}

console.log('demo data ready');
