// Client Dine-N-Dash (https://tandaihadir.stei.site/api/docs).
// - GET  /food/restaurants/discover?lat&lon&radius_m  -> tempat makan sekitar zona (data OpenStreetMap)
// - GET  /mobility/locations                         -> gedung kampus ITB (OpenStreetMap)
// - POST /meal-planning/recommendations              -> tempat makan yang masih keburu sebelum kelas
// Mock hanya aktif lewat EXPO_PUBLIC_DINENDASH_MOCK=true. Kalau API gagal, error diteruskan ke layar
// (tidak diganti data tiruan).
import { DINENDASH } from '../config';
import { ApiError, request } from './http';
import { cached, peek } from './cache';
import { MOCK_FOOD, MOCK_LOCATIONS, mockRecommendations } from './dinendashMock';

export const isMock = () => DINENDASH.mock;

const AMENITY = { restaurant: 'Restoran', cafe: 'Kafe', fast_food: 'Cepat Saji', food_court: 'Food Court' };
const CUISINE = {
  regional: 'Masakan Daerah', indonesian: 'Masakan Indonesia', japanese: 'Jepang', chinese: 'Tionghoa', korean: 'Korea',
  coffee_shop: 'Kopi', pizza: 'Pizza', burger: 'Burger', chicken: 'Ayam', sandwich: 'Roti Isi', noodle: 'Mi',
  western: 'Barat', italian: 'Italia', bakery: 'Roti', ice_cream: 'Es Krim', seafood: 'Makanan Laut', thai: 'Thailand',
};
const titleCase = (str) => String(str).replace(/_/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());

// Jarak garis lurus dalam meter.
export function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

