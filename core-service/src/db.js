// Penyimpanan sederhana berbasis file JSON (tanpa native dependency, aman di STB ARM).
// Data disimpan di volume Docker supaya tidak hilang saat container di-restart.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const config = require('./config');

let state = null;
let saveTimer = null;

const { ZONES, DRIVERS, rng, makePlate, targetOccupancy, buildSlots } = require('./seedData');

const SEED_VERSION = 2;
const MIN = 60000;

// Tarif historis: logika sama dengan domain.computeTariff, okupansi dari profil zona.
function tariffAt(zone, date, occupancy) {
  let m = occupancy < 0.5 ? 0.8 : occupancy <= 0.8 ? 1.0 : 1.5;
  const h = (date.getUTCHours() + 7) % 24;
  if ((h >= 7 && h < 9) || (h >= 16 && h < 19)) m += 0.2;
  const rounded = Math.round((zone.baseTariff * m) / 500) * 500;
  return Math.min(zone.maxTariff, Math.max(zone.minTariff, rounded));
}

// Geser waktu ke jam operasional terdekat (WIB) supaya riwayat masuk akal.
function atWib(baseMs, daysAgo, hour, minute) {
  const d = new Date(baseMs - daysAgo * 86400000);
  d.setUTCHours(hour - 7, minute, 0, 0);
  return d;
}

