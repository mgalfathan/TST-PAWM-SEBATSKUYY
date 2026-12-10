// Uji integrasi ApiService dengan fetch tiruan: respons normal, API kelompok lain mati, dan cache.
import { clearCache, cached } from '../src/services/cache';
import { summarizeRisk, clockOf, getAirRisk, resetRateLimit } from '../src/services/jamhijau';
import { MOCK_FOOD } from '../src/services/dinendashMock';
import { request, ApiError } from '../src/services/http';
import ApiService from '../src/services/ApiService';

const sampleRisk = {
  location: { lat: -6.89, lon: 107.61, timezone: 'Asia/Jakarta' },
  profile: 'asma',
  greenWindow: { start: '2026-11-26T15:00:00+07:00', end: '2026-11-26T18:00:00+07:00', hours: 3 },
  hours: Array.from({ length: 24 }, (_, i) => ({
    time: `2026-11-26T${String((14 + i) % 24).padStart(2, '0')}:00:00+07:00`,
    level: i === 0 ? 'KUNING' : 'HIJAU',
    ispu: 106, ispuCategory: 'Tidak Sehat', uvIndex: 4.1, temperature: 28.5, heatIndex: 30.9, missing: [],
  })),
  source: 'Open-Meteo',
};

const jsonResponse = (status, body, headers = {}) => ({
  ok: status < 400,
  status,
  headers: { get: (k) => headers[Object.keys(headers).find((h) => h.toLowerCase() === k.toLowerCase())] ?? null },
  text: async () => JSON.stringify(body),
});

beforeEach(() => {
  clearCache();
  resetRateLimit();
  global.fetch = jest.fn();
});

