# ParkirIn Mobile (Expo)

Aplikasi React Native (Expo SDK 58, Expo Router) untuk ParkirIn.

## Fitur

| Layar | Navigasi | Isi |
| --- | --- | --- |
| Login | Stack | Form email dan password dengan validasi |
| Daftar | Stack | Form registrasi dengan validasi (nama, email, password, konfirmasi, plat) |
| Beranda | Tab | Banner sesi/reservasi aktif dengan timer, ringkasan udara (JamHijau), cari zona, filter Terdekat/Ada Slot/Termurah/Kampus, kartu zona dengan bar okupansi |
| Detail Zona | Stack | Slot kosong, penjelasan tarif dinamis, peta slot per sisi jalan/lantai, kondisi udara (JamHijau), Parkir & Makan, tombol Reservasi dan Check-In di bawah |
| Reservasi | Stack | Form plat nomor dengan validasi |
| Check-in | Stack | Form plat nomor dengan validasi |
| Aktivitas | Tab | Tab Berjalan (timer, estimasi biaya, hitung mundur reservasi) dan Riwayat per tanggal, total pengeluaran bulan ini, bayar lewat lembar bawah |
| Parkir & Makan | Stack | Form jadwal kelas dengan validasi, rekomendasi warung dari Dine-N-Dash |
| Profil | Tab | Data akun, kendaraan (chip + tambah lewat lembar bawah), profil kesehatan, tentang aplikasi, keluar |

Tampilan: font Plus Jakarta Sans, warna utama teal #0E7C66, aksen saffron #F5B700, latar krem #F6F4EE. Nama aplikasi mitra tidak ditampilkan di UI, cukup di dokumentasi.

Semua panggilan HTTP ada di `src/services/ApiService.js`:

- Microservice sendiri: auth, zona, tarif, reservasi, sesi, pembayaran.
- JamHijau (kelompok fah): `getAirRisk(lat, lon, profile)` langsung ke `https://fah.stei.site/api/risk` tanpa API key, adapter di `src/services/jamhijau.js`.
- Dine-N-Dash (`https://tandaihadir.stei.site/api`): `getNearbyFood(lat, lng)`, `getCampusLocations()`, dan `planMeal(input)`, adapter di `src/services/dinendash.js`. Mock hanya aktif kalau `EXPO_PUBLIC_DINENDASH_MOCK=true`, tidak dipakai saat API gagal.

Semua panggilan memakai timeout 10 detik. Data kelompok lain di-cache, dan kalau API mereka mati app menampilkan data terakhir atau pesan yang jelas.

## Build APK Android

Jalankan perintah berikut dari folder `mobile` dengan akun Expo yang memiliki akses ke proyek ParkirIn.

```powershell
npx.cmd --yes eas-cli@latest build --platform android --profile preview
```

Profil `preview` di `eas.json` menghasilkan APK dengan URL HTTPS untuk ParkirIn dan Dine-N-Dash. Setelah build selesai, unduh APK dari EAS untuk dipasang di HP Android.

[Unduh APK uji dari Expo EAS](https://expo.dev/accounts/arkandhafs-team/projects/parkirin/builds/f97a244e-a7ce-40f4-a71d-5bc69949ec29). Build tersebut dipakai untuk pengujian Android awal. APK rilis dibagikan lewat [GitHub Releases](https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY/releases).

## Testing

```bash
npm test     # 56 tes Jest: validasi form, adapter JamHijau dan Dine-N-Dash, cache, timeout, API mati, semua layar bisa di-load, helper timer dan biaya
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
| admin@parkirin.id | diatur lewat `ADMIN_PASSWORD` di `.env` server | Admin kota |

## Struktur

```
src/
  app/                    rute Expo Router (setiap file = layar)
    _layout.js            Stack + proteksi login
    login.js, register.js
    reserve.js, checkin.js
    meal.js               Parkir & Makan
    zone/[id].js          Detail Zona
    (tabs)/_layout.js     Tabs
    (tabs)/index.js       Beranda
    (tabs)/activity.js    Aktivitas
    (tabs)/profile.js     Profil
  components/             ui.js, PlateForm.js, PaySheet.js, AirQualityCard.js, NearbyFoodCard.js
  services/
    ApiService.js         satu pintu semua panggilan API
    http.js, cache.js     timeout, format error, cache data terakhir
    jamhijau.js           adapter JamHijau
    dinendash.js          adapter Dine-N-Dash (dinendashMock.js hanya untuk pengembangan offline)
    storage.js, validators.js, format.js
  context/AuthContext.js
  config.js
__tests__/                tes Jest
```
