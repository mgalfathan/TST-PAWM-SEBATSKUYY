// Data awal ParkirIn yang dibuat mendekati kondisi nyata Kota Bandung.
// - Nama jalan, kecamatan, dan koordinat diambil dari lokasi asli.
// - Tarif dasar mengacu Perwal Bandung No. 66/2021 (tepi jalan: pusat kota Rp5.000,
//   penyangga Rp4.000 untuk mobil) dan Kepwal 551/Kep.3132-Dishub/2022 (luar badan
//   jalan Rp4.000-7.000). Pemetaan tiap ruas jalan ke kelas tarif adalah asumsi tim.
// - Jumlah slot, okupansi, plat nomor, dan riwayat transaksi adalah data simulasi.

// Profil okupansi per jam (WIB, 0-23) dalam persen, hari kerja dan akhir pekan.
const PROFILES = {
  kampus: {
    weekday: [6, 5, 5, 5, 5, 8, 18, 50, 82, 92, 94, 92, 86, 90, 88, 80, 66, 48, 32, 24, 18, 12, 9, 7],
    weekend: [5, 5, 5, 5, 5, 6, 8, 14, 22, 30, 36, 38, 36, 34, 32, 30, 28, 24, 20, 16, 12, 9, 7, 6],
  },
  wisata: {
    weekday: [12, 8, 6, 5, 5, 6, 10, 18, 28, 38, 50, 64, 74, 70, 62, 60, 66, 76, 86, 90, 84, 66, 40, 22],
    weekend: [18, 12, 8, 6, 5, 6, 10, 20, 36, 54, 70, 84, 92, 94, 90, 88, 90, 94, 97, 96, 90, 74, 48, 28],
  },
  komersial: {
    weekday: [8, 6, 5, 5, 5, 8, 16, 42, 66, 80, 86, 88, 84, 86, 84, 80, 76, 72, 66, 58, 46, 30, 18, 10],
    weekend: [10, 8, 6, 5, 5, 6, 10, 20, 36, 56, 72, 82, 86, 88, 86, 84, 80, 78, 74, 66, 52, 34, 20, 12],
  },
  kuliner: {
    weekday: [16, 10, 6, 5, 5, 6, 12, 22, 30, 36, 46, 76, 90, 82, 56, 46, 50, 68, 88, 94, 86, 66, 42, 24],
    weekend: [22, 14, 8, 6, 5, 6, 14, 30, 44, 54, 66, 86, 95, 92, 74, 64, 68, 82, 94, 97, 92, 76, 50, 30],
  },
  mall: {
    weekday: [4, 3, 3, 3, 3, 3, 4, 6, 10, 18, 30, 42, 54, 56, 52, 50, 56, 66, 74, 72, 60, 36, 12, 6],
    weekend: [5, 4, 3, 3, 3, 3, 4, 6, 12, 26, 50, 70, 84, 90, 90, 88, 88, 90, 92, 88, 72, 44, 16, 8],
  },
};

const ZONES = [
  {
    id: 'Z-BRAGA', name: 'Jl. Braga', code: 'BRAGA',
    address: 'Jl. Braga (Jl. Naripan - Jl. Suniaraja)', district: 'Sumur Bandung',
    lat: -6.9175, lng: 107.6093, kind: 'on_street', tariffClass: 'pusat_kota', profile: 'wisata',
    operatingHours: '07.00-23.00', baseTariff: 5000, minTariff: 4000, maxTariff: 10000,
    sides: { A: 12, B: 12 }, disabled: 1,
  },
  {
    id: 'Z-ASIAAFRIKA', name: 'Jl. Asia Afrika (Gedung Merdeka)', code: 'ASAF',
    address: 'Jl. Asia Afrika (Jl. Braga - Jl. Cikapundung Barat)', district: 'Sumur Bandung',
    lat: -6.9211, lng: 107.6094, kind: 'on_street', tariffClass: 'pusat_kota', profile: 'wisata',
    operatingHours: '07.00-22.00', baseTariff: 5000, minTariff: 4000, maxTariff: 10000,
    sides: { A: 10, B: 8 }, disabled: 1,
  },
  {
    id: 'Z-DAGO', name: 'Jl. Ir. H. Juanda (Dago)', code: 'DAGO',
    address: 'Jl. Ir. H. Juanda (Simpang Dago - Jl. Dayang Sumbi)', district: 'Coblong',
    lat: -6.8853, lng: 107.6134, kind: 'on_street', tariffClass: 'pusat_kota', profile: 'komersial',
    operatingHours: '07.00-22.00', baseTariff: 5000, minTariff: 4000, maxTariff: 10000,
    sides: { A: 14, B: 14 }, disabled: 1,
  },
  {
    id: 'Z-ITB', name: 'Jl. Ganesha (ITB)', code: 'ITB',
    address: 'Jl. Ganesha (depan Gerbang Utama ITB - Masjid Salman)', district: 'Coblong',
    lat: -6.8933, lng: 107.6105, kind: 'on_street', tariffClass: 'penyangga', profile: 'kampus',
    operatingHours: '06.00-21.00', baseTariff: 4000, minTariff: 3000, maxTariff: 8000,
    sides: { A: 8, B: 8 }, disabled: 1,
  },
  {
    id: 'Z-DIPATIUKUR', name: 'Jl. Dipatiukur (Unpad)', code: 'DPU',
    address: 'Jl. Dipatiukur (Kampus Unpad - Jl. Hayam Wuruk)', district: 'Coblong',
    lat: -6.8908, lng: 107.6172, kind: 'on_street', tariffClass: 'penyangga', profile: 'kampus',
    operatingHours: '06.00-21.00', baseTariff: 4000, minTariff: 3000, maxTariff: 8000,
    sides: { A: 10, B: 10 }, disabled: 1,
  },
  {
    id: 'Z-RIAU', name: 'Jl. L.L.R.E. Martadinata (Riau)', code: 'RIAU',
    address: 'Jl. L.L.R.E. Martadinata (Jl. Banda - Jl. Ranggagading)', district: 'Bandung Wetan',
    lat: -6.9036, lng: 107.6176, kind: 'on_street', tariffClass: 'pusat_kota', profile: 'komersial',
    operatingHours: '07.00-22.00', baseTariff: 5000, minTariff: 4000, maxTariff: 10000,
    sides: { A: 12, B: 12 }, disabled: 1,
  },
  {
    id: 'Z-SULTANAGUNG', name: 'Jl. Sultan Agung', code: 'SAGUNG',
    address: 'Jl. Sultan Agung (Jl. Trunojoyo - Jl. L.L.R.E. Martadinata)', district: 'Bandung Wetan',
    lat: -6.9062, lng: 107.6147, kind: 'on_street', tariffClass: 'pusat_kota', profile: 'kuliner',
    operatingHours: '09.00-23.00', baseTariff: 5000, minTariff: 4000, maxTariff: 10000,
    sides: { A: 8, B: 6 }, disabled: 1,
  },
  {
    id: 'Z-CIWALK', name: 'Gedung Parkir Cihampelas Walk', code: 'CIWALK',
    address: 'Jl. Cihampelas No. 160, Cipaganti', district: 'Coblong',
    lat: -6.8936, lng: 107.6053, kind: 'off_street', tariffClass: 'luar_badan_jalan', profile: 'mall',
    operatingHours: '10.00-22.00', baseTariff: 5000, minTariff: 4000, maxTariff: 7000,
    levels: { P1: 14, P2: 14, P3: 12 }, disabled: 2, ev: 2,
  },
];