describe('JamHijau', () => {
  test('ringkasan mengambil jam sekarang dan jam hijau', () => {
    const s = summarizeRisk(sampleRisk);
    expect(s.level).toBe('KUNING');
    expect(s.greenWindow).toEqual({ start: '15.00', end: '18.00', hours: 3 });
    expect(s.nextHours).toHaveLength(6);
    expect(clockOf('2026-11-26T15:00:00+07:00')).toBe('15.00');
  });

  test('level null (data hilang) tidak ditebak', () => {
    const raw = { ...sampleRisk, hours: [{ ...sampleRisk.hours[0], level: null, missing: ['pm25'] }] };
    const s = summarizeRisk(raw);
    expect(s.level).toBeNull();
    expect(s.missing).toEqual(['pm25']);
  });

  test('respons tanpa hours dianggap rusak', () => {
    expect(() => summarizeRisk({ hours: [] })).toThrow(ApiError);
  });

  test('langsung ke JamHijau tanpa API key, koordinat dibulatkan, memakai cache', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, sampleRisk));
    await ApiService.getAirRisk(-6.89321, 107.61059, 'asma');
    const r = await ApiService.getAirRisk(-6.89321, 107.61059, 'asma');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toBe('https://fah.stei.site/api/risk?lat=-6.89&lon=107.61&profile=asma');
    expect(global.fetch.mock.calls[0][1].headers['X-API-Key']).toBeUndefined();
    expect(r.level).toBe('KUNING');
  });

  test('greenWindow null dan waktu prakiraan', () => {
    const s = summarizeRisk({ ...sampleRisk, greenWindow: null, generatedAt: '2026-12-02T09:39:00+07:00' });
    expect(s.greenWindowText).toBe('Tidak ada rentang hijau di prakiraan ini');
    expect(s.generatedAt).toBe('09.39');
    expect(s.timezone).toBe('Asia/Jakarta');
  });

  test('JamHijau mati setelah sukses: data lama ditampilkan dengan tanda stale', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    global.fetch.mockResolvedValueOnce(jsonResponse(200, sampleRisk));
    await getAirRisk(-6.91, 107.6, 'umum');
    now.mockReturnValue(1_000_000 + 16 * 60000); // lewat masa cache 15 menit
    global.fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    const r = await getAirRisk(-6.91, 107.6, 'umum');
    expect(r.stale).toBe(true);
    now.mockRestore();
  });

  test('JamHijau mati tanpa cache: error jelas, app tidak crash', async () => {
    global.fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(ApiService.getAirRisk(-6.9, 107.6, 'umum')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  test('JamHijau 429: berhenti memanggil sampai Retry-After habis', async () => {
    global.fetch.mockResolvedValue(jsonResponse(429, { error: { code: 'RATE_LIMITED', message: 'x' } }, { 'Retry-After': '30' }));
    await expect(getAirRisk(-6.92, 107.6, 'umum')).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' });
    await expect(getAirRisk(-6.93, 107.6, 'umum')).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(global.fetch).toHaveBeenCalledTimes(1); // request kedua tidak dikirim
  });
});

describe('cache dengan fallback data lama', () => {
  test('API gagal setelah cache kedaluwarsa: data lama dikembalikan dengan stale', async () => {
    let t = 0;
    const now = () => t;
    await cached('k', 1000, async () => 'data-lama', now);
    t = 5000;
    const r = await cached('k', 1000, async () => { throw new Error('down'); }, now);
    expect(r).toMatchObject({ data: 'data-lama', stale: true });
  });
});

describe('http', () => {
  test('error FastAPI (detail array) dibaca jadi pesan', async () => {
    global.fetch.mockResolvedValue(jsonResponse(422, { detail: [{ msg: 'class_start must be after ready_time' }] }));
    await expect(request('https://x/api')).rejects.toMatchObject({ status: 422, code: 'VALIDATION_ERROR', message: 'class_start must be after ready_time' });
  });

  test('respons HTML dari gateway tidak bikin crash', async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 502, text: async () => '<html>Bad gateway</html>' });
    await expect(request('https://x/api')).rejects.toMatchObject({ status: 502 });
  });

  test('timeout diubah jadi error TIMEOUT', async () => {
    global.fetch.mockImplementation((_url, { signal }) => new Promise((_res, rej) => {
      signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    await expect(request('https://x/api', { timeoutMs: 20 })).rejects.toMatchObject({ code: 'TIMEOUT' });
  });
});

describe('Dine-N-Dash (API live, tanpa mock)', () => {
  test('tempat makan terdekat: urut jarak, label Indonesia, atribusi OSM', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, MOCK_FOOD));
    const r = await ApiService.getNearbyFood(-6.8933, 107.6105);
    expect(global.fetch.mock.calls[0][0]).toBe('https://tandaihadir.stei.site/api/food/restaurants/discover?lat=-6.8933&lon=107.6105&radius_m=800');
    expect(r.mock).toBe(false);
    expect(r.items[0].name).toBe('Kantin Garasi'); // paling dekat dari Jl. Ganesha
    expect(r.items.map((x) => x.distanceM)).toEqual([...r.items.map((x) => x.distanceM)].sort((a, b) => a - b));
    expect(r.items.find((x) => x.name === 'Starbucks')).toMatchObject({ type: 'Kafe', cuisine: 'Kopi' });
    expect(r.attribution).toContain('OpenStreetMap');
  });

  test('list kosong bukan error', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, { ...MOCK_FOOD, restaurants: [] }));
    const r = await ApiService.getNearbyFood(-6.95, 107.65);
    expect(r.items).toEqual([]);
  });

  test('502 dari partner diteruskan sebagai error, tidak diganti data tiruan', async () => {
    global.fetch.mockResolvedValue(jsonResponse(502, { detail: 'Overpass API is unavailable' }));
    await expect(ApiService.getNearbyFood(-6.96, 107.66)).rejects.toMatchObject({ status: 502, message: 'Overpass API is unavailable' });
  });

  test('respons tanpa restaurants dianggap rusak', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, { ok: true }));
    await expect(ApiService.getNearbyFood(-6.97, 107.67)).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  });

  test('lokasi kampus: nama ganda digabung, koordinat ikut', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, { locations: [
      { id: 'way/1', name: 'Fisika', latitude: -6.8913, longitude: 107.6092 },
      { id: 'way/2', name: 'Fisika', latitude: -6.8914, longitude: 107.6096 },
      { id: 'way/3', name: 'Aula Barat ITB', latitude: -6.8924, longitude: 107.6098 },
    ] }));
    const r = await ApiService.getCampusLocations();
    expect(r.locations.map((l) => l.name)).toEqual(['Aula Barat ITB', 'Fisika']);
    expect(r.locations[1]).toMatchObject({ lat: -6.8913, lng: 107.6092 });
  });

  test('planMeal mengirim koordinat gedung dan membaca catatan estimasi', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, {
      success: true, attribution: '© OpenStreetMap contributors', estimation_notes: ['Waktu tunggu memakai asumsi 10 menit.'],
      recommendations: [{ restaurant_id: 'node/1', restaurant_name: 'Kantin Borju', departure_deadline: '12:20', remaining_minutes: 5 }],
      unavailable_reasons: [],
    }));
    const r = await ApiService.planMeal({
      origin: 'Aula Barat ITB', destination: 'Fisika',
      originLoc: { lat: -6.8924, lng: 107.6098 }, destinationLoc: { lat: -6.8913, lng: 107.6092 },
      ready_time: '11:40', class_start: '12:30', buffer_minutes: 5, meal_mode: 'takeaway', meal_duration_minutes: 20,
    });
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body).toMatchObject({ origin_lat: -6.8924, origin_lon: 107.6098, destination_lat: -6.8913, destination_lon: 107.6092 });
    expect(body.meal_duration_minutes).toBeUndefined();
    expect(body.originLoc).toBeUndefined();
    expect(r.notes).toHaveLength(1);
    expect(r.recommendations[0].restaurant_name).toBe('Kantin Borju');
  });
});

