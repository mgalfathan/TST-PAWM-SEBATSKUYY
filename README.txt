PARKIRIN+ : PARKIR SEHAT DAN TEPAT WAKTU
Tugas 3 Tugas Besar II3160 TST x II3140 PWAM, Integrasi Layanan dan Platform
Kelompok Sebatskuy (K02)
  Muhammad Ghiffary Alfathan (18224084), Backend & Bisnis
  Muhammad Arkan Dhaifullah (18224116), Mobile Developer

URL layanan baru : aplikasi mobile ParkirIn, APK di
                   https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY/releases/tag/v1.1.0
Repositori       : https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY
API sendiri      : https://sebatskuy.stei.site/api   (cadangan: https://sebatskuy.site/api)
Swagger          : https://sebatskuy.stei.site/api/docs
Akun demo        : driver@parkirin.id / parkirin123
Video            : https://youtu.be/ynGTQwE78Xo


1. LAYANAN BARU
---------------
ParkirIn+ menggabungkan tiga layanan menjadi satu pengalaman parkir di sekitar kampus:

  ParkirIn (kelompok sendiri) : slot kosong, tarif dinamis, reservasi, sesi, bayar
  JamHijau (kelompok fah)     : kualitas udara per jam dan rentang aman beraktivitas di luar
  Dine-N-Dash                 : tempat makan sekitar zona dan yang masih keburu sebelum kelas

Alur pakai:
  1. Beranda: pengguna mencari zona parkir (filter Terdekat, Ada Slot, Termurah,
     Kampus). Ringkasan udara mengikuti zona tempat pengguna parkir, selain itu
     sekitar Kampus ITB.
  2. Detail Zona: slot kosong, tarif dinamis dan alasannya, peta slot. Bagian
     "Sekitar Zona" berisi:
       - Kondisi udara di koordinat zona (JamHijau), sesuai profil kesehatan
         (umum, asma, lansia, ibu hamil, anak), lengkap dengan waktu prakiraan.
       - Tempat Makan Terdekat dalam radius 800 m (Dine-N-Dash, data OpenStreetMap):
         nama, jenis, jarak dari zona, jam buka perkiraan.
     Gunanya: memutuskan parkir di zona mana dan perlu jalan kaki jauh atau tidak.
  3. Zona Jl. Ganesha: kartu "Parkir & Makan" membuka form jadwal. Pengguna memilih
     gedung asal dan gedung kelas, jam siap, jam kelas, dan cara makan. Dine-N-Dash
     menghitung tempat makan yang masih keburu dari koordinat gedung.
  4. Reservasi atau check-in, lalu akhiri parkir dan bayar di aplikasi.


2. ARSITEKTUR
-------------

  [Aplikasi mobile ParkirIn (Expo)]  <- layanan integrasi ada di sini, bukan di STB
     |  mobile/src/services/
     |     ApiService.js   satu pintu semua API
     |     http.js         timeout, format error seragam (ParkirIn, FastAPI), Retry-After
     |     cache.js        cache + data terakhir saat sumber gagal
     |     jamhijau.js     adapter JamHijau (Anti-Corruption Layer)
     |     dinendash.js    adapter Dine-N-Dash (Anti-Corruption Layer)
     |
     |-- HTTPS --> sebatskuy.stei.site/api      ParkirIn core-service (STB, Docker)
     |-- HTTPS --> fah.stei.site/api            JamHijau (kelompok fah)
     |-- HTTPS --> tandaihadir.stei.site/api    Dine-N-Dash

  [Dine-N-Dash] --HTTPS--> sebatskuy.stei.site/api/public/availability   (timbal balik)
  [JamHijau]    --HTTPS--> sebatskuy.stei.site/api/public/availability   (timbal balik)

Sesuai aturan tugas, STB hanya menjalankan microservice (core-service, gateway Nginx,
cloudflared). Layanan integrasi digabung ke aplikasi mobile. Kedua API partner
dipanggil langsung tanpa API key lewat endpoint publik mereka.


3. KESEPAKATAN INTEGRASI
------------------------

a) JamHijau, kelompok fah (Syafaq Jiwa Raharjo, Faiz Muhammad Sauqi)
   Base URL   : https://fah.stei.site/api   (Swagger: /api/docs)
   Endpoint   : GET /risk?lat=&lon=&profile=
   Dipakai di : Beranda (ringkasan udara) dan Detail Zona, Sekitar Zona
   Data       : location.timezone, generatedAt, greenWindow, hours[] (level
                HIJAU/KUNING/MERAH atau null, ISPU, UV, suhu, heat index)
   Auth       : tanpa key (X-API-Key opsional)
   Batas      : tanpa key 30 permintaan/menit per IP, 429 dengan Retry-After: 60
   Cara kami  : koordinat dibulatkan 2 desimal, cache 15 menit per koordinat dan profil,
                saat 429 app berhenti memanggil sampai Retry-After habis
   Kontak     : GitHub Issue https://github.com/faizsauqii/fah/issues

