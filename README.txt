PARKIRIN+ : PARKIR SEHAT DAN TEPAT WAKTU
Tugas 3 Tugas Besar II3160 TST x II3140 PWAM - Integrasi Layanan dan Platform
Kelompok Sebatskuy (K02)
  Muhammad Ghiffary Alfathan (18224084) - Backend & Bisnis
  Muhammad Arkan Dhaifullah (18224116)  - Mobile Developer

Repositori : https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY
API sendiri: https://sebatskuy.stei.site/api   (cadangan: https://sebatskuy.site/api)
Swagger    : https://sebatskuy.stei.site/api/docs


1. LAYANAN BARU
---------------
ParkirIn+ menggabungkan tiga layanan menjadi satu pengalaman parkir di sekitar kampus:

  ParkirIn (kelompok sendiri) : cari slot kosong, tarif dinamis, reservasi, sesi, bayar
  JamHijau (kelompok fah)     : kualitas udara + jam aman beraktivitas di luar
  Dine-N-Dash                 : warung yang masih keburu sebelum kelas

Alur pakai:
  1. Pengguna memilih zona parkir di tab "Cari Parkir".
  2. Detail Zona menampilkan slot, tarif, dan kondisi udara di koordinat zona itu
     (JamHijau), sesuai profil kesehatan pengguna (umum, asma, lansia, ibu hamil, anak).
     Gunanya: memutuskan perlu jalan kaki jauh dari tempat parkir atau tidak.
  3. Untuk zona Jl. Ganesha (ITB), tombol "Cari warung sebelum kelas" membuka layar
     Parkir & Makan. Pengguna mengisi lokasi asal, lokasi kelas, jam, dan cara makan.
     Dine-N-Dash menghitung warung yang masih keburu.
  4. Tab "Info Kota" merangkum parkir terdekat ITB, kualitas udara, dan saran parkir
     (udara buruk: parkir terdekat, udara baik: parkir paling lega).


2. ARSITEKTUR
-------------

  [Aplikasi mobile ParkirIn (Expo)]
     |  mobile/src/services/ApiService.js  <- layanan integrasi (bukan di STB)
     |     |-- http.js      timeout 10 detik, format error seragam
     |     |-- cache.js     cache + fallback data terakhir
     |     |-- jamhijau.js  adapter JamHijau
     |     |-- dinendash.js adapter Dine-N-Dash (+ dinendashMock.js)
     |
     |-- HTTPS --> sebatskuy.stei.site/api   ParkirIn core-service (STB, Docker)
     |-- HTTPS --> fah.stei.site/api         JamHijau (kelompok fah)
     |-- HTTPS --> <URL Dine-N-Dash>/api      Dine-N-Dash (mock selama belum online)

Sesuai aturan tugas, STB hanya menjalankan microservice (core-service, gateway Nginx,
cloudflared). Layanan integrasi digabung ke aplikasi mobile (slide "Arsitektur Target":
"digabung ke aplikasi mobile").


3. KESEPAKATAN INTEGRASI
------------------------

a) JamHijau - kelompok fah (Syafaq Jiwa Raharjo, Faiz Muhammad Sauqi)
   Base URL   : https://fah.stei.site/api   (Swagger: /api/docs)
   Endpoint   : GET /risk?lat=&lon=&profile=
   Dipakai di : Detail Zona (kartu Kondisi udara sekitar), Info Kota
   Data       : level jam sekarang (HIJAU/KUNING/MERAH, bisa null), ISPU, UV, suhu,
                heat index, greenWindow, 6 jam ke depan
   Auth       : X-API-Key opsional (minta lewat GitHub Issue github.com/faizsauqii/fah)
   Batas      : tanpa key 30 req/menit per IP, dengan key 120 req/menit
   Cara kami  : koordinat dibulatkan 2 desimal, cache 15 menit per koordinat+profil
   Kontak     : GitHub Issue di repositori mereka

b) Dine-N-Dash (repositori github.com/danyaSoe/dine-n-dash)
   Base URL   : belum online saat dokumen ini ditulis
   Endpoint   : GET /api/mobility/locations
                POST /api/meal-planning/recommendations
   Dipakai di : layar Parkir & Makan (dari Detail Zona Jl. Ganesha dan Info Kota)
   Data kirim : origin, destination, ready_time (HH:MM), class_start (HH:MM),
                buffer_minutes, meal_mode, meal_duration_minutes
   Auth       : tanpa auth
   Cara kami  : selama URL kosong, app memakai mock yang mengikuti kontrak dan data
                contoh mereka (hasilnya sama persis dengan contoh di dokumentasi mereka,
                lihat __tests__/dinendash.test.js). Setelah online cukup isi
                EXPO_PUBLIC_DINENDASH_URL.

c) API ParkirIn untuk kelompok lain
   Endpoint   : GET /api/public/availability?near=lat,lng&radiusKm=
   Auth       : X-API-Key opsional (satu key per kelompok)
   Batas      : tanpa key 30 req/menit per IP, dengan key 120 req/menit
   Dokumen    : INTEGRATION_GUIDE.md dan /api/docs
   Dipakai    : Dine-N-Dash (Campus Mobility, endpoint /external/parking-availability)


4. TAHAN GANGGUAN
-----------------
- Semua request punya timeout 10 detik.
- JamHijau mati: Detail Zona tetap jalan, kartu udara menampilkan pesan dan tombol
  "Coba lagi". Kalau ada data lama, data itu ditampilkan dengan tanda waktu.
- Dine-N-Dash mati atau error: form menampilkan pesan, fitur parkir lain tidak terganggu.
- Respons rusak atau HTML dari gateway tidak membuat app crash.
- Info Kota memuat tiap sumber terpisah, satu sumber mati tidak menghentikan yang lain.


5. MENJALANKAN
--------------
  cd mobile
  npm install
  cp .env.example .env
  npx expo start            (scan QR dengan Expo Go)
  npm test                  (33 unit test Jest)

  Akun demo: driver@parkirin.id / parkirin123


6. BUKTI INTEGRASI
------------------
- Unit test integrasi: mobile/__tests__/integration.test.js (JamHijau normal, mati,
  rate limit, cache, timeout, respons HTML) dan dinendash.test.js.
- Pemakaian API ParkirIn oleh kelompok lain tercatat per API key:
  GET /api/admin/api-keys (admin).
- Screenshot dan rekaman layar ada di video.
