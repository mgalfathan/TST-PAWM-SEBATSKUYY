// Client Dine-N-Dash.
// Kontrak: GET /mobility/locations, POST /meal-planning/recommendations (lihat DINE_N_DASH_INTEGRATION_GUIDE).
// Kalau DINENDASH.baseUrl kosong, app memakai mock yang mengikuti kontrak dan data contoh mereka.
import { DINENDASH } from '../config';
import { request } from './http';
import { cached } from './cache';
import { MOCK_LOCATIONS, mockRecommendations } from './dinendashMock';

export const isMock = () => !DINENDASH.baseUrl;

// Lokasi yang bukan warung (gedung kuliah) dipakai sebagai asal dan tujuan.
const isBuilding = (loc) => !/^R\d+$/.test(loc.id);

export async function getCampusLocations() {
  if (isMock()) return { locations: MOCK_LOCATIONS.filter(isBuilding), mock: true };
  const result = await cached('dnd:locations', DINENDASH.cacheMinutes * 60000, () =>
    request(`${DINENDASH.baseUrl}/mobility/locations`),
  );
  const list = Array.isArray(result.data?.locations) ? result.data.locations : [];
  return { locations: list.filter(isBuilding), mock: false, stale: result.stale };
}

// input: { origin, destination, ready_time "HH:MM", class_start "HH:MM", buffer_minutes, meal_mode, meal_duration_minutes? }
export async function planMeal(input) {
  const body = { ...input };
  if (body.meal_mode !== 'dine_in') delete body.meal_duration_minutes;
  if (isMock()) {
    await new Promise((r) => setTimeout(r, 300)); // simulasi jaringan
    return { ...mockRecommendations(body), mock: true };
  }
  const data = await request(`${DINENDASH.baseUrl}/meal-planning/recommendations`, { method: 'POST', body });
  return {
    success: !!data?.success,
    recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
    unavailable_reasons: Array.isArray(data?.unavailable_reasons) ? data.unavailable_reasons : [],
    mock: false,
  };
}

export async function pingDineNDash() {
  if (isMock()) return { status: 'mock' };
  return request(`${DINENDASH.baseUrl}/meal-planning/health`, { timeoutMs: 6000 });
}
