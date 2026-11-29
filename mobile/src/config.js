// Atur lewat file .env di folder mobile (variabel EXPO_PUBLIC_* dibaca saat build).

// Microservice ParkirIn sendiri (di STB, lewat Cloudflare Tunnel)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://sebatskuy.site/api';

// Kelompok fah (K02): JamHijau, kualitas udara & jam aman beraktivitas di luar
export const JAMHIJAU = {
  name: 'JamHijau (kelompok fah)',
  baseUrl: process.env.EXPO_PUBLIC_JAMHIJAU_URL || 'https://fah.stei.site/api',
  // Opsional. Tanpa key: 30 request/menit per IP. Dengan key: 120 request/menit.
  apiKey: process.env.EXPO_PUBLIC_JAMHIJAU_KEY || '',
  cacheMinutes: 15,
};

// Kelompok Dine-N-Dash: rencana makan sebelum kelas di kampus ITB.
// Kosongkan URL selama API publik mereka belum online: app memakai mock sesuai kontrak mereka.
export const DINENDASH = {
  name: 'Dine-N-Dash',
  baseUrl: process.env.EXPO_PUBLIC_DINENDASH_URL || '',
  cacheMinutes: 30,
};

export const REQUEST_TIMEOUT_MS = 10000;
