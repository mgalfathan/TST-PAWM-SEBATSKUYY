# ParkirIn Mobile (Expo)

Aplikasi React Native (Expo SDK 58, Expo Router) untuk ParkirIn.

## Fitur

| Layar | Navigasi | Isi |
| --- | --- | --- |
| Login | Stack | Form email dan password dengan validasi |
| Daftar | Stack | Form registrasi dengan validasi (nama, email, password, konfirmasi, plat) |
| Cari Parkir | Tab | Daftar zona, slot kosong, tarif, filter zona kosong |
| Detail Zona | Stack | Tarif dinamis, status tiap slot, kondisi udara (JamHijau), tombol reservasi, check-in, dan Parkir & Makan |
| Reservasi | Stack | Form plat nomor dengan validasi |
| Check-in | Stack | Form plat nomor dengan validasi |
| Aktivitas | Tab | Sesi dan reservasi, akhiri parkir, bayar, batalkan |
| Parkir & Makan | Stack | Form jadwal kelas dengan validasi, rekomendasi warung dari Dine-N-Dash |
| Info Kota | Tab | Parkir terdekat ITB (ParkirIn), kualitas udara (JamHijau), status Dine-N-Dash |
| Profil | Tab | Data akun, tambah kendaraan, keluar |

Semua panggilan HTTP ada di `src/services/ApiService.js`:

- Microservice sendiri: auth, zona, tarif, reservasi, sesi, pembayaran.
- JamHijau (kelompok fah): `getAirRisk(lat, lon, profile)`, adapter di `src/services/jamhijau.js`.
- Dine-N-Dash: `getCampusLocations()` dan `planMeal(input)`, adapter di `src/services/dinendash.js`. Selama URL kosong, app memakai mock sesuai kontrak mereka.

Semua panggilan memakai timeout 10 detik. Data kelompok lain di-cache, dan kalau API mereka mati app menampilkan data terakhir atau pesan yang jelas.

## Testing

```bash
npm test     # 33 unit test Jest: validasi form, adapter JamHijau dan Dine-N-Dash, cache, timeout, API mati
```

## Menjalankan

```bash
cd mobile
npm install
cp .env.example .env     # isi URL API sendiri dan API kelompok lain
npx expo start
```

Scan QR dengan Expo Go (Android/iOS), atau tekan `w` untuk versi web.

## Akun demo

| Email | Password | Peran |
| --- | --- | --- |
| driver@parkirin.id | parkirin123 | Pengendara |
| petugas@parkirin.id | parkirin123 | Petugas Dishub |
| admin@parkirin.id | parkirin123 | Admin kota |

## Struktur

```
src/
  app/                 rute Expo Router (setiap file = layar)
    _layout.js         Stack + proteksi login
    login.js, register.js, reserve.js, checkin.js
    zone/[id].js
    (tabs)/_layout.js  Tabs
    (tabs)/index.js, activity.js, city.js, profile.js
  services/ApiService.js, storage.js, validators.js
  context/AuthContext.js
  components/ui.js, PlateForm.js
  config.js
```
