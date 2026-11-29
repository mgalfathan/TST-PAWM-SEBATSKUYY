// Mock Dine-N-Dash, dipakai selama API publik mereka belum online.
// Data contoh dan aturan dihitung persis seperti repositori mereka
// (github.com/danyaSoe/dine-n-dash: food-service/app/data.py, campus-mobility-service/app/data.py,
//  meal-planning-service/app/services/planner.py). Bukan data warung sungguhan.

export const MOCK_LOCATIONS = [
  { id: 'LABTEK_V', name: 'Labtek V' },
  { id: 'LABTEK_VIII', name: 'Labtek VIII' },
  { id: 'R001', name: 'Warung A' },
  { id: 'R002', name: 'Warung B' },
  { id: 'R003', name: 'Warung C' },
  { id: 'R004', name: 'Warung D' },
  { id: 'R005', name: 'Warung E' },
];

const WALK = {
  'Labtek V|Labtek VIII': 15,
  'Labtek V|Warung A': 7,
  'Labtek VIII|Warung A': 8,
  'Labtek V|Warung B': 9,
  'Labtek VIII|Warung B': 6,
  'Labtek V|Warung C': 11,
  'Labtek VIII|Warung C': 5,
  'Labtek V|Warung D': 6,
  'Labtek VIII|Warung D': 10,
  'Labtek V|Warung E': 8,
  'Labtek VIII|Warung E': 7,
};

const RESTAURANTS = [
  { id: 'R001', name: 'Warung A', open: '08:00', close: '17:00', modes: ['dine_in', 'takeaway'], waits: [['08:00', '12:00', 8], ['12:00', '17:00', 12]] },
  { id: 'R002', name: 'Warung B', open: '08:00', close: '17:00', modes: ['takeaway'], waits: [['08:00', '11:00', 10], ['11:00', '17:00', 14]] },
  { id: 'R003', name: 'Warung C', open: '10:00', close: '18:00', modes: ['dine_in'], waits: [['10:00', '13:00', 6], ['13:00', '18:00', 9]] },
  { id: 'R004', name: 'Warung D', open: '09:00', close: '16:00', modes: ['dine_in', 'takeaway'], waits: [['09:00', '12:00', 7], ['12:00', '16:00', 11]] },
  { id: 'R005', name: 'Warung E', open: '08:00', close: '16:00', modes: ['dine_in', 'takeaway'], waits: [['08:00', '12:00', 9], ['12:00', '16:00', 13]] },
];

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

function walk(a, b) {
  if (a === b) return 0;
  const key = [a, b].sort().join('|');
  return WALK[key] ?? null;
}

export function mockRecommendations({ origin, destination, ready_time, class_start, buffer_minutes, meal_mode, meal_duration_minutes }) {
  const deadline = toMin(class_start) - buffer_minutes;
  const recommendations = [];
  const unavailable_reasons = [];
  for (const r of RESTAURANTS) {
    const toR = walk(origin, r.name);
    const toClass = walk(r.name, destination);
    if (toR === null || toClass === null) {
      unavailable_reasons.push(`${r.name}: route is not available.`);
      continue;
    }
    const arrival = toMin(ready_time) + toR;
    if (arrival >= 24 * 60) {
      unavailable_reasons.push(`${r.name}: arrival would be after midnight.`);
      continue;
    }
    // Buka inklusif, tutup eksklusif saat dicek di waktu kedatangan
    if (arrival < toMin(r.open) || arrival >= toMin(r.close)) {
      unavailable_reasons.push(`${r.name}: closed at the estimated arrival time.`);
      continue;
    }
    if (!r.modes.includes(meal_mode)) {
      unavailable_reasons.push(`${r.name}: does not support ${meal_mode}.`);
      continue;
    }
    const w = r.waits.find(([s, e]) => arrival >= toMin(s) && arrival < toMin(e));
    if (!w) {
      unavailable_reasons.push(`${r.name}: waiting-time estimate is unavailable.`);
      continue;
    }
    const meal = meal_mode === 'dine_in' ? meal_duration_minutes || 0 : 0;
    const done = arrival + w[2] + meal;
    if (done > toMin(r.close)) {
      unavailable_reasons.push(`${r.name}: service would finish after closing time.`);
      continue;
    }
    const remaining = deadline - (done + toClass);
    if (remaining < 0) {
      unavailable_reasons.push(`${r.name}: would arrive ${Math.abs(remaining)} minute(s) after the arrival deadline.`);
      continue;
    }
    recommendations.push({
      restaurant_id: r.id,
      restaurant_name: r.name,
      travel_to_restaurant_minutes: toR,
      waiting_minutes: w[2],
      meal_duration_minutes: meal,
      travel_to_class_minutes: toClass,
      departure_deadline: toHHMM(deadline - toClass),
      remaining_minutes: remaining,
    });
  }
  // Urut dari sisa waktu terbanyak (stabil, sama seperti sort di Python)
  recommendations.sort((a, b) => b.remaining_minutes - a.remaining_minutes);
  return { success: recommendations.length > 0, recommendations, unavailable_reasons };
}