function seed(now = new Date()) {
  const rand = rng();
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const demoHash = hash('parkirin123');
  const nowMs = now.getTime();
  const iso = (ms) => new Date(ms).toISOString();

  const zones = ZONES.map(({ sides, levels, disabled, ev, ...z }) => ({ ...z }));
  const slots = ZONES.flatMap((z) => buildSlots(z, now.toISOString()));
  const zoneById = Object.fromEntries(ZONES.map((z) => [z.id, z]));

  const users = [
    { id: 'U-0', name: 'Kendaraan Umum (ANPR)', email: 'anpr@system.parkirin.id', passwordHash: hash(String(rand())), role: 'driver', vehicles: [] },
    { id: 'U-1', name: 'Pengendara Demo', email: 'driver@parkirin.id', passwordHash: demoHash, role: 'driver', vehicles: ['D 1234 ABC', 'D 4821 KF'] },
    { id: 'U-2', name: 'Asep Kurniawan (Dishub)', email: 'petugas@parkirin.id', passwordHash: demoHash, role: 'officer', vehicles: [] },
    { id: 'U-3', name: 'Admin Kota', email: 'admin@parkirin.id', passwordHash: demoHash, role: 'admin', vehicles: [] },
    ...DRIVERS.map((d, i) => ({ id: `U-${i + 4}`, ...d, passwordHash: demoHash, role: 'driver' })),
  ];
  const registered = users.filter((u) => Number(u.id.slice(2)) >= 4);

  const sessions = [];
  const payments = [];
  const reservations = [];
  const violations = [];
  const activePlates = new Set();

  function addSession(s) { sessions.push(s); return s; }
  function finish(s, endMs, method) {
    const minutes = Math.max(1, Math.round((endMs - Date.parse(s.startedAt)) / MIN));
    s.endedAt = iso(endMs);
    s.durationMinutes = minutes;
    s.amount = Math.ceil(minutes / 60) * s.tariffPerHour;
    s.status = 'paid';
    payments.push({ sessionId: s, userId: s.userId, amount: s.amount, method, status: 'success', paidAt: iso(endMs + between(1, 4) * MIN) });
  }

  // 1) Kondisi sekarang: okupansi tiap zona mengikuti profil jam ini.
  for (const z of ZONES) {
    const zs = slots.filter((s) => s.zoneId === z.id);
    const target = Math.min(0.97, Math.max(0.03, targetOccupancy(z, now) + (rand() - 0.5) * 0.12));
    const count = Math.round(target * zs.length);
    // Slot reguler lebih dulu terisi, slot khusus terisi lebih jarang.
    const order = zs.slice().sort((a, b) => (a.type === 'regular' ? 0 : 1) - (b.type === 'regular' ? 0 : 1) + (rand() - 0.5) * 1.5);
    for (const slot of order.slice(0, count)) {
      const maxStay = z.profile === 'kampus' ? 300 : z.profile === 'mall' ? 200 : 150;
      const startMs = nowMs - between(8, maxStay) * MIN;
      let plate = makePlate(rand);
      while (activePlates.has(plate)) plate = makePlate(rand);
      slot.status = 'occupied';
      slot.updatedAt = iso(startMs);
      // Sekitar 7% kendaraan di tepi jalan parkir tanpa sesi (kandidat pelanggaran).
      if (z.kind === 'on_street' && rand() < 0.07) {
        slot.plateNumber = plate;
        continue;
      }
      let userId = 'U-0';
      const owner = rand() < 0.2 ? pick(registered) : null;
      if (owner && !owner.vehicles.some((v) => activePlates.has(v))) {
        userId = owner.id;
        plate = owner.vehicles[0];
      }
      activePlates.add(plate);
      slot.plateNumber = plate;
      addSession({
        userId, zoneId: z.id, slotId: slot.id, slotCode: slot.code, plateNumber: plate, reservationId: null,
        tariffPerHour: tariffAt(z, new Date(startMs), target), status: 'active',
        startedAt: iso(startMs), endedAt: null, durationMinutes: null, amount: null,
      });
    }
    // Satu reservasi aktif di zona yang ramai (masih dalam batas tunggu 15 menit).
    if (target > 0.6) {
      const free = zs.find((s) => s.status === 'free' && s.type === 'regular');
      const owner = registered.find((u) => !u.vehicles.some((v) => activePlates.has(v)));
      if (free && owner) {
        const created = nowMs - between(2, 8) * MIN;
        free.status = 'reserved';
        free.updatedAt = iso(created);
        activePlates.add(owner.vehicles[0]);
        reservations.push({
          userId: owner.id, zoneId: z.id, slotId: free.id, slotCode: free.code, plateNumber: owner.vehicles[0],
          tariffPerHour: tariffAt(z, now, target), status: 'active', createdAt: iso(created), expiresAt: iso(created + 15 * MIN),
        });
      }
    }
  }

  // 2) Riwayat 24 jam terakhir dari kamera ANPR (sudah selesai dan dibayar).
  for (const z of ZONES) {
    const zs = slots.filter((s) => s.zoneId === z.id);
    const trips = Math.round(zs.length * 0.6);
    for (let i = 0; i < trips; i++) {
      const startMs = nowMs - between(3 * 60, 24 * 60) * MIN;
      const occ = targetOccupancy(z, new Date(startMs));
      if (occ < 0.15 && rand() < 0.8) continue; // jarang ada yang parkir tengah malam
      const slot = pick(zs);
      const s = addSession({
        userId: 'U-0', zoneId: z.id, slotId: slot.id, slotCode: slot.code, plateNumber: makePlate(rand), reservationId: null,
        tariffPerHour: tariffAt(z, new Date(startMs), occ), status: 'active', startedAt: iso(startMs), endedAt: null, durationMinutes: null, amount: null,
      });
      finish(s, Math.min(nowMs - 10 * MIN, startMs + between(20, 170) * MIN), pick(['qris', 'qris', 'ewallet']));
    }
  }

  // 3) Riwayat akun terdaftar, termasuk akun demo (dua minggu terakhir).
  const plans = [
    ['U-1', 'D 1234 ABC', 'Z-ITB', 1, 7, 40, 190, true],
    ['U-1', 'D 1234 ABC', 'Z-SULTANAGUNG', 2, 19, 5, 75, false],
    ['U-1', 'D 1234 ABC', 'Z-ITB', 4, 9, 55, 240, true],
    ['U-1', 'D 4821 KF', 'Z-CIWALK', 6, 14, 20, 150, false],
    ['U-1', 'D 1234 ABC', 'Z-DAGO', 8, 11, 10, 95, true],
    ['U-1', 'D 1234 ABC', 'Z-BRAGA', 9, 20, 0, 110, false],
    ['U-1', 'D 1234 ABC', 'Z-ITB', 11, 13, 5, 130, false],
    ['U-1', 'D 4821 KF', 'Z-RIAU', 13, 15, 30, 85, true],
    ['U-4', 'D 1873 AFK', 'Z-DIPATIUKUR', 1, 8, 15, 260, false],
    ['U-5', 'D 1452 VBN', 'Z-BRAGA', 2, 18, 45, 120, true],
    ['U-6', 'B 2817 TJR', 'Z-ASIAAFRIKA', 3, 10, 20, 140, false],
    ['U-7', 'D 1209 UDZ', 'Z-CIWALK', 5, 13, 0, 180, true],
    ['U-8', 'D 1665 SAL', 'Z-RIAU', 7, 16, 10, 70, false],
  ];
  for (const [userId, plate, zoneId, daysAgo, hour, minute, stay, viaReservation] of plans) {
    const z = zoneById[zoneId];
    const start = atWib(nowMs, daysAgo, hour, minute);
    const occ = targetOccupancy(z, start);
    const slot = pick(slots.filter((s) => s.zoneId === zoneId && s.type === 'regular'));
    let reservationId = null;
    let tariff = tariffAt(z, start, occ);
    if (viaReservation) {
      const created = start.getTime() - between(6, 13) * MIN;
      const r = {
        userId, zoneId, slotId: slot.id, slotCode: slot.code, plateNumber: plate, tariffPerHour: tariffAt(z, new Date(created), occ),
        status: 'used', createdAt: iso(created), expiresAt: iso(created + 15 * MIN),
      };
      reservations.push(r);
      reservationId = r;
      tariff = r.tariffPerHour;
    }
    const s = addSession({
      userId, zoneId, slotId: slot.id, slotCode: slot.code, plateNumber: plate, reservationId,
      tariffPerHour: tariff, status: 'active', startedAt: start.toISOString(), endedAt: null, durationMinutes: null, amount: null,
    });
    finish(s, start.getTime() + stay * MIN, rand() < 0.6 ? 'qris' : 'ewallet');
  }
  // Reservasi akun demo yang tidak jadi dipakai.
  const expiredAt = atWib(nowMs, 3, 12, 10).getTime();
  reservations.push({ userId: 'U-1', zoneId: 'Z-BRAGA', slotId: 'Z-BRAGA-07', slotCode: 'BRAGA-A07', plateNumber: 'D 1234 ABC', tariffPerHour: 5000, status: 'expired', createdAt: iso(expiredAt), expiresAt: iso(expiredAt + 15 * MIN) });
  const cancelledAt = atWib(nowMs, 10, 18, 40).getTime();
  reservations.push({ userId: 'U-1', zoneId: 'Z-DAGO', slotId: 'Z-DAGO-12', slotCode: 'DAGO-A12', plateNumber: 'D 1234 ABC', tariffPerHour: 6000, status: 'cancelled', createdAt: iso(cancelledAt), expiresAt: iso(cancelledAt + 15 * MIN) });

  // 4) Catatan penegakan oleh petugas.
  const notes = [
    ['Z-BRAGA', 2, 20, 'teguran', 'Parkir di luar marka, pengemudi kembali setelah ditegur.'],
    ['Z-ASIAAFRIKA', 3, 16, 'tilang', 'Parkir di area larangan depan Gedung Merdeka.'],
    ['Z-DAGO', 5, 11, 'teguran', 'Tidak check-in, langsung memulai sesi lewat aplikasi.'],
    ['Z-SULTANAGUNG', 6, 19, 'derek', 'Menghalangi akses keluar kendaraan lain lebih dari 30 menit.'],
    ['Z-ITB', 8, 10, 'teguran', 'Parkir di slot disabilitas tanpa izin.'],
    ['Z-RIAU', 12, 14, 'tilang', 'Parkir ganda (double parking) saat jam ramai.'],
  ];
  for (const [zoneId, daysAgo, hour, action, note] of notes) {
    const slot = pick(slots.filter((s) => s.zoneId === zoneId));
    violations.push({ slotId: slot.id, zoneId, plateNumber: makePlate(rand), action, note, officerId: 'U-2', createdAt: atWib(nowMs, daysAgo, hour, between(0, 59)).toISOString() });
  }

  // Beri ID berurutan sesuai waktu supaya terlihat seperti transaksi asli.
  const pad = (n) => String(n).padStart(4, '0');
  reservations.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((r, i) => { r.id = `R-${pad(i + 1)}`; });
  sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt)).forEach((s, i) => {
    s.id = `S-${pad(i + 1)}`;
    if (s.reservationId) s.reservationId = s.reservationId.id;
  });
  payments.sort((a, b) => a.paidAt.localeCompare(b.paidAt)).forEach((p, i) => {
    p.id = `P-${pad(i + 1)}`;
    p.sessionId = p.sessionId.id;
    p.gatewayRef = `MOCK-${Date.parse(p.paidAt).toString(36).toUpperCase()}`;
  });
  violations.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((v, i) => { v.id = `V-${pad(i + 1)}`; });

  return {
    seedVersion: SEED_VERSION,
    users,
    zones,
    slots,
    reservations,
    sessions,
    payments,
    violations,
    apiKeys: [],
    apiUsage: {},
    counters: {
      user: users.length - 1, reservation: reservations.length, session: sessions.length,
      payment: payments.length, violation: violations.length, apiKey: 0,
    },
  };
}

