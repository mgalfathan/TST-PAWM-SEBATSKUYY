// Validasi form di sisi app (aturan sama dengan validasi di server).
export const PLATE_PATTERN = /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{0,3}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin({ email, password }) {
  const e = {};
  if (!email?.trim()) e.email = 'Email wajib diisi';
  else if (!EMAIL_PATTERN.test(email.trim())) e.email = 'Format email tidak valid';
  if (!password) e.password = 'Password wajib diisi';
  return e;
}

export function validateRegister({ name, email, password, confirm, plateNumber }) {
  const e = validateLogin({ email, password });
  if (!name?.trim()) e.name = 'Nama wajib diisi';
  else if (name.trim().length < 3) e.name = 'Nama minimal 3 karakter';
  if (password && password.length < 8) e.password = 'Password minimal 8 karakter';
  if (confirm !== password) e.confirm = 'Konfirmasi password tidak sama';
  if (plateNumber && !PLATE_PATTERN.test(plateNumber.trim())) e.plateNumber = 'Format plat contoh: D 1234 ABC';
  return e;
}

export function validatePlate(plateNumber) {
  if (!plateNumber?.trim()) return 'Plat nomor wajib diisi';
  if (!PLATE_PATTERN.test(plateNumber.trim())) return 'Format plat contoh: D 1234 ABC';
  return null;
}

export const normalizePlate = (p) => String(p || '').toUpperCase().replace(/\s+/g, ' ').trim();

export const rupiah = (n) => `Rp${Number(n || 0).toLocaleString('id-ID')}`;

// ---------- Form Parkir & Makan (Dine-N-Dash) ----------
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const isInt = (v) => /^\d+$/.test(String(v ?? '').trim());

export function validateMealForm({ origin, destination, readyTime, classStart, buffer, mode, duration }) {
  const e = {};
  if (!origin) e.origin = 'Pilih lokasi asal';
  if (!destination) e.destination = 'Pilih lokasi kelas';
  else if (origin && origin === destination) e.destination = 'Lokasi kelas harus beda dengan lokasi asal';
  if (!TIME_PATTERN.test(readyTime || '')) e.readyTime = 'Format jam HH:MM, contoh 11:40';
  if (!TIME_PATTERN.test(classStart || '')) e.classStart = 'Format jam HH:MM, contoh 12:30';
  else if (!e.readyTime && toMinutes(classStart) <= toMinutes(readyTime)) e.classStart = 'Jam kelas harus setelah jam berangkat';
  if (!isInt(buffer) || Number(buffer) > 60) e.buffer = 'Isi 0 sampai 60 menit';
  if (mode !== 'dine_in' && mode !== 'takeaway') e.mode = 'Pilih makan di tempat atau bungkus';
  if (mode === 'dine_in' && (!isInt(duration) || Number(duration) < 1 || Number(duration) > 120)) {
    e.duration = 'Isi 1 sampai 120 menit';
  }
  return e;
}

// Jam sekarang dibulatkan ke atas ke 5 menit, format HH:MM
export function nowRounded(date = new Date()) {
  const total = Math.ceil((date.getHours() * 60 + date.getMinutes()) / 5) * 5;
  const m = Math.min(total, 23 * 60 + 55);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
