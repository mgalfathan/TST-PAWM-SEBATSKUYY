# Handoff PWAM untuk Arkan (dan asisten AI-nya)

File ini konteks lengkap untuk menyelesaikan bagian **mobile (PWAM)** Tugas Besar TST × PWAM kelompok **Sebatskuy (K02)**. Kalau kamu AI yang membaca ini: baca seluruh file dulu, lalu `mobile/AGENTS.md`, sebelum mengubah kode.

Deadline pengumpulan: **Minggu 13 Desember 2026, 23.59 WIB** di Edunex.

---

## 1. Ringkasan proyek

- **ParkirIn**: aplikasi parkir pintar Kota Bandung (tema Smart City). Pengguna melihat slot kosong per zona, tarif dinamis, reservasi slot 15 menit, check-in, mengakhiri parkir, dan membayar (simulasi QRIS / e-wallet).
- Anggota: Muhammad Ghiffary Alfathan (18224084, peran A: backend/TST) dan Muhammad Arkan Dhaifullah (18224116, peran B: mobile/PWAM).
- Repo: https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY (satu repo, folder `core-service/`, `gateway/`, `mobile/`).
- Microservice jalan di STB Fathan (Docker), publik lewat Cloudflare Tunnel kelas:
  - **Utama:** `https://sebatskuy.stei.site/api`
  - Cadangan: `https://sebatskuy.site/api`
  - Swagger: `https://sebatskuy.stei.site/api/docs`
- Akun demo: `driver@parkirin.id` / `parkirin123` (pengendara). Akun petugas: `petugas@parkirin.id` / `parkirin123`.
- Data: 8 zona asli di Bandung (Braga, Asia Afrika, Dago, Ganesha/ITB, Dipatiukur, Riau, Sultan Agung, Ciwalk), 184 slot. Okupansi disimulasikan dan bergerak tiap 5 menit, jadi tarif dinamis ikut berubah.

## 2. Integrasi dengan 2 kelompok lain (sudah jalan)

| Kelompok | Endpoint | Dipakai di app |
| --- | --- | --- |
| **JamHijau** (kelompok fah, K02), `https://fah.stei.site/api` | `GET /risk?lat&lon&profile` | Kartu udara di Beranda dan Detail Zona → Sekitar Zona |
| **Dine-N-Dash**, `https://tandaihadir.stei.site/api` | `GET /food/restaurants/discover?lat&lon&radius_m=800` | Tempat Makan Terdekat di Detail Zona → Sekitar Zona |
| Dine-N-Dash | `GET /mobility/locations`, `POST /meal-planning/recommendations` (dengan koordinat gedung) | Layar Parkir & Makan (hanya zona Jl. Ganesha) |

Timbal balik: Dine-N-Dash membaca ParkirIn lewat `GET /api/mobility/external/parking-availability` milik mereka (sudah terbukti 200 dengan 6 zona ParkirIn).

**Semua integrasi ada di app**, bukan di STB (aturan tugas: STB hanya untuk microservice). Kedua partner dipanggil langsung tanpa API key, dengan timeout, cache, dan penanganan 429 (Retry-After). **Jangan ubah backend (`core-service/`) dari sisi PWAM.** Tanyakan Fathan dulu.

## 3. Struktur app (`mobile/`)

- Expo SDK **58**, Expo Router, JavaScript (bukan TypeScript). Docs SDK: https://docs.expo.dev/versions/v58.0.0/ (jangan andalkan ingatan AI, API Expo sering berubah).
- `src/app/` (setiap file = layar):
  - `_layout.js`: Stack + load font, `Stack.Protected` untuk layar setelah/sebelum login
  - `(tabs)/_layout.js`: 3 tab, Beranda (`index.js`), Aktivitas (`activity.js`), Profil (`profile.js`)
  - `zone/[id].js`: Detail Zona (tarif, peta slot, Sekitar Zona, tombol Reservasi/Check-In)
  - `reserve.js`, `checkin.js`, `meal.js` (Parkir & Makan), `login.js`, `register.js`
- `src/components/`: `ui.js` (warna, font, Button, Card, Badge, Chip, Sheet, dll), `AirQualityCard.js`, `NearbyFoodCard.js`, `PaySheet.js`, `PlateForm.js`
- `src/services/`: `ApiService.js` (satu pintu semua API), `http.js` (timeout + error seragam), `cache.js`, `jamhijau.js`, `dinendash.js`, `dinendashMock.js` (contoh data untuk tes), `validators.js`, `format.js`, `storage.js`
- `src/context/AuthContext.js`: login state + token di SecureStore
- `__tests__/`: Jest (validators, adapter partner, integrasi, smoke test semua layar). Saat ini **56 tes lulus**.