b) Dine-N-Dash (https://github.com/danyaSoe/dine-n-dash)
   Base URL   : https://tandaihadir.stei.site/api   (Swagger: /api/docs)
   Endpoint   : GET  /food/restaurants/discover?lat=&lon=&radius_m=800
                GET  /mobility/locations
                POST /meal-planning/recommendations
   Dipakai di : Detail Zona, Sekitar Zona (tempat makan terdekat) dan layar
                Parkir & Makan (zona Jl. Ganesha)
   Data kirim : rencana makan: origin, destination, origin_lat/lon,
                destination_lat/lon, ready_time dan class_start (HH:MM),
                buffer_minutes, meal_mode, meal_duration_minutes
   Data pakai : restaurants[] (name, amenity, cuisine, opening_hours, lat, lon),
                attribution OpenStreetMap, recommendations[], unavailable_reasons[],
                estimation_notes[]
   Auth       : tanpa auth
   Cara kami  : food discover bisa sekitar 32 detik saat cache mereka kosong, jadi
                timeout-nya 45 detik (endpoint lain 30 detik). Tempat makan untuk 3 zona
                terdekat diambil di belakang layar saat Beranda dibuka, request yang sama
                dipakai bersama, dan hasil di-cache 30 menit per zona (daftar gedung 1
                hari). Data asli tidak pernah diganti data tiruan saat gagal.
   Kontak     : GitHub Issue https://github.com/danyaSoe/dine-n-dash/issues

c) API ParkirIn untuk kelompok lain
   Endpoint   : GET /api/public/availability?near=lat,lng&radiusKm=
                GET /api/public/availability/:zoneId
   Format     : JSON v1 {version, source, data[], count}, tarif dalam IDR per jam,
                jarak dalam km
   Auth       : tanpa auth, atau X-API-Key (satu key per kelompok)
   Batas      : tanpa key 30 permintaan/menit per IP, dengan key 120 permintaan/menit
   Dokumen    : docs/INTEGRATION_GUIDE.md, /api/docs, akun uji driver@parkirin.id
   Dipakai    : Dine-N-Dash, lewat adapter GET /api/mobility/external/parking-availability
                JamHijau (fah), fitur parkir terdekat di layar Detail Rencana
   Kontak     : Fathan (PIC backend), GitHub Issue repositori ini


4. TAHAN GANGGUAN
-----------------
- Setiap kartu partner dimuat terpisah, dengan timeout (10 detik JamHijau, 30 detik
  Dine-N-Dash, 45 detik food discover) dan pesan error + tombol "Coba Lagi". Kartu
  tempat makan tidak memblokir layar: tampil kerangka daftar saat menunggu, dan hasil
  lama langsung tampil sambil diperbarui.
- Ada data lama di cache: data itu ditampilkan dengan tanda "hasil terakhir".
- Respons kosong ditampilkan sebagai keadaan kosong, bukan error.
- 429 dari partner: app menunggu sesuai header Retry-After.
- Respons rusak atau HTML dari gateway tidak membuat app crash.
- Saat pengguna cepat berganti zona, respons zona sebelumnya diabaikan.
- Satu partner mati tidak menghentikan fitur parkir atau kartu partner lain.


5. MENJALANKAN
--------------
  cd mobile
  npm install
  cp .env.example .env
  npx expo start            (scan QR dengan Expo Go)
  npm test                  (56 tes Jest)

  Backend: cd core-service && npm test   (9 tes end-to-end)


6. BUKTI INTEGRASI
------------------
a) Tes otomatis
   - mobile/__tests__/integration.test.js: JamHijau sukses, data lama saat mati,
     429 + Retry-After, cache, timeout, respons HTML. Dine-N-Dash: tempat makan
     (urut jarak, label), list kosong, 502, respons rusak, daftar gedung, rencana
     makan dengan koordinat, timeout khusus 45 detik untuk pencarian tempat
     makan, request bersama, dan prefetch (23 tes).
   - mobile/__tests__/screens.test.js: semua layar bisa dimuat.
   - Total 61 tes Jest dan 11 tes core-service, semuanya lulus dan dijalankan
     otomatis oleh GitHub Actions di setiap push.

b) Pemanggilan live (6 Desember 2026)
   - JamHijau: GET https://fah.stei.site/api/risk?lat=-6.8933&lon=107.6105&profile=umum
     -> 200, generatedAt 2026-12-06T00:35+07:00, level KUNING,
     greenWindow 15.00 sampai 18.00
   - Dine-N-Dash: GET .../food/restaurants/discover?lat=-6.8933&lon=107.6105&radius_m=800
     -> 200, tempat makan asli sekitar Jl. Ganesha (Kantin Garasi, Mambo FoodCourt, dll)
   - Dine-N-Dash: POST .../meal-planning/recommendations (dengan koordinat gedung)
     -> 200, success true, rekomendasi Kantin Borju dan lainnya
   - Timbal balik: GET https://tandaihadir.stei.site/api/mobility/external/
     parking-availability?lat=-6.8933&lng=107.6105&radius_km=2
     -> 200, source "ParkirIn", 6 zona ParkirIn dengan slot kosong dan tarif

c) Screenshot di HP Samsung Galaxy A55, 19 Desember 2026 (folder docs/bukti/)
   - I01-a-udara-cihampelas.jpg, I01-b-udara-beranda.jpg   kartu udara
   - I02-a-udara-gagal.jpg                    kartu udara saat koneksi putus
   - I03-a-tempat-makan.jpg                   Tempat Makan Terdekat di Ganesha
   - I05-a-makan-gagal.jpg                    tempat makan gagal dimuat, Coba Lagi
   - I06-a-form.jpg, I06-b-rekomendasi.jpg    form dan hasil Parkir & Makan
   - I07-a-tidak-keburu.jpg                   jadwal terlalu mepet
   - I09-a-loading.jpg, I12-a-makan-loading.jpg   indikator loading
   - I13-a-mode-pesawat.jpg, I13-b-detail-offline.jpg  API tidak terjangkau
   - F01 sampai F12                           uji fungsional aplikasi
   Timbal balik (Dine-N-Dash membaca ParkirIn) dibuktikan lewat pemanggilan
   live di poin b. Semua juga ditunjukkan di video.
