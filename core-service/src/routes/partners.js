// Integrasi partner (Tugas 3): perantara ke JamHijau (kelompok fah).
// API key JamHijau disimpan di server (.env), jadi tidak pernah terkirim ke aplikasi mobile.
// Fitur: cache per koordinat + profil, timeout, data lama saat partner gagal, hormati Retry-After.
const express = require('express');
const config = require('../config');
const { requireAuth } = require('../auth');
const { HttpError } = require('../errors');

const router = express.Router();
const PROFILES = ['umum', 'asma', 'lansia', 'ibu_hamil', 'anak'];

let fetcher = (...args) => fetch(...args); // bisa diganti di tes
const cache = new Map(); // key -> { body, fetchedAt }
let blockedUntil = 0; // diisi saat JamHijau membalas 429

function setFetcher(fn) {
  fetcher = fn;
  cache.clear();
  blockedUntil = 0;
}

function parseCoord(value, name, min, max) {
  const n = Number(value);
  if (value === undefined || value === '' || Number.isNaN(n) || n < min || n > max) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'Input tidak valid.', { [name]: `harus angka ${min} sampai ${max}` });
  }
  return Math.round(n * 100) / 100; // dibulatkan supaya cache efektif (~1 km)
}

function reply(res, entry, extra = {}) {
  res.json({
    source: 'jamhijau',
    fetchedAt: new Date(entry.fetchedAt).toISOString(),
    stale: false,
    cached: false,
    ...extra,
    data: entry.body,
  });
}

router.get('/air', requireAuth, async (req, res, next) => {
  try {
    const lat = parseCoord(req.query.lat, 'lat', -90, 90);
    const lon = parseCoord(req.query.lon, 'lon', -180, 180);
    const profile = PROFILES.includes(req.query.profile) ? req.query.profile : 'umum';
    const key = `${lat},${lon},${profile}`;
    const now = Date.now();
    const hit = cache.get(key);

    if (hit && now - hit.fetchedAt < config.jamhijauCacheMinutes * 60000) return reply(res, hit, { cached: true });

    if (now < blockedUntil) {
      if (hit) return reply(res, hit, { cached: true, stale: true });
      res.set('Retry-After', String(Math.ceil((blockedUntil - now) / 1000)));
      throw new HttpError(503, 'PARTNER_RATE_LIMITED', 'Layanan kualitas udara sedang membatasi permintaan. Coba lagi sebentar.');
    }

    const url = `${config.jamhijauUrl}/risk?lat=${lat}&lon=${lon}&profile=${profile}`;
    let response;
    try {
      response = await fetcher(url, {
        headers: { Accept: 'application/json', ...(config.jamhijauApiKey ? { 'X-API-Key': config.jamhijauApiKey } : {}) },
        signal: AbortSignal.timeout(config.partnerTimeoutMs),
      });
    } catch (err) {
      if (hit) return reply(res, hit, { cached: true, stale: true });
      const timeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
      throw new HttpError(502, 'PARTNER_UNAVAILABLE', timeout ? 'Layanan kualitas udara tidak merespons.' : 'Layanan kualitas udara tidak bisa dihubungi.');
    }

    if (response.status === 429) {
      const wait = Number(response.headers.get('retry-after')) || 60;
      blockedUntil = now + wait * 1000;
      if (hit) return reply(res, hit, { cached: true, stale: true });
      res.set('Retry-After', String(wait));
      throw new HttpError(503, 'PARTNER_RATE_LIMITED', 'Layanan kualitas udara sedang membatasi permintaan. Coba lagi sebentar.');
    }

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok || !body || !Array.isArray(body.hours)) {
      if (hit) return reply(res, hit, { cached: true, stale: true });
      throw new HttpError(502, 'PARTNER_BAD_RESPONSE', `Layanan kualitas udara membalas tidak valid (HTTP ${response.status}).`);
    }

    const entry = { body, fetchedAt: now };
    cache.set(key, entry);
    return reply(res, entry);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.setFetcher = setFetcher;