// Anti-Corruption Layer: respons discover -> bentuk yang dipakai layar ParkirIn.
export function normalizeFood(raw, lat, lng) {
  if (!raw || !Array.isArray(raw.restaurants)) {
    throw new ApiError(0, 'BAD_RESPONSE', 'Data tempat makan tidak lengkap.');
  }
  const seen = new Set();
  const items = [];
  for (const r of raw.restaurants) {
    if (!r || !r.name || typeof r.lat !== 'number' || typeof r.lon !== 'number') continue;
    const id = `${r.osm_type || 'node'}/${r.osm_id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const cuisine = r.cuisine ? String(r.cuisine).split(';')[0].trim() : null;
    items.push({
      id,
      name: r.name,
      type: AMENITY[r.amenity] || 'Tempat Makan',
      cuisine: cuisine ? CUISINE[cuisine] || titleCase(cuisine) : null,
      openingHours: r.opening_hours || null,
      street: r.street || null,
      lat: r.lat,
      lng: r.lon,
      distanceM: distanceM(lat, lng, r.lat, r.lon),
    });
  }
  items.sort((a, b) => a.distanceM - b.distanceM);
  return { items, attribution: raw.attribution || '© OpenStreetMap contributors', radiusM: raw.radius_m || null };
}

const foodKey = (lat, lng, radiusM) => `dnd:food:${Number(lat).toFixed(4)}:${Number(lng).toFixed(4)}:${radiusM}`;

export async function getNearbyFood(lat, lng, radiusM = DINENDASH.foodRadiusM) {
  if (isMock()) return { ...normalizeFood(MOCK_FOOD, lat, lng), mock: true, stale: false, fetchedAt: Date.now() };
  const la = Number(lat).toFixed(4);
  const lo = Number(lng).toFixed(4);
  const result = await cached(foodKey(lat, lng, radiusM), DINENDASH.foodCacheMinutes * 60000, async () =>
    normalizeFood(
      await request(`${DINENDASH.baseUrl}/food/restaurants/discover?lat=${la}&lon=${lo}&radius_m=${radiusM}`, {
        timeoutMs: DINENDASH.foodTimeoutMs,
      }),
      Number(lat),
      Number(lng),
    ),
  );
  return { ...result.data, mock: false, stale: result.stale, fetchedAt: result.fetchedAt };
}

// Hasil terakhir yang sudah ada di cache (boleh kedaluwarsa), tanpa memanggil API.
// Dipakai kartu supaya bisa langsung tampil sambil memperbarui di belakang layar.
export function peekNearbyFood(lat, lng, radiusM = DINENDASH.foodRadiusM) {
  if (isMock()) return null;
  const hit = peek(foodKey(lat, lng, radiusM), DINENDASH.foodCacheMinutes * 60000);
  return hit ? { ...hit.data, mock: false, stale: hit.stale, fetchedAt: hit.fetchedAt } : null;
}

// Panaskan cache untuk beberapa zona di belakang layar (satu per satu supaya tidak membebani
// API mereka). Error diabaikan: kartu di detail zona tetap menampilkan pesan dan tombol coba lagi.
export async function prefetchNearbyFood(points, radiusM = DINENDASH.foodRadiusM) {
  if (isMock()) return 0;
  let ok = 0;
  for (const p of points) {
    if (p?.lat == null || p?.lng == null) continue;
    try {
      await getNearbyFood(p.lat, p.lng, radiusM);
      ok += 1;
    } catch {
      // abaikan
    }
  }
  return ok;
}

// Gedung kampus untuk asal dan tujuan. Nama ganda dari OpenStreetMap digabung (ambil yang pertama).
export async function getCampusLocations() {
  if (isMock()) return { locations: MOCK_LOCATIONS.filter((l) => !/^R\d+$/.test(l.id)), mock: true };
  const result = await cached('dnd:locations', DINENDASH.locationCacheMinutes * 60000, async () => {
    const data = await request(`${DINENDASH.baseUrl}/mobility/locations`, { timeoutMs: DINENDASH.slowTimeoutMs });
    if (!Array.isArray(data?.locations)) throw new ApiError(0, 'BAD_RESPONSE', 'Daftar lokasi kampus tidak lengkap.');
    const byName = new Map();
    for (const l of data.locations) {
      if (!l?.name || byName.has(l.name)) continue;
      byName.set(l.name, { id: l.id, name: l.name, lat: l.latitude ?? null, lng: l.longitude ?? null });
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
  });
  return { locations: result.data, mock: false, stale: result.stale };
}

// input: { origin, destination, originLoc?, destinationLoc?, ready_time, class_start, buffer_minutes, meal_mode, meal_duration_minutes? }
// Koordinat gedung ikut dikirim supaya Dine-N-Dash memakai jalur OpenStreetMap (tempat makan asli).
export async function planMeal(input) {
  const { originLoc, destinationLoc, ...rest } = input;
  const body = { ...rest };
  if (body.meal_mode !== 'dine_in') delete body.meal_duration_minutes;
  if (originLoc?.lat != null && destinationLoc?.lat != null) {
    Object.assign(body, {
      origin_lat: originLoc.lat,
      origin_lon: originLoc.lng,
      destination_lat: destinationLoc.lat,
      destination_lon: destinationLoc.lng,
    });
  }
  if (isMock()) {
    await new Promise((r) => setTimeout(r, 300)); // simulasi jaringan
    return { ...mockRecommendations(body), notes: [], attribution: null, mock: true };
  }
  const data = await request(`${DINENDASH.baseUrl}/meal-planning/recommendations`, {
    method: 'POST',
    body,
    timeoutMs: DINENDASH.slowTimeoutMs,
  });
  return {
    success: !!data?.success,
    recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
    unavailable_reasons: Array.isArray(data?.unavailable_reasons) ? data.unavailable_reasons : [],
    notes: Array.isArray(data?.estimation_notes) ? data.estimation_notes : [],
    attribution: data?.attribution || null,
    mock: false,
  };
}

export async function pingDineNDash() {
  if (isMock()) return { status: 'mock' };
  return request(`${DINENDASH.baseUrl}/food/health`, { timeoutMs: 6000 });
}
