// ApiService: satu tempat untuk semua panggilan HTTP dari app.
// 1) Microservice sendiri: ParkirIn core-service di STB
// 2) Kelompok fah: JamHijau (kualitas udara + jam hijau)
// 3) Kelompok Dine-N-Dash: rencana makan sebelum kelas
// Semua panggilan memakai timeout 10 detik. API kelompok lain juga memakai cache,
// jadi app tetap jalan (pakai data terakhir atau pesan jelas) kalau API mereka mati.
import { API_BASE_URL, JAMHIJAU, DINENDASH } from '../config';
import { ApiError, request } from './http';
import { getAirRisk, HEALTH_PROFILES } from './jamhijau';
import { getCampusLocations, getNearbyFood, peekNearbyFood, prefetchNearbyFood, planMeal, pingDineNDash, isMock as dineNDashIsMock } from './dinendash';

export { ApiError };

let authToken = null;
let onUnauthorized = null;

const own = (path, opts = {}) => request(`${API_BASE_URL}${path}`, { token: authToken, onUnauthorized, ...opts });

const ApiService = {
  setToken(token) {
    authToken = token;
  },
  setUnauthorizedHandler(fn) {
    onUnauthorized = fn;
  },

  // ---------- Auth ----------
  login: (email, password) => own('/auth/login', { method: 'POST', body: { email, password } }),
  register: (payload) => own('/auth/register', { method: 'POST', body: payload }),
  me: () => own('/auth/me'),
  addVehicle: (plateNumber) => own('/auth/me/vehicles', { method: 'POST', body: { plateNumber } }),
  updateVehicle: (oldPlate, plateNumber) =>
    own(`/auth/me/vehicles/${encodeURIComponent(oldPlate)}`, { method: 'PUT', body: { plateNumber } }),
  deleteVehicle: (plateNumber) => own(`/auth/me/vehicles/${encodeURIComponent(plateNumber)}`, { method: 'DELETE' }),

  // ---------- Okupansi & tarif ----------
  getZones: (onlyAvailable = false) => own(`/zones${onlyAvailable ? '?available=true' : ''}`),
  getZone: (zoneId) => own(`/zones/${encodeURIComponent(zoneId)}`),
  getTariff: (zoneId) => own(`/zones/${encodeURIComponent(zoneId)}/tariff`),

  // ---------- Reservasi ----------
  createReservation: (zoneId, plateNumber) => own('/reservations', { method: 'POST', body: { zoneId, plateNumber } }),
  myReservations: () => own('/reservations/me'),
  cancelReservation: (id) => own(`/reservations/${id}/cancel`, { method: 'POST' }),

  // ---------- Sesi parkir & pembayaran ----------
  startSession: (zoneId, plateNumber) => own('/sessions', { method: 'POST', body: { zoneId, plateNumber } }),
  mySessions: () => own('/sessions/me'),
  endSession: (id) => own(`/sessions/${id}/end`, { method: 'POST' }),
  paySession: (id, method) => own(`/sessions/${id}/pay`, { method: 'POST', body: { method } }),

  // ---------- Open Host Service (data publik ParkirIn) ----------
  publicAvailability: (lat, lng, radiusKm = 2) =>
    request(`${API_BASE_URL}/public/availability?near=${lat},${lng}&radiusKm=${radiusKm}`),

  // ---------- JamHijau (kelompok fah) ----------
  healthProfiles: HEALTH_PROFILES,
  getAirRisk, // (lat, lon, profile) -> level udara sekarang, jam hijau, 6 jam ke depan

  // ---------- Dine-N-Dash ----------
  getNearbyFood, // (lat, lng, radiusM) -> { items: [{ name, type, cuisine, openingHours, distanceM }], attribution }
  peekNearbyFood, // (lat, lng) -> hasil terakhir di cache atau null, tanpa memanggil API
  prefetchNearbyFood, // ([{ lat, lng }]) -> panaskan cache di belakang layar
  getCampusLocations, // -> { locations: [{ id, name, lat, lng }], mock }
  planMeal, // (input) -> { success, recommendations, unavailable_reasons, notes, mock }
  pingDineNDash,
  dineNDashIsMock,

  partners: { jamhijau: JAMHIJAU, dinendash: DINENDASH },
};

export default ApiService;