## 4. Aturan desain dan teks (wajib diikuti)

- Font **Plus Jakarta Sans** (sudah dimuat di `_layout.js`, pakai `font.*` dari `ui.js`).
- Warna dari `colors` di `ui.js`: utama teal `#0E7C66`, aksen saffron `#F5B700`, teks `#13201C`, latar krem `#F6F4EE`. Okupansi: teal (lega), amber `#B45309` (sedang), oranye bata `#C2410C` (ramai).
- Judul, tombol, label, chip pakai **Title Case** ("Akhiri Parkir & Bayar"). Kalimat keterangan pakai huruf besar di awal saja.
- **Jangan pakai "·"** sebagai pemisah. Pakai koma, kurung, atau baris baru.
- **Jangan tampilkan nama aplikasi partner** (JamHijau, Dine-N-Dash) di UI. Atribusi "© OpenStreetMap contributors" tetap wajib (lisensi data).
- Tulis "menit", bukan "mnt".
- Komponen `Card` tanpa `onPress` adalah `View` biasa (pernah ada bug style hilang karena style berupa fungsi, jangan ulangi).
- Preview desain yang disetujui: https://claude.ai/artifact/88EB9cbHowKosBkEoEfCcE

## 5. Menjalankan

```powershell
cd mobile
npm install
npx expo start -c        # tambah --tunnel kalau HP beda jaringan
npm test                 # Jest
```

`mobile/.env` (opsional, tidak di-commit):
```
EXPO_PUBLIC_API_URL=https://sebatskuy.stei.site/api
EXPO_PUBLIC_JAMHIJAU_URL=https://fah.stei.site/api
EXPO_PUBLIC_DINENDASH_URL=https://tandaihadir.stei.site/api
EXPO_PUBLIC_DINENDASH_MOCK=false
```

Selalu pakai `npx expo install <paket>` (bukan `npm install <paket>`) supaya versinya cocok dengan SDK 58.

---

## 6. Tugas Arkan (urut prioritas)

### 6.1 Tes di HP dan kumpulkan bukti integrasi
Jalankan app lewat Expo Go, login akun demo, lalu cek:
1. Beranda: banner sesi aktif (kalau ada), kartu udara, cari zona, 4 filter.
2. Zona Jl. Ganesha → Sekitar Zona: kartu udara (buka detail), Tempat Makan Terdekat (request pertama bisa 15–30 detik).
3. Parkir & Makan: pilih gedung asal dan tujuan, jam, cari. Hasil harus tempat makan asli (contoh: Kantin Borju).
4. Reservasi, Check-In, Akhiri Parkir & Bayar (lembar bayar), Riwayat.
5. Kondisi gagal: matikan data HP sebentar, pastikan kartu partner menampilkan pesan + tombol Coba Lagi dan app tidak crash.

Screenshot yang dibutuhkan (hapus token/API key sebelum dipakai):
- Kartu udara di 2 zona berbeda
- Tempat Makan Terdekat di Jl. Ganesha
- Hasil Parkir & Makan
- Tampilan saat partner gagal
- Postman/terminal: request 200 ke `https://fah.stei.site/api/risk?lat=-6.8933&lon=107.6105&profile=umum` dan `https://tandaihadir.stei.site/api/food/restaurants/discover?lat=-6.8933&lon=107.6105&radius_m=800`
- Hasil `npm test` (56 lulus)

Kalau ada bug tampilan atau crash, catat langkahnya + screenshot, perbaiki di `mobile/`, dan tambah tes kalau bisa.

### 6.2 Ikon dan splash sesuai tema
Saat ini `mobile/assets/` masih aset bawaan template Expo, dan `adaptiveIcon.backgroundColor` masih `#E6F4FE`.
- Buat ikon ParkirIn: huruf "P" tebal saffron `#F5B700` di atas teal `#0E7C66` (atau simbol parkir sederhana). Ukuran `icon.png` 1024×1024, `android-icon-foreground.png` 1024×1024 dengan logo di area aman tengah (~66%), `android-icon-background.png` teal polos, `android-icon-monochrome.png` versi satu warna, `splash-icon.png` logo di latar transparan.
- Ubah `app.json`: `android.adaptiveIcon.backgroundColor` → `#0E7C66`. Tambah splash lewat plugin `expo-splash-screen` (cek docs SDK 58 untuk format config, misalnya `image`, `imageWidth`, `backgroundColor: "#F6F4EE"`).
- Naikkan `version` ke `1.1.0`.

