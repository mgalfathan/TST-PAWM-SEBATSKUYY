// Client JamHijau (kelompok fah): https://fah.stei.site/api/docs
// GET /risk?lat=&lon=&profile= -> prakiraan risiko 24 jam (HIJAU/KUNING/MERAH) + jam hijau.
// Dipanggil langsung dari app tanpa API key (endpoint publik, dibatasi 30/menit per IP).
import { JAMHIJAU } from '../config';
import { ApiError, request } from './http';
import { cached } from './cache';

export const HEALTH_PROFILES = [
  { value: 'umum', label: 'Umum' },
  { value: 'asma', label: 'Asma' },
  { value: 'lansia', label: 'Lansia' },
  { value: 'ibu_hamil', label: 'Ibu Hamil' },
  { value: 'anak', label: 'Anak' },
];

const LEVEL_TEXT = {
  HIJAU: 'Aman jalan kaki dari tempat parkir',
  KUNING: 'Waspada, batasi aktivitas berat di luar',
  MERAH: 'Sebaiknya langsung masuk ruangan',
};

// "2026-11-29T19:00:00+07:00" -> "19.00" (jam lokal lokasi, tanpa bergantung zona waktu HP)
export function clockOf(iso) {
  const m = /T(\d{2}):(\d{2})/.exec(String(iso || ''));
  return m ? `${m[1]}.${m[2]}` : '-';
}

// Ubah respons JamHijau jadi bentuk yang dipakai layar ParkirIn (Anti-Corruption Layer kecil).
export function summarizeRisk(raw) {
  if (!raw || !Array.isArray(raw.hours) || raw.hours.length === 0) {
    throw new ApiError(0, 'BAD_RESPONSE', 'Data JamHijau tidak lengkap.');
  }
  const now = raw.hours[0];
  return {
    profile: raw.profile,
    level: now.level ?? null, // null = data tidak lengkap, JamHijau tidak menebak
    advice: now.level ? LEVEL_TEXT[now.level] : 'Data risiko belum tersedia untuk jam ini.',
    generatedAt: raw.generatedAt ? clockOf(raw.generatedAt) : null,
    timezone: raw.location?.timezone || null,
    ispu: now.ispu ?? null,
    ispuCategory: now.ispuCategory ?? null,
    uvIndex: now.uvIndex ?? null,
    temperature: now.temperature ?? null,
    heatIndex: now.heatIndex ?? null,
    missing: now.missing || [],
    greenWindow: raw.greenWindow
      ? { start: clockOf(raw.greenWindow.start), end: clockOf(raw.greenWindow.end), hours: raw.greenWindow.hours }
      : null,
    greenWindowText: raw.greenWindow
      ? `Waktu terbaik di luar ${clockOf(raw.greenWindow.start)}–${clockOf(raw.greenWindow.end)}`
      : 'Tidak ada rentang hijau di prakiraan ini',
    nextHours: raw.hours.slice(0, 6).map((h) => ({ time: clockOf(h.time), level: h.level ?? null })),
    source: raw.source || 'Open-Meteo',
  };
}

// Kalau JamHijau membalas 429, berhenti memanggil sampai Retry-After habis (default 60 detik).
let blockedUntil = 0;
export function resetRateLimit() {
  blockedUntil = 0;
}

export async function getAirRisk(lat, lon, profile = 'umum') {
  // Koordinat dibulatkan 2 desimal seperti di JamHijau, jadi zona yang berdekatan berbagi cache.
  const la = Number(lat).toFixed(2);
  const lo = Number(lon).toFixed(2);
  const key = `jamhijau:${la}:${lo}:${profile}`;
  const result = await cached(key, JAMHIJAU.cacheMinutes * 60000, async () => {
    if (Date.now() < blockedUntil) {
      throw new ApiError(429, 'RATE_LIMITED', 'Layanan udara sedang membatasi permintaan. Coba lagi sebentar.');
    }
    try {
      const raw = await request(`${JAMHIJAU.baseUrl}/risk?lat=${la}&lon=${lo}&profile=${encodeURIComponent(profile)}`);
      return summarizeRisk(raw);
    } catch (e) {
      if (e.status === 429) blockedUntil = Date.now() + (e.retryAfter || 60) * 1000;
      throw e;
    }
  });
  return { ...result.data, fetchedAt: result.fetchedAt, stale: result.stale };
}
