// Atur lewat file .env di folder mobile (variabel EXPO_PUBLIC_* dibaca saat build).

// Microservice ParkirIn sendiri (di STB, lewat Cloudflare Tunnel)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://sebatskuy.stei.site/api';

// Kelompok fah (K02): JamHijau, kualitas udara per jam. Dipanggil langsung dari app
// (layanan integrasi ada di aplikasi mobile, bukan di STB, sesuai spesifikasi tugas).
// Tanpa API key: batas JamHijau 30 permintaan/menit per IP, cukup karena ada cache 15 menit.
export const JAMHIJAU = {
  name: 'JamHijau (kelompok fah)',
  baseUrl: (process.env.EXPO_PUBLIC_JAMHIJAU_URL || 'https://fah.stei.site/api').replace(/\/$/, ''),
  cacheMinutes: 15,
};

// Kelompok Dine-N-Dash: tempat makan sekitar zona dan rencana makan sebelum kelas.
// Mock hanya untuk pengembangan (EXPO_PUBLIC_DINENDASH_MOCK=true), tidak dipakai saat API gagal.
export const DINENDASH = {
  name: 'Dine-N-Dash',
  baseUrl: (process.env.EXPO_PUBLIC_DINENDASH_URL || 'https://tandaihadir.stei.site/api').replace(/\/$/, ''),
  mock: process.env.EXPO_PUBLIC_DINENDASH_MOCK === 'true',
  foodCacheMinutes: 30,
  locationCacheMinutes: 24 * 60,
  foodRadiusM: 800,
  // Pencarian OpenStreetMap di sisi mereka bisa lambat pada request pertama.
  slowTimeoutMs: 30000,
  // Food discover terukur sekitar 32 detik saat cache mereka kosong, jadi diberi batas lebih longgar.
  foodTimeoutMs: 45000,
  // Jumlah zona terdekat yang tempat makannya diambil di belakang layar saat Beranda dibuka.
  foodPrefetchZones: 3,
};

export const REQUEST_TIMEOUT_MS = 10000;
