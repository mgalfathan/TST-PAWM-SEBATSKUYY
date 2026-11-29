import { validateLogin, validateRegister, validatePlate, normalizePlate, validateMealForm, nowRounded } from '../src/services/validators';

describe('validasi login dan registrasi', () => {
  test('login kosong ditolak', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Email wajib diisi', password: 'Password wajib diisi' });
  });
  test('email salah format ditolak', () => {
    expect(validateLogin({ email: 'budi@', password: 'x' }).email).toBe('Format email tidak valid');
  });
  test('registrasi valid lolos', () => {
    expect(validateRegister({ name: 'Budi', email: 'budi@contoh.com', password: 'rahasia123', confirm: 'rahasia123', plateNumber: 'D 1234 ABC' })).toEqual({});
  });
  test('password pendek dan konfirmasi beda ditolak', () => {
    const e = validateRegister({ name: 'Budi', email: 'budi@contoh.com', password: '123', confirm: '1234' });
    expect(e.password).toBeDefined();
    expect(e.confirm).toBeDefined();
  });
});

describe('plat nomor', () => {
  test.each(['D 1234 ABC', 'b 99 zz', 'AB1234C'])('%s valid', (p) => expect(validatePlate(p)).toBeNull());
  test.each(['', 'xx', '1234 ABC'])('"%s" ditolak', (p) => expect(validatePlate(p)).not.toBeNull());
  test('dinormalisasi jadi huruf besar satu spasi', () => expect(normalizePlate('  d  1234   abc ')).toBe('D 1234 ABC'));
});

describe('form Parkir & Makan', () => {
  const ok = { origin: 'Labtek V', destination: 'Labtek VIII', readyTime: '11:40', classStart: '12:30', buffer: '5', mode: 'dine_in', duration: '18' };
  test('input valid lolos', () => expect(validateMealForm(ok)).toEqual({}));
  test('jam kelas sebelum jam berangkat ditolak', () => {
    expect(validateMealForm({ ...ok, classStart: '11:00' }).classStart).toMatch(/setelah/);
  });
  test('format jam salah ditolak', () => {
    expect(validateMealForm({ ...ok, readyTime: '9:5' }).readyTime).toBeDefined();
    expect(validateMealForm({ ...ok, classStart: '25:00' }).classStart).toBeDefined();
  });
  test('asal dan tujuan sama ditolak', () => {
    expect(validateMealForm({ ...ok, destination: 'Labtek V' }).destination).toBeDefined();
  });
  test('lama makan wajib untuk makan di tempat, tidak untuk bungkus', () => {
    expect(validateMealForm({ ...ok, duration: '' }).duration).toBeDefined();
    expect(validateMealForm({ ...ok, mode: 'takeaway', duration: '' })).toEqual({});
  });
  test('nowRounded membulatkan ke atas 5 menit', () => {
    expect(nowRounded(new Date(2026, 0, 1, 11, 41))).toBe('11:45');
    expect(nowRounded(new Date(2026, 0, 1, 23, 58))).toBe('23:55');
  });
});
