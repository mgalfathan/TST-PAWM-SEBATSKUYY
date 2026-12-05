// Smoke test: semua layar dan komponen bisa di-load (sintaks dan import valid).
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

const modules = {
  layout: () => require('../src/app/_layout'),
  tabsLayout: () => require('../src/app/(tabs)/_layout'),
  home: () => require('../src/app/(tabs)/index'),
  activity: () => require('../src/app/(tabs)/activity'),
  profile: () => require('../src/app/(tabs)/profile'),
  zone: () => require('../src/app/zone/[id]'),
  meal: () => require('../src/app/meal'),
  reserve: () => require('../src/app/reserve'),
  checkin: () => require('../src/app/checkin'),
  login: () => require('../src/app/login'),
  register: () => require('../src/app/register'),
  paySheet: () => require('../src/components/PaySheet'),
  air: () => require('../src/components/AirQualityCard'),
  food: () => require('../src/components/NearbyFoodCard'),
};

describe('layar bisa di-load', () => {
  for (const [name, load] of Object.entries(modules)) {
    test(name, () => {
      expect(typeof load().default).toBe('function');
    });
  }
});

describe('format helper', () => {
  const f = require('../src/services/format');
  test('estimasi biaya dibulatkan per jam', () => {
    const start = new Date('2026-11-30T04:28:00Z');
    const r = f.estimateCost(start.toISOString(), 6000, start.getTime() + 73 * 60000);
    expect(r).toEqual({ minutes: 73, hours: 2, amount: 12000, nextHourIn: 47 });
  });
  test('durasi dan jarak', () => {
    expect(f.clockDuration(4360000)).toBe('01:12:40');
    expect(f.humanMinutes(73)).toBe('1 jam 13 menit');
    expect(f.km(f.distanceKm(-6.8936, 107.6053))).toBe('0,6 km');
    expect(f.titleCase('KUNING')).toBe('Kuning');
  });
});

test('label slot ringkas', () => {
  const { slotLabel } = require('../src/services/format');
  expect(slotLabel('CIWALK-P101')).toBe('P1-01');
  expect(slotLabel('ITB-A05')).toBe('A05');
});
