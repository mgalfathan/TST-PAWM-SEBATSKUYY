// API key untuk kelompok lain (server ke server) + batas pemanggilan.
// - Tanpa key: boleh, dibatasi per IP (dipakai juga oleh app sendiri dan kelompok yang belum punya key).
// - Dengan X-API-Key valid: batas lebih longgar, pemakaian tercatat per kelompok.
// - Key salah atau dicabut: 401 INVALID_API_KEY.
const crypto = require('crypto');
const express = require('express');
const db = require('./db');
const config = require('./config');
const { HttpError, validate } = require('./errors');
const { requireAuth, requireRole } = require('./auth');

const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex');

// Penghitung jendela tetap 1 menit, disimpan di memori.
const windows = new Map();
function hit(bucket, limit) {
  const now = Date.now();
  const w = windows.get(bucket);
  if (!w || now - w.start >= 60000) {
    windows.set(bucket, { start: now, count: 1 });
    return { ok: true, remaining: limit - 1, resetSec: 60 };
  }
  w.count += 1;
  const resetSec = Math.ceil((w.start + 60000 - now) / 1000);
  return { ok: w.count <= limit, remaining: Math.max(0, limit - w.count), resetSec };
}

// Bersihkan jendela lama supaya memori tidak membengkak.
setInterval(() => {
  const now = Date.now();
  for (const [k, w] of windows) if (now - w.start >= 60000) windows.delete(k);
}, 60000).unref();

function recordUsage(group, path) {
  const state = db.load();
  const u = state.apiUsage[group] || { total: 0, byEndpoint: {}, lastUsedAt: null };
  u.total += 1;
  u.byEndpoint[path] = (u.byEndpoint[path] || 0) + 1;
  u.lastUsedAt = new Date().toISOString();
  state.apiUsage[group] = u;
  db.save();
}

function apiKeyGate(req, res, next) {
  const key = req.headers['x-api-key'];
  let bucket;
  let limit;
  if (key) {
    const found = db.load().apiKeys.find((k) => k.keyHash === hashKey(String(key)) && !k.revokedAt);
    if (!found) return next(new HttpError(401, 'INVALID_API_KEY', 'API key salah atau sudah dicabut.'));
    req.partner = found.group;
    bucket = `key:${found.id}`;
    limit = config.rateLimitWithKey;
  } else {
    // X-Real-IP diisi Nginx dari CF-Connecting-IP (IP asli dari Cloudflare), tidak bisa dipalsukan klien.
    bucket = `ip:${req.headers['x-real-ip'] || req.ip}`;
    limit = config.rateLimitPublic;
  }
  const r = hit(bucket, limit);
  res.set('X-RateLimit-Limit', String(limit));
  res.set('X-RateLimit-Remaining', String(r.remaining));
  if (!r.ok) {
    res.set('Retry-After', String(r.resetSec));
    return next(new HttpError(429, 'RATE_LIMITED', `Terlalu banyak permintaan. Coba lagi dalam ${r.resetSec} detik.`));
  }
  if (req.partner) recordUsage(req.partner, req.baseUrl + req.path);
  next();
}

// ---------- Kelola API key (khusus admin) ----------
const admin = express.Router();
admin.use(requireAuth, requireRole('admin'));

const view = (k) => {
  const usage = db.load().apiUsage[k.group] || { total: 0, byEndpoint: {}, lastUsedAt: null };
  return { id: k.id, group: k.group, contact: k.contact, prefix: k.prefix, createdAt: k.createdAt, revokedAt: k.revokedAt, usage };
};

admin.get('/api-keys', (_req, res) => {
  const data = db.load().apiKeys.map(view);
  res.json({ data, count: data.length });
});

admin.post('/api-keys', (req, res) => {
  const body = validate(req.body, {
    group: { required: true, type: 'string', min: 2, max: 40, pattern: /^[a-z0-9-]+$/, patternMessage: 'huruf kecil, angka, dan "-"' },
    contact: { type: 'string', max: 100 },
  });
  const state = db.load();
  if (state.apiKeys.some((k) => k.group === body.group && !k.revokedAt)) {
    throw new HttpError(409, 'KEY_EXISTS', `Kelompok ${body.group} sudah punya key aktif. Cabut dulu kalau mau ganti.`);
  }
  const key = `pk_${crypto.randomBytes(16).toString('hex')}`;
  const item = {
    id: db.nextId('apiKey', 'K'),
    group: body.group,
    contact: body.contact || null,
    prefix: key.slice(0, 7),
    keyHash: hashKey(key),
    createdAt: new Date().toISOString(),
    revokedAt: null,
  };
  state.apiKeys.push(item);
  db.save();
  // Key asli hanya ditampilkan sekali. Yang disimpan cuma hash-nya.
  res.status(201).json({ apiKey: key, ...view(item) });
});

admin.post('/api-keys/:id/revoke', (req, res) => {
  const item = db.load().apiKeys.find((k) => k.id === req.params.id);
  if (!item) throw new HttpError(404, 'NOT_FOUND', 'API key tidak ditemukan.');
  if (!item.revokedAt) item.revokedAt = new Date().toISOString();
  db.save();
  res.json(view(item));
});

module.exports = { apiKeyGate, adminRouter: admin, hashKey };
