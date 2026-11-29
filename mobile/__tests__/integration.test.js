// Uji integrasi ApiService dengan fetch tiruan: respons normal, API kelompok lain mati, dan cache.
import { clearCache, cached } from '../src/services/cache';
import { summarizeRisk, getAirRisk, clockOf } from '../src/services/jamhijau';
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

const jsonResponse = (status, body) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

beforeEach(() => {
  clearCache();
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

  test('memanggil /risk dengan koordinat dibulatkan dan memakai cache', async () => {
    global.fetch.mockResolvedValue(jsonResponse(200, sampleRisk));
    await getAirRisk(-6.89321, 107.61059, 'asma');
    await getAirRisk(-6.89321, 107.61059, 'asma');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toBe('https://fah.stei.site/api/risk?lat=-6.89&lon=107.61&profile=asma');
  });

  test('JamHijau mati tanpa cache: error jelas, app tidak crash', async () => {
    global.fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(ApiService.getAirRisk(-6.9, 107.6, 'umum')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  test('JamHijau 429: pesan rate limit', async () => {
    global.fetch.mockResolvedValue(jsonResponse(429, { error: { code: 'RATE_LIMITED', message: 'x' } }));
    await expect(ApiService.getAirRisk(-6.9, 107.6, 'umum')).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' });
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

describe('Dine-N-Dash lewat ApiService (mode contoh)', () => {
  test('lokasi kampus hanya gedung, bukan warung', async () => {
    const r = await ApiService.getCampusLocations();
    expect(r.mock).toBe(true);
    expect(r.locations.map((l) => l.name)).toEqual(['Labtek V', 'Labtek VIII']);
  });

  test('planMeal mengembalikan rekomendasi tanpa memanggil jaringan', async () => {
    const r = await ApiService.planMeal({ origin: 'Labtek V', destination: 'Labtek VIII', ready_time: '11:40', class_start: '12:30', buffer_minutes: 5, meal_mode: 'dine_in', meal_duration_minutes: 18 });
    expect(r.recommendations[0].restaurant_name).toBe('Warung C');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