function load() {
  if (state) return state;
  const file = path.resolve(config.dataFile);
  if (fs.existsSync(file)) {
    state = JSON.parse(fs.readFileSync(file, 'utf8'));
  } else {
    state = seed();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state, null, 2));
  }
  migrate(state);
  return state;
}

// Tambah field baru ke data lama (data di STB dibuat sebelum fitur API key ada).
function migrate(s) {
  let changed = false;
  // Data versi lama (4 zona dummy) diganti seed baru, API key yang sudah dibuat tetap dipertahankan.
  if (s.seedVersion !== SEED_VERSION) {
    const keep = { apiKeys: s.apiKeys || [], apiUsage: s.apiUsage || {}, apiKey: (s.counters && s.counters.apiKey) || 0 };
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, seed());
    s.apiKeys = keep.apiKeys;
    s.apiUsage = keep.apiUsage;
    s.counters.apiKey = keep.apiKey;
    changed = true;
  }
  if (!Array.isArray(s.apiKeys)) { s.apiKeys = []; changed = true; }
  if (!s.apiUsage || typeof s.apiUsage !== 'object') { s.apiUsage = {}; changed = true; }
  if (s.counters && s.counters.apiKey === undefined) { s.counters.apiKey = 0; changed = true; }
  // Password admin bisa diganti lewat .env supaya akun admin tidak memakai password demo.
  if (process.env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD.startsWith('ganti-')) {
    const admin = s.users.find((u) => u.role === 'admin');
    if (admin && !bcrypt.compareSync(process.env.ADMIN_PASSWORD, admin.passwordHash)) {
      admin.passwordHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10);
      changed = true;
    }
  }
  if (changed) {
    const file = path.resolve(config.dataFile);
    fs.writeFileSync(file, JSON.stringify(s, null, 2));
  }
}

// Tulis ke file dengan sedikit debounce, lewat file sementara supaya tidak korup.
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const file = path.resolve(config.dataFile);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, file);
  }, 100);
}

function nextId(kind, prefix) {
  const db = load();
  db.counters[kind] = (db.counters[kind] || 0) + 1;
  return `${prefix}-${String(db.counters[kind]).padStart(4, '0')}`;
}

module.exports = { load, save, nextId, seed, SEED_VERSION };
