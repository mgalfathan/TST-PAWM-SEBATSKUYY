// Simulasi sensor IoT + kamera ANPR. Setiap beberapa menit, okupansi tiap zona digeser
// mendekati profil jam tersebut: ada kendaraan masuk (sesi baru) dan keluar (sesi selesai
// + dibayar). Slot milik pengguna asli (reservasi/sesi dari aplikasi) tidak disentuh.
const db = require('./db');
const { ZONES, makePlate, targetOccupancy } = require('./seedData');
const { computeTariff } = require('./domain');

const MIN = 60000;
const KEEP_DAYS = 3; // riwayat sesi ANPR lebih lama dari ini dihapus supaya file tidak membengkak
const zoneMeta = Object.fromEntries(ZONES.map((z) => [z.id, z]));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function tick(now = new Date()) {
  const state = db.load();
  const iso = now.toISOString();
  const active = new Map(state.sessions.filter((s) => s.status === 'active').map((s) => [s.slotId, s]));
  const plates = new Set([...active.values()].map((s) => s.plateNumber));
  let changes = 0;

  for (const zone of state.zones) {
    const meta = zoneMeta[zone.id];
    if (!meta) continue;
    const zs = state.slots.filter((s) => s.zoneId === zone.id);
    const occupied = zs.filter((s) => s.status === 'occupied');
    const target = Math.min(0.97, Math.max(0.02, targetOccupancy(meta, now) + (Math.random() - 0.5) * 0.08));
    let delta = Math.round(target * zs.length) - occupied.length;
    const maxStep = Math.max(1, Math.ceil(zs.length * 0.15));
    delta = Math.max(-maxStep, Math.min(maxStep, delta));
    // Pergantian kecil walau okupansi sudah pas, supaya data terus bergerak.
    const churn = delta === 0 && Math.random() < 0.4 ? 1 : 0;

    // Kendaraan keluar: hanya kendaraan ANPR atau tanpa sesi.
    const leavable = occupied.filter((s) => !active.has(s.id) || active.get(s.id).userId === 'U-0');
    for (let i = 0; i < Math.max(0, -delta) + churn && leavable.length; i++) {
      const slot = leavable.splice(Math.floor(Math.random() * leavable.length), 1)[0];
      const s = active.get(slot.id);
      if (s) {
        const minutes = Math.max(1, Math.round((now - new Date(s.startedAt)) / MIN));
        Object.assign(s, { status: 'paid', endedAt: iso, durationMinutes: minutes, amount: Math.ceil(minutes / 60) * s.tariffPerHour });
        state.payments.push({
          id: db.nextId('payment', 'P'), sessionId: s.id, userId: s.userId, amount: s.amount,
          method: Math.random() < 0.7 ? 'qris' : 'ewallet', gatewayRef: `MOCK-${now.getTime().toString(36).toUpperCase()}${i}`,
          status: 'success', paidAt: iso,
        });
        active.delete(slot.id);
        plates.delete(s.plateNumber);
      }
      Object.assign(slot, { status: 'free', plateNumber: null, updatedAt: iso });
      changes += 1;
    }

    // Kendaraan masuk ke slot kosong (slot reservasi tidak dipakai).
    const free = zs.filter((s) => s.status === 'free');
    for (let i = 0; i < Math.max(0, delta) + churn && free.length; i++) {
      const slot = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      let plate = makePlate(Math.random);
      while (plates.has(plate)) plate = makePlate(Math.random);
      Object.assign(slot, { status: 'occupied', plateNumber: plate, updatedAt: iso });
      changes += 1;
      if (meta.kind === 'on_street' && Math.random() < 0.05) continue; // parkir tanpa sesi
      const s = {
        id: db.nextId('session', 'S'), userId: 'U-0', zoneId: zone.id, slotId: slot.id, slotCode: slot.code,
        plateNumber: plate, reservationId: null, tariffPerHour: computeTariff(zone, now).perHour, status: 'active',
        startedAt: iso, endedAt: null, durationMinutes: null, amount: null,
      };
      state.sessions.push(s);
      active.set(slot.id, s);
      plates.add(plate);
    }
  }

  // Bersihkan riwayat ANPR lama.
  const cutoff = now.getTime() - KEEP_DAYS * 86400000;
  const dropped = new Set(
    state.sessions.filter((s) => s.userId === 'U-0' && s.status === 'paid' && Date.parse(s.endedAt) < cutoff).map((s) => s.id),
  );
  if (dropped.size) {
    state.sessions = state.sessions.filter((s) => !dropped.has(s.id));
    state.payments = state.payments.filter((p) => !dropped.has(p.sessionId));
  }

  if (changes || dropped.size) db.save();
  return { changes, pruned: dropped.size };
}

function start(intervalMinutes) {
  const ms = Math.max(1, intervalMinutes) * MIN;
  const timer = setInterval(() => {
    try {
      tick();
    } catch (err) {
      console.error('[simulator]', err);
    }
  }, ms);
  timer.unref();
  console.log(`[simulator] sensor & ANPR disimulasikan tiap ${intervalMinutes} menit`);
  return timer;
}

module.exports = { tick, start };
