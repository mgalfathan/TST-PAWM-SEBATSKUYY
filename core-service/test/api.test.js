// Tes end-to-end: node --test test/
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'parkirin-')), 'db.json');
process.env.SENSOR_API_KEY = 'test-sensor';
const app = require('../src/server');

let server;
let base;
before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}/api`; r(); }); }));
after(() => server.close());

async function call(method, url, { token, body, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

let driver;
let officer;

test('health & public availability tanpa login', async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  const pub = await call('GET', '/public/availability?near=-6.893,107.611&radiusKm=1');
  assert.equal(pub.status, 200);
  assert.equal(pub.body.version, 'v1');
  assert.ok(pub.body.data.every((z) => z.distanceKm <= 1));
});

test('auth: login, validasi register, role', async () => {
  const bad = await call('POST', '/auth/login', { body: { email: 'driver@parkirin.id', password: 'salah' } });
  assert.equal(bad.status, 401);
  driver = (await call('POST', '/auth/login', { body: { email: 'driver@parkirin.id', password: 'parkirin123' } })).body.token;
  officer = (await call('POST', '/auth/login', { body: { email: 'petugas@parkirin.id', password: 'parkirin123' } })).body.token;
  assert.ok(driver && officer);
  const reg = await call('POST', '/auth/register', { body: { name: 'A', email: 'bukan-email', password: '123' } });
  assert.equal(reg.status, 422);
  assert.ok(reg.body.error.details.email && reg.body.error.details.password && reg.body.error.details.name);
  assert.equal((await call('GET', '/zones')).status, 401);
  assert.equal((await call('GET', '/enforcement/violations', { token: driver })).status, 403);
});

test('alur reservasi -> check-in -> check-out -> bayar', async () => {
  const zones = await call('GET', '/zones', { token: driver });
  assert.equal(zones.status, 200);
  const zone = zones.body.data.find((z) => z.freeSlots > 0);
  const before = zone.freeSlots;

  const r = await call('POST', '/reservations', { token: driver, body: { zoneId: zone.id, plateNumber: 'd 1234 abc' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.reservation.plateNumber, 'D 1234 ABC');
  const dup = await call('POST', '/reservations', { token: driver, body: { zoneId: zone.id, plateNumber: 'D 1234 ABC' } });
  assert.equal(dup.status, 409);
  const after = await call('GET', `/zones/${zone.id}`, { token: driver });
  assert.equal(after.body.freeSlots, before - 1);

  const s = await call('POST', '/sessions', { token: driver, body: { zoneId: zone.id, plateNumber: 'D 1234 ABC' } });
  assert.equal(s.status, 201);
  assert.equal(s.body.session.slotId, r.body.reservation.slotId);
  assert.equal((await call('POST', `/sessions/${s.body.session.id}/pay`, { token: driver, body: { method: 'qris' } })).status, 409);

  const end = await call('POST', `/sessions/${s.body.session.id}/end`, { token: driver });
  assert.equal(end.status, 200);
  assert.equal(end.body.session.amount, s.body.session.tariffPerHour);
  const pay = await call('POST', `/sessions/${s.body.session.id}/pay`, { token: driver, body: { method: 'qris' } });
  assert.equal(pay.status, 201);
  assert.equal(pay.body.session.status, 'paid');
});

test('sensor + penegakan', async () => {
  const itb = (await call('GET', '/zones/Z-ITB', { token: driver })).body;
  const slotId = itb.slots.find((x) => x.status === 'free').id;
  assert.equal((await call('PATCH', `/slots/${slotId}/sensor`, { body: { occupied: true } })).status, 401);
  const sensor = await call('PATCH', `/slots/${slotId}/sensor`, { headers: { 'X-Sensor-Key': 'test-sensor' }, body: { occupied: true, plateNumber: 'B 99 ZZ' } });
  assert.equal(sensor.status, 200);
  const v = await call('GET', '/enforcement/violations', { token: officer });
  assert.ok(v.body.data.some((x) => x.slotId === slotId));
  const rec = await call('POST', '/enforcement/violations', { token: officer, body: { slotId, action: 'teguran' } });
  assert.equal(rec.status, 201);
});

test('seed realistis + simulator menjaga konsistensi', async () => {
  const db = require('../src/db');
  const { tick } = require('../src/simulator');
  const state = db.load();
  assert.equal(state.zones.length, 8);
  assert.ok(state.slots.length > 150);
  assert.ok(state.sessions.some((s) => s.userId === 'U-1' && s.status === 'paid'));
  for (let i = 0; i < 5; i++) tick(new Date(Date.now() + i * 5 * 60000));
  const active = state.sessions.filter((s) => s.status === 'active');
  // Tidak ada dua sesi aktif di slot yang sama, dan slot sesi aktif selalu terisi.
  assert.equal(new Set(active.map((s) => s.slotId)).size, active.length);
  for (const s of active) assert.equal(state.slots.find((x) => x.id === s.slotId).status, 'occupied');
});

test('tarif dinamis tetap dalam batas regulasi', async () => {
  const zones = (await call('GET', '/zones', { token: driver })).body.data;
  for (const z of zones) {
    const t = (await call('GET', `/zones/${z.id}/tariff`, { token: driver })).body;
    assert.ok(t.perHour >= t.bounds.min && t.perHour <= t.bounds.max);
  }
});

test('API key: tanpa key boleh, key salah 401, key valid tercatat', async () => {
  const admin = (await call('POST', '/auth/login', { body: { email: 'admin@parkirin.id', password: 'parkirin123' } })).body.token;
  assert.equal((await call('POST', '/admin/api-keys', { token: driver, body: { group: 'fah' } })).status, 403);
  const created = await call('POST', '/admin/api-keys', { token: admin, body: { group: 'fah', contact: 'issue github' } });
  assert.equal(created.status, 201);
  assert.match(created.body.apiKey, /^pk_[0-9a-f]{32}$/);
  assert.equal((await call('POST', '/admin/api-keys', { token: admin, body: { group: 'fah' } })).status, 409);

  assert.equal((await call('GET', '/public/availability', { headers: { 'X-API-Key': 'pk_salah' } })).status, 401);
  const ok = await call('GET', '/public/availability', { headers: { 'X-API-Key': created.body.apiKey } });
  assert.equal(ok.status, 200);
  const list = await call('GET', '/admin/api-keys', { token: admin });
  const fah = list.body.data.find((k) => k.group === 'fah');
  assert.equal(fah.usage.total, 1);
  assert.equal(JSON.stringify(list.body).includes(created.body.apiKey), false);

  const revoked = await call('POST', `/admin/api-keys/${fah.id}/revoke`, { token: admin });
  assert.ok(revoked.body.revokedAt);
  assert.equal((await call('GET', '/public/availability', { headers: { 'X-API-Key': created.body.apiKey } })).status, 401);
});

test('rate limit publik tanpa key: 429 + Retry-After', async () => {
  let last;
  for (let i = 0; i < 40; i++) {
    last = await fetch(`${base}/public/availability/Z-ITB`, { headers: { 'X-Real-IP': '203.0.113.9' } });
    if (last.status === 429) break;
  }
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get('retry-after')) > 0);
  assert.equal((await last.json()).error.code, 'RATE_LIMITED');
});

test('Swagger UI dan openapi.yaml tersedia', async () => {
  const docs = await fetch(`${base}/docs/`);
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/i);
  const spec = await fetch(`${base}/openapi.yaml`);
  assert.equal(spec.status, 200);
  assert.match(await spec.text(), /openapi: 3\.0\.3/);
});

test('perantara JamHijau: cache, data lama, 429, validasi', async () => {
  const partners = require('../src/routes/partners');
  const sample = { location: { lat: -6.89, lon: 107.61, timezone: 'Asia/Jakarta' }, profile: 'umum', generatedAt: '2026-12-02T09:39:00+07:00', greenWindow: null, hours: [{ time: '2026-12-02T10:00:00+07:00', level: 'KUNING' }] };
  let calls = 0;
  let mode = 'ok';
  partners.setFetcher(async () => {
    calls += 1;
    if (mode === 'down') throw new TypeError('fetch failed');
    if (mode === '429') return new Response('{}', { status: 429, headers: { 'Retry-After': '30' } });
    if (mode === 'html') return new Response('<html>bad gateway</html>', { status: 502 });
    return new Response(JSON.stringify(sample), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  assert.equal((await call('GET', '/partners/air?lat=-6.8933&lon=107.6105')).status, 401);
  assert.equal((await call('GET', '/partners/air?lat=abc&lon=107.6', { token: driver })).status, 422);

  const first = await call('GET', '/partners/air?lat=-6.8933&lon=107.6105', { token: driver });
  assert.equal(first.status, 200);
  assert.equal(first.body.data.hours[0].level, 'KUNING');
  assert.equal(first.body.cached, false);
  const again = await call('GET', '/partners/air?lat=-6.8931&lon=107.6104', { token: driver });
  assert.equal(again.body.cached, true); // koordinat dibulatkan, jadi kena cache
  assert.equal(calls, 1);

  mode = 'down'; // koordinat lain tanpa cache -> 502
  assert.equal((await call('GET', '/partners/air?lat=-6.92&lon=107.61', { token: driver })).status, 502);
  mode = 'html';
  assert.equal((await call('GET', '/partners/air?lat=-6.93&lon=107.61', { token: driver })).body.error.code, 'PARTNER_BAD_RESPONSE');
  mode = '429';
  const limited = await fetch(`${base}/partners/air?lat=-6.94&lon=107.61`, { headers: { Authorization: `Bearer ${driver}` } });
  assert.equal(limited.status, 503);
  assert.equal(limited.headers.get('retry-after'), '30');
  const before = calls;
  mode = 'ok'; // masih dalam jendela Retry-After: tidak memanggil JamHijau
  assert.equal((await call('GET', '/partners/air?lat=-6.95&lon=107.61', { token: driver })).status, 503);
  assert.equal(calls, before);
});
