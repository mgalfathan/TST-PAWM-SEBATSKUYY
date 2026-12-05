// Semua konfigurasi dibaca dari environment (.env di docker-compose).
const config = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-ganti-di-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  sensorApiKey: process.env.SENSOR_API_KEY || 'dev-sensor-key',
  dataFile: process.env.DATA_FILE || './data/db.json',
  reservationHoldMinutes: Number(process.env.RESERVATION_HOLD_MINUTES || 15),
  timezoneOffsetHours: 7, // WIB, dipakai untuk menentukan jam sibuk
  rateLimitPublic: Number(process.env.RATE_LIMIT_PUBLIC || 30), // per IP per menit, tanpa API key
  // Simulasi sensor/ANPR: okupansi bergerak mengikuti jam. Matikan dengan SIMULATE_SENSORS=false.
  simulateSensors: process.env.SIMULATE_SENSORS !== 'false',
  simulateEveryMinutes: Number(process.env.SIMULATE_EVERY_MINUTES || 5),
  // Integrasi partner (Tugas 3)
  jamhijauUrl: (process.env.JAMHIJAU_URL || 'https://fah.stei.site/api').replace(/\/$/, ''),
  jamhijauApiKey: process.env.JAMHIJAU_API_KEY || '',
  jamhijauCacheMinutes: Number(process.env.JAMHIJAU_CACHE_MINUTES || 15),
  partnerTimeoutMs: Number(process.env.PARTNER_TIMEOUT_MS || 10000),
  rateLimitWithKey: Number(process.env.RATE_LIMIT_WITH_KEY || 120), // per key per menit
};

if (process.env.NODE_ENV === 'production' && config.jwtSecret.startsWith('dev-only')) {
  console.warn('[config] JWT_SECRET belum diset. Set di .env sebelum deploy.');
}

module.exports = config;