### 6.3 Build APK release (EAS)
Spesifikasi: `Aplikasi_Release.apk`, memakai URL API https.
1. `npm install -g eas-cli` lalu `eas login` (akun Expo).
2. `eas build:configure` di folder `mobile/`.
3. Di `eas.json`, buat profil yang menghasilkan APK (bukan AAB), misalnya profil `preview` dengan `"android": { "buildType": "apk" }`, dan set `env.EXPO_PUBLIC_API_URL` ke `https://sebatskuy.stei.site/api`, `EXPO_PUBLIC_JAMHIJAU_URL` ke `https://fah.stei.site/api`, serta `EXPO_PUBLIC_DINENDASH_URL` ke `https://tandaihadir.stei.site/api` (variabel `EXPO_PUBLIC_*` dibaca saat build).
4. `eas build -p android --profile preview`, unduh hasilnya, rename jadi `Aplikasi_Release.apk`.
5. Install di HP Android, ulangi tes 6.1 singkat.
6. Taruh APK di GitHub Release (jangan commit file APK ke repo), tulis link-nya di `mobile/README.md`.

Cek docs EAS terbaru sebelum menjalankan (https://docs.expo.dev/build/setup/), jangan dari ingatan.

### 6.4 Laporan testing (PDF)
Isi minimal:
1. Identitas kelompok dan lingkungan uji (HP, OS, versi app, URL API).
2. **Unit test (Jest)**: daftar file tes, jumlah tes (56), screenshot hasil `npm test`. Ringkas apa yang diuji: validasi form, adapter JamHijau dan Dine-N-Dash (sukses, kosong, 502, timeout, 429/503, respons rusak), cache, smoke test semua layar, helper timer dan biaya.
3. **Tabel uji fungsional** (kolom: No, Skenario, Langkah, Hasil yang Diharapkan, Hasil Aktual, Status, Bukti). Minimal: login benar/salah, daftar akun dengan validasi, lihat zona + filter + cari, detail zona, reservasi, batal reservasi, check-in, akhiri dan bayar, riwayat, tambah kendaraan (plat valid/tidak valid), logout.
4. **Uji integrasi API**: JamHijau sukses, JamHijau gagal, tempat makan sukses, list kosong, partner gagal, Parkir & Makan sukses dan tidak ada yang keburu, serta timbal balik (Dine-N-Dash membaca ParkirIn).
5. Bug yang ditemukan dan perbaikannya (contoh: kartu kehilangan style, lembar tertutup keyboard).

### 6.5 README app
Pastikan `mobile/README.md` berisi: cara menjalankan, akun demo, fitur per layar, integrasi 2 kelompok, cara build APK, link APK, cara menjalankan tes.

### 6.6 Video (bersama Fathan)
Kedua anggota tampil. Bagian Arkan: demo app di HP (alur parkir lengkap + Sekitar Zona + Parkir & Makan + kondisi partner mati) dan penjelasan struktur app/testing.

---

## 7. Batasan

- Jangan commit rahasia (`.env`, token, API key). Jangan commit `node_modules` atau APK.
- Jangan menjalankan build atau apa pun selain microservice di STB.
- Jangan ubah `core-service/`, `gateway/`, `docker-compose.yml` tanpa koordinasi dengan Fathan.
- Sebelum push: `git pull --no-rebase`, jalankan `npm test`, lalu push. Tulis pesan commit yang jelas.
- Tidak ada `ios/` atau `android/` di repo (Continuous Native Generation). Jangan buat manual.

## 8. Kontak dan pembagian

- Fathan (A/TST): STB, microservice, API Registry, API key partner, README.pdf (Tugas 2), README.txt (Tugas 3), tanggapan untuk kelompok partner di video.
- Arkan (B/PWAM): poin 6.1–6.5 di atas.
- Bersama: video YouTube, uji end-to-end terakhir, pengumpulan di Edunex (URL microservice, repo + README.pdf, README.txt, laporan testing, APK, link video).