// Nama pengguna fiktif.
const DRIVERS = [
  { name: 'Rizky Pratama', email: 'rizky@parkirin.id', vehicles: ['D 1873 AFK'] },
  { name: 'Salsabila Putri', email: 'salsa@parkirin.id', vehicles: ['D 1452 VBN'] },
  { name: 'Andreas Gunawan', email: 'andreas@parkirin.id', vehicles: ['B 2817 TJR'] },
  { name: 'Nurul Hidayah', email: 'nurul@parkirin.id', vehicles: ['D 1209 UDZ'] },
  { name: 'Dimas Arya Saputra', email: 'dimas@parkirin.id', vehicles: ['D 1665 SAL', 'D 5521 ZA'] },
];

// PRNG deterministik supaya seed sama setiap kali dibuat (dan tes stabil).
function rng(seed = 18224084) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
// Komposisi plat: mayoritas D (Bandung Raya), sebagian B (Jabodetabek), sisanya Jabar lain.
function makePlate(rand) {
  const r = rand();
  const region = r < 0.74 ? 'D' : r < 0.9 ? 'B' : ['F', 'E', 'Z', 'T'][Math.floor(rand() * 4)];
  const num = region === 'D' ? 1000 + Math.floor(rand() * 8999) : 100 + Math.floor(rand() * 9899);
  const len = rand() < 0.75 ? 3 : 2;
  let suffix = '';
  for (let i = 0; i < len; i++) suffix += LETTERS[Math.floor(rand() * LETTERS.length)];
  return `${region} ${num} ${suffix}`;
}

function wibParts(date) {
  const d = new Date(date.getTime() + 7 * 3600000);
  return { hour: d.getUTCHours(), minute: d.getUTCMinutes(), day: d.getUTCDay() };
}

// Target okupansi (0-1) untuk satu zona pada waktu tertentu, diinterpolasi per menit.
function targetOccupancy(zone, date = new Date()) {
  const p = PROFILES[zone.profile] || PROFILES.komersial;
  const { hour, minute, day } = wibParts(date);
  const table = day === 0 || day === 6 ? p.weekend : p.weekday;
  const a = table[hour];
  const b = table[(hour + 1) % 24];
  return (a + ((b - a) * minute) / 60) / 100;
}

function buildSlots(zone, nowIso) {
  const slots = [];
  let n = 0;
  const groups = zone.levels || zone.sides;
  for (const [group, count] of Object.entries(groups)) {
    for (let i = 1; i <= count; i++) {
      n += 1;
      slots.push({
        id: `${zone.id}-${String(n).padStart(2, '0')}`,
        zoneId: zone.id,
        code: `${zone.code}-${group}${String(i).padStart(2, '0')}`,
        group,
        type: 'regular',
        status: 'free',
        plateNumber: null,
        updatedAt: nowIso,
      });
    }
  }
  // Slot khusus di ujung (dekat akses): disabilitas, lalu pengisian kendaraan listrik.
  let idx = 0;
  for (let i = 0; i < (zone.disabled || 0); i++) slots[idx++].type = 'disabilitas';
  for (let i = 0; i < (zone.ev || 0); i++) slots[idx++].type = 'ev';
  return slots;
}

module.exports = { PROFILES, ZONES, DRIVERS, rng, makePlate, targetOccupancy, buildSlots, wibParts };