describe('Dine-N-Dash food discover yang lambat (~32 detik)', () => {
  const deferred = () => {
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    return { promise, resolve };
  };

  test('timeout khusus food discover 45 detik, bukan 30', () => {
    const { DINENDASH } = require('../src/config');
    expect(DINENDASH.foodTimeoutMs).toBe(45000);
    expect(DINENDASH.foodTimeoutMs).toBeGreaterThan(32000);
  });

  test('request yang sama dan sedang berjalan dipakai bersama (prefetch + kartu)', async () => {
    const d = deferred();
    global.fetch.mockReturnValue(d.promise);
    const a = ApiService.getNearbyFood(-6.8933, 107.6105);
    const b = ApiService.getNearbyFood(-6.8933, 107.6105);
    d.resolve(jsonResponse(200, MOCK_FOOD));
    const [ra, rb] = await Promise.all([a, b]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(ra.items).toEqual(rb.items);
  });

  test('prefetch mengisi cache satu per satu, lalu peek langsung mengembalikan hasil', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, MOCK_FOOD));
    expect(ApiService.peekNearbyFood(-6.8933, 107.6105)).toBeNull();
    const ok = await ApiService.prefetchNearbyFood([{ lat: -6.8933, lng: 107.6105 }, { lat: -6.8908, lng: 107.6172 }]);
    expect(ok).toBe(2);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    const hit = ApiService.peekNearbyFood(-6.8933, 107.6105);
    expect(hit).toMatchObject({ stale: false, mock: false });
    expect(hit.items[0].name).toBe('Kantin Garasi');
    await ApiService.getNearbyFood(-6.8933, 107.6105); // dari cache, tanpa request baru
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('prefetch tidak melempar error kalau partner mati', async () => {
    global.fetch.mockResolvedValue(jsonResponse(502, { detail: 'Overpass API is unavailable' }));
    await expect(ApiService.prefetchNearbyFood([{ lat: -6.9, lng: 107.6 }])).resolves.toBe(0);
  });

  test('setelah request gagal, request berikutnya mencoba lagi (tidak tersangkut)', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse(502, { detail: 'down' }));
    await expect(ApiService.getNearbyFood(-6.91, 107.61)).rejects.toMatchObject({ status: 502 });
    global.fetch.mockResolvedValueOnce(jsonResponse(200, MOCK_FOOD));
    await expect(ApiService.getNearbyFood(-6.91, 107.61)).resolves.toMatchObject({ stale: false });
  });
});
