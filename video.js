'use strict';

const crypto = require('crypto');
const { getSettings, setSetting } = require('./db');

/* Per-student, expiring video tokens. The real video URL never reaches the
   browser: the player points at /stream/:lessonId with a signed token. */

function secret() {
  const s = getSettings().video_secret;
  if (s && s.length >= 32) return s;
  const fresh = crypto.randomBytes(32).toString('hex');
  setSetting('video_secret', fresh);
  return fresh;
}

function sign(userId, lessonId, ttlMs = 2 * 60 * 60 * 1000) {
  const exp = Date.now() + ttlMs;
  const t = crypto
    .createHmac('sha256', secret())
    .update(`${userId}:${lessonId}:${exp}`)
    .digest('base64url');
  return { exp, t };
}

function verify(userId, lessonId, exp, token) {
  if (!exp || !token) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now()) return false;
  const good = crypto
    .createHmac('sha256', secret())
    .update(`${userId}:${lessonId}:${expNum}`)
    .digest('base64url');
  const a = Buffer.from(String(token));
  const b = Buffer.from(good);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function isFile(url) {
  return /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(String(url || ''));
}

module.exports = { sign, verify, isFile };
