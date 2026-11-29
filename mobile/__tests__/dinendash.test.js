import { mockRecommendations } from '../src/services/dinendashMock';

// Contoh di DINE_N_DASH_INTEGRATION_GUIDE bagian 6: hasil mock harus sama dengan dokumentasi mereka.
const base = { origin: 'Labtek V', destination: 'Labtek VIII', ready_time: '11:40', class_start: '12:30', buffer_minutes: 5 };

test('contoh dine-in sama dengan dokumentasi Dine-N-Dash', () => {
  const r = mockRecommendations({ ...base, meal_mode: 'dine_in', meal_duration_minutes: 18 });
  expect(r.success).toBe(true);
  expect(r.recommendations.map((x) => [x.restaurant_name, x.remaining_minutes, x.departure_deadline])).toEqual([
    ['Warung C', 5, '12:20'],
    ['Warung A', 4, '12:17'],
    ['Warung D', 4, '12:15'],
    ['Warung E', 3, '12:18'],
  ]);
  expect(r.unavailable_reasons).toEqual(['Warung B: does not support dine_in.']);
});

test('bungkus: tanpa waktu makan, warung khusus dine-in dikecualikan', () => {
  const r = mockRecommendations({ ...base, meal_mode: 'takeaway' });
  expect(r.recommendations.every((x) => x.meal_duration_minutes === 0)).toBe(true);
  expect(r.unavailable_reasons).toContain('Warung C: does not support takeaway.');
});

test('jadwal terlalu mepet: success false dan alasan per warung', () => {
  const r = mockRecommendations({ ...base, class_start: '12:00', meal_mode: 'dine_in', meal_duration_minutes: 30 });
  expect(r.success).toBe(false);
  expect(r.recommendations).toHaveLength(0);
  expect(r.unavailable_reasons.length).toBeGreaterThan(0);
});

test('warung tutup saat jam kedatangan dikecualikan', () => {
  const r = mockRecommendations({ ...base, ready_time: '07:00', class_start: '09:00', meal_mode: 'dine_in', meal_duration_minutes: 10 });
  expect(r.unavailable_reasons).toContain('Warung C: closed at the estimated arrival time.');
});
