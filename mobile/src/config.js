// Atur lewat file .env di folder mobile (variabel EXPO_PUBLIC_* dibaca saat build).

// Microservice ParkirIn sendiri (di STB, lewat Cloudflare Tunnel)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://sebatskuy.site/api';

// Kelompok fah (K02): JamHijau, kualitas udara per jam.
// App memanggilnya lewat server ParkirIn (GET /api/partners/air), jadi API key JamHijau
// cukup disimpan di .env STB dan tidak ikut ter-build ke aplikasi.
export const JAMHIJAU = {
  name: 'JamHijau (kelompok fah)',
  proxyPath: '/partners/air',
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
};

export const REQUEST_TIMEOUT_MS = 10000;
