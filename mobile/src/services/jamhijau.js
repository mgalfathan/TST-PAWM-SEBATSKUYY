// Client JamHijau (kelompok fah): https://fah.stei.site/api/docs
// GET /risk?lat=&lon=&profile= -> prakiraan risiko 24 jam (HIJAU/KUNING/MERAH) + jam hijau.
// App memanggil lewat server ParkirIn: GET /api/partners/air (key JamHijau disimpan di server).
import { JAMHIJAU } from '../config';
import { ApiError } from './http';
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

// requester(path) memanggil API ParkirIn sendiri (dengan token login), lihat ApiService.
export async function getAirRisk(lat, lon, profile = 'umum', requester) {
  // Koordinat dibulatkan 2 desimal seperti di JamHijau, jadi zona yang berdekatan berbagi cache.
  const la = Number(lat).toFixed(2);
  const lo = Number(lon).toFixed(2);
  const key = `jamhijau:${la}:${lo}:${profile}`;
  const result = await cached(key, JAMHIJAU.cacheMinutes * 60000, async () => {
    const res = await requester(`${JAMHIJAU.proxyPath}?lat=${la}&lon=${lo}&profile=${encodeURIComponent(profile)}`);
    return { ...summarizeRisk(res?.data), serverStale: !!res?.stale };
  });
  const { serverStale, ...data } = result.data;
  return { ...data, fetchedAt: result.fetchedAt, stale: result.stale || serverStale };
}
