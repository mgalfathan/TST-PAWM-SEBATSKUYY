# ParkirIn

**Layanan parkir pintar Kota Bandung**: slot kosong per zona, tarif dinamis, reservasi, sesi parkir, dan pembayaran dalam satu aplikasi.

Tugas Besar II3160 Teknologi Sistem Terintegrasi × II3140 Pengembangan Aplikasi Web & Mobile, topik Smart City. Repositori ini berisi microservice inti yang berjalan di STB, gateway Nginx, konfigurasi Cloudflare Tunnel, dan aplikasi mobile Expo.

| Item | Nilai |
| --- | --- |
| Kelompok | Sebatskuy (K02) |
| Anggota | Muhammad Ghiffary Alfathan (18224084), Backend & Bisnis<br>Muhammad Arkan Dhaifullah (18224116), Mobile Developer |
| URL publik | `https://sebatskuy.stei.site` (domain kelas K02), cadangan `https://sebatskuy.site` |
| Base URL API | `https://sebatskuy.stei.site/api` |
| Dokumentasi API | [`/api/docs`](https://sebatskuy.stei.site/api/docs) (Swagger UI), [`/api/openapi.yaml`](https://sebatskuy.stei.site/api/openapi.yaml) |
| Akun uji | `driver@parkirin.id` / `parkirin123` (pengendara), `petugas@parkirin.id` / `parkirin123` (petugas) |
| Aplikasi Android | APK di [GitHub Releases v1.1.0](https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY/releases/tag/v1.1.0) |
| Video demo | https://youtu.be/ynGTQwE78Xo |

## Daftar isi

1. [Arsitektur](#1-arsitektur)
2. [Cara mendapat akses](#2-cara-mendapat-akses)
3. [Daftar endpoint](#3-daftar-endpoint)
4. [Contoh request](#4-contoh-request)
5. [Deploy di STB](#5-deploy-di-stb)
6. [Menjalankan secara lokal](#6-menjalankan-secara-lokal)
7. [Struktur repositori](#7-struktur-repositori)
8. [Batasan](#8-batasan)
9. [Integrasi dengan kelompok lain (Tugas 3)](#9-integrasi-dengan-kelompok-lain-tugas-3)
10. [Dokumen pengumpulan](#10-dokumen-pengumpulan)

## 1. Arsitektur

```
 Aplikasi mobile (Expo)          Kelompok lain (JamHijau, Dine-N-Dash)
          |                            |
          v                            v
 https://sebatskuy.stei.site   (HTTPS, Cloudflare, tunnel kelas k02-sebatskuy)
          |
   cloudflared (layanan systemd di STB)  ->  Nginx host :80  (reverse proxy ke :8080)
          |
   Nginx gateway :8080 -> :80  (container: gateway, rate limit 10 req/s per IP)
          |
   core-service :3000 (container: core-service, Node.js + Express)
          |
   Volume parkirin-data  (/data/db.json)

 Cadangan: https://sebatskuy.site -> container tunnel (profile token) -> gateway:80
```

Semua container berjalan di STB (Armbian + Docker) lewat `docker-compose.yml`. STB hanya menjalankan microservice. Integrasi dengan API kelompok lain (Tugas 3) ada di aplikasi mobile, lihat [bagian 9](#9-integrasi-dengan-kelompok-lain-tugas-3).

| Container | Image | Batas memori | Batas CPU | Fungsi |
| --- | --- | --- | --- | --- |
| core-service | build `./core-service` (node:22-alpine) | 256 MB | 0.5 | API utama ParkirIn |
| gateway | nginx:1.28-alpine | 64 MB | 0.25 | Reverse proxy, rate limit |
| tunnel / tunnel-quick | cloudflare/cloudflared | 64 MB | 0.25 | Akses publik via Cloudflare (pilih salah satu profile) |

Pembagian modul di core-service mengikuti bounded context dari Tugas 1:

| Bounded context | Jenis | File | Prefix endpoint |
| --- | --- | --- | --- |
| Okupansi Slot | Core | `src/routes/zones.js` | `/api/zones`, `/api/slots` |
| Tarif Dinamis | Core | `src/domain.js`, `src/routes/zones.js` | `/api/zones/:id/tariff` |
| Reservasi & Sesi Parkir | Core | `src/routes/parking.js` | `/api/reservations`, `/api/sessions` |
| Penegakan Parkir | Supporting | `src/routes/enforcement.js` | `/api/enforcement` |
| Identitas & Akun | Generic | `src/routes/auth.js` | `/api/auth` |
| Pembayaran (mock, ACL) | Generic | `src/routes/parking.js` | `/api/sessions/:id/pay` |
| Open Host Service | Integrasi | `src/routes/public.js` | `/api/public` |

Aturan domain utama:

- Tarif per jam = tarif dasar x pengali okupansi (0.8 jika < 50%, 1.0 jika 50 sampai 80%, 1.5 jika > 80%), ditambah 0.2 pada jam sibuk WIB (07.00 sampai 09.00 dan 16.00 sampai 19.00). Hasilnya dibulatkan ke Rp500 dan dibatasi tarif minimum dan maksimum zona.
- Reservasi menahan satu slot selama 15 menit. Setelah lewat, reservasi kedaluwarsa dan slot dilepas.
- Tarif dikunci saat reservasi atau check-in. Biaya = durasi dibulatkan ke atas per jam x tarif terkunci.
- Slot yang terisi menurut sensor tetapi tidak punya sesi aktif masuk daftar pelanggaran.

## 2. Cara mendapat akses

### Autentikasi (JWT)

1. Login lewat `POST /api/auth/login` atau daftar lewat `POST /api/auth/register`.
2. Ambil `token` dari respons.
3. Kirim di setiap request: `Authorization: Bearer <token>`. Token berlaku 12 jam.

### Otorisasi (peran)

| Peran | Akun demo | Bisa mengakses |
| --- | --- | --- |
| driver | `driver@parkirin.id` / `parkirin123` | Zona, tarif, reservasi, sesi, pembayaran milik sendiri |
| officer | `petugas@parkirin.id` / `parkirin123` | Semua akses driver + penegakan + update sensor |
| admin | `admin@parkirin.id`, password diatur lewat `ADMIN_PASSWORD` di `.env` (tidak dibagikan) | Semua akses + atur tarif + terbitkan API key |
| sensor | header `X-Sensor-Key` | Hanya `PATCH /api/slots/:id/sensor` |

Registrasi publik selalu mendapat peran `driver`. Data milik pengguna lain ditolak dengan `403`.

### Akses untuk kelompok lain

Endpoint `/api/public/*` terbuka tanpa login. Formatnya versi `v1` dan dijaga stabil (Open Host Service + Published Language).

| Pemanggil | Header | Batas |
| --- | --- | --- |
| Tanpa key (per IP) | — | 30 request/menit |
| Dengan API key (per kelompok) | `X-API-Key: pk_...` | 120 request/menit |

Key salah atau dicabut: `401 INVALID_API_KEY`. Melewati batas: `429 RATE_LIMITED` dengan header `Retry-After`.

Menerbitkan key untuk kelompok lain (admin):

```bash
TOKEN=$(curl -s -X POST $BASE/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@parkirin.id","password":"<ADMIN_PASSWORD>"}' | jq -r .token)
curl -X POST $BASE/admin/api-keys -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"group":"fah","contact":"WA ketua kelompok"}'
```

Nilai `apiKey` di respons hanya tampil sekali. `GET /api/admin/api-keys` menampilkan daftar key dan jumlah pemanggilan per kelompok. `POST /api/admin/api-keys/:id/revoke` mencabut key.

Dokumentasi interaktif: **`/api/docs`** (Swagger UI), spesifikasi di `/api/openapi.yaml`.

## 3. Daftar endpoint

Semua endpoint diawali base URL `https://sebatskuy.stei.site` (cadangan `https://sebatskuy.site`).

| Method | Endpoint | Auth | Keterangan |
| --- | --- | --- | --- |
| GET | `/` | Publik | Halaman depan (HTML) |
| GET | `/api` | Publik | Info layanan dan daftar endpoint (JSON) |
| GET | `/api/health` | Publik | Status service |
| GET | `/api/docs` | Publik | Swagger UI |
| GET | `/api/openapi.yaml` | Publik | Spesifikasi OpenAPI 3.0 |
| GET | `/api/public/availability` | Publik | Ketersediaan semua zona. Query opsional `near=lat,lng` dan `radiusKm` |
| GET | `/api/public/availability/:zoneId` | Publik | Ketersediaan satu zona |
| POST | `/api/auth/register` | Publik | Daftar akun pengendara |
| POST | `/api/auth/login` | Publik | Login, mendapat JWT |
| GET | `/api/auth/me` | Login | Profil pengguna |
| POST | `/api/auth/me/vehicles` | Login | Tambah plat nomor kendaraan |
| PUT | `/api/auth/me/vehicles/:plate` | Login | Ubah plat nomor. Ditolak 409 kalau plat sedang dipakai reservasi atau sesi aktif |
| DELETE | `/api/auth/me/vehicles/:plate` | Login | Hapus plat nomor. Ditolak 409 kalau plat sedang dipakai reservasi atau sesi aktif |
| GET | `/api/zones` | Login | Daftar zona. Query opsional `available=true` |
| GET | `/api/zones/:zoneId` | Login | Detail zona, tarif, status tiap slot |
| GET | `/api/zones/:zoneId/tariff` | Login | Rincian tarif dinamis |
| PUT | `/api/zones/:zoneId/tariff` | admin | Ubah tarif dasar dan batas tarif |
| PATCH | `/api/slots/:slotId/sensor` | sensor, officer, admin | Simulasi sensor atau ANPR mengubah status slot |
| POST | `/api/reservations` | Login | Buat reservasi |
| GET | `/api/reservations/me` | Login | Riwayat reservasi |
| POST | `/api/reservations/:id/cancel` | Pemilik | Batalkan reservasi |
| POST | `/api/sessions` | Login | Check-in, mulai sesi parkir |
| GET | `/api/sessions/me` | Login | Riwayat sesi |
| GET | `/api/sessions/:id` | Pemilik | Detail sesi |
| POST | `/api/sessions/:id/end` | Pemilik | Check-out, hitung biaya |
| POST | `/api/sessions/:id/pay` | Pemilik | Bayar (`qris` atau `ewallet`, simulasi) |
| GET | `/api/enforcement/violations` | officer, admin | Daftar kandidat pelanggaran |
| POST | `/api/enforcement/violations` | officer, admin | Catat tindakan (`teguran`, `tilang`, `derek`) |
| GET | `/api/enforcement/records` | officer, admin | Riwayat tindakan |
| GET | `/api/admin/api-keys` | admin | Daftar API key + statistik pemakaian |
| POST | `/api/admin/api-keys` | admin | Terbitkan API key untuk satu kelompok |
| POST | `/api/admin/api-keys/:id/revoke` | admin | Cabut API key |

Format error selalu sama:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Input tidak valid.", "details": { "plateNumber": "format plat contoh: D 1234 ABC" } } }
```

| Status | Arti |
| --- | --- |
| 400 | Body atau query tidak valid |
| 401 | Belum login atau token salah |
| 403 | Peran tidak diizinkan atau bukan pemilik data |
| 404 | Data atau route tidak ditemukan |
| 409 | Konflik, misalnya zona penuh atau reservasi ganda |
| 422 | Validasi field gagal |
| 429 | Terlalu banyak request (`RATE_LIMITED`, lihat header `Retry-After`) |

## 4. Contoh request

Set variabel dulu:

```bash
BASE=https://sebatskuy.stei.site/api
```

Login:

```bash
curl -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"driver@parkirin.id","password":"parkirin123"}'
```

```json
{ "token": "eyJhbGciOi...", "user": { "id": "U-1", "name": "Pengendara Demo", "role": "driver", "vehicles": ["D 1234 ABC"] } }
```

Daftar zona (simpan token di `TOKEN`):

```bash
curl $BASE/zones -H "Authorization: Bearer $TOKEN"
```

Contoh objek pertama dari 8 zona (`count` = 8). Okupansi dan tarif berubah mengikuti simulasi:

```json
{ "id": "Z-BRAGA", "name": "Jl. Braga", "address": "Jl. Braga (Jl. Naripan - Jl. Suniaraja)", "district": "Sumur Bandung", "kind": "on_street", "operatingHours": "07.00-23.00", "location": { "lat": -6.9175, "lng": 107.6093 }, "totalSlots": 24, "freeSlots": 1, "occupancyRate": 0.96, "baseTariff": 5000, "tariffPerHour": 7500 }
```

Reservasi, check-in, check-out, bayar:

```bash
curl -X POST $BASE/reservations -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"zoneId":"Z-BRAGA","plateNumber":"D 1234 ABC"}'

curl -X POST $BASE/sessions -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"zoneId":"Z-BRAGA","plateNumber":"D 1234 ABC"}'

curl -X POST $BASE/sessions/S-0001/end -H "Authorization: Bearer $TOKEN"

curl -X POST $BASE/sessions/S-0001/pay -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"method":"qris"}'
```

Data publik untuk kelompok lain (tanpa token):

```bash
curl "$BASE/public/availability?near=-6.8932,107.6106&radiusKm=2"
```

Respons berisi `version`, `source`, `data` (array zona) dan `count` (jumlah zona, di sini 6). Contoh objek pertama di `data`:

```json
{ "zoneId": "Z-ITB", "name": "Jl. Ganesha (ITB)", "lat": -6.8933, "lng": 107.6105, "totalSlots": 16, "freeSlots": 11, "occupancyRate": 0.31, "tariffPerHour": 3000, "currency": "IDR", "updatedAt": "2026-12-20T05:41:52.428Z", "distanceKm": 0.02 }
```

Simulasi sensor:

```bash
curl -X PATCH $BASE/slots/Z-ITB-01/sensor -H "X-Sensor-Key: <SENSOR_API_KEY>" \
  -H "Content-Type: application/json" -d '{"occupied":true,"plateNumber":"B 99 ZZ"}'
```

## 5. Deploy di STB

Prasyarat: STB sudah Armbian, Docker dan Docker Compose terpasang.

```bash
git clone https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY.git
cd TST-PAWM-SEBATSKUYY
cp .env.example .env
nano .env        # isi JWT_SECRET dan SENSOR_API_KEY
```

Pilih salah satu cara membuka akses publik:

| Profile | Kapan dipakai | URL |
| --- | --- | --- |
| `quick` | Cadangan kalau belum punya domain | `https://<acak>.trycloudflare.com`, berubah setiap restart |
| `token` | Tunnel di akun Cloudflare sendiri dengan domain (cadangan) | `https://sebatskuy.site` |
| layanan systemd | Tunnel kelas `k02-sebatskuy` (utama), dipasang dengan `cloudflared service install <token>` dari asisten | `https://sebatskuy.stei.site` |

**Opsi A: quick tunnel (tanpa akun, tanpa token)**

```bash
docker compose --profile quick up -d --build
docker compose logs tunnel-quick | grep trycloudflare.com
curl https://<acak>.trycloudflare.com/api/health
```

**Opsi B: tunnel dengan token**

Isi `TUNNEL_TOKEN` di `.env`. Di dashboard Cloudflare Zero Trust, buka tunnel, Add route > Published application, hostname `sebatskuy.site`, Service URL `http://gateway:80`.

```bash
docker compose --profile quick down      # kalau sebelumnya pakai quick tunnel
docker compose --profile token up -d --build
curl https://sebatskuy.site/api/health
```

**Opsi C: tunnel kelas (utama)**

Tunnel `k02-sebatskuy` berjalan sebagai layanan `cloudflared` di host STB, hostname `sebatskuy.stei.site` diarahkan asisten ke `http://localhost:80`. Nginx host meneruskan ke gateway:

```nginx
server {
    listen 80;
    server_name sebatskuy.stei.site sebatskuy.site localhost;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header CF-Connecting-IP $http_cf_connecting_ip;
    }
}
```

```bash
sudo systemctl status cloudflared
curl https://sebatskuy.stei.site/api/health
```

Setelah terpasang, deploy berjalan otomatis: setiap push ke `main` dites oleh GitHub Actions (`.github/workflows/ci.yml`), lalu `deploy.yml` menjalankan `git pull` dan `docker compose up -d --build` di STB lewat self-hosted runner dan mengecek `/api/health`.

Port router tidak perlu dibuka di semua opsi. Port `8080` di STB hanya untuk tes lokal (`curl http://localhost:8080/api/health`).

Perintah berguna:

| Perintah | Fungsi |
| --- | --- |
| `docker compose logs -f core-service` | Lihat log API |
| `docker compose restart core-service` | Restart API |
| `docker stats` | Pantau pemakaian memori dan CPU |
| `docker compose --profile quick down -v` | Hapus container dan data (reset ke data awal) |
| `docker compose cp core-service:/data/db.json ./backup/db-$(date +%F).json` | Backup database (lakukan berkala) |

## 6. Menjalankan secara lokal

Backend (Node.js 20 ke atas):

```bash
cd core-service
npm install
npm test         # tes end-to-end API (node:test)
npm run dev      # http://localhost:3000, buka /api/docs untuk Swagger
```

Aplikasi mobile:

```bash
cd mobile
npm install
cp .env.example .env     # URL API ParkirIn, JamHijau, dan Dine-N-Dash
npx expo start           # scan QR dengan Expo Go, atau tekan w untuk web
npm test                 # tes Jest: validasi form, adapter partner, cache, timeout, layar
```

Detail aplikasi mobile (fitur per layar, build APK) ada di [`mobile/README.md`](mobile/README.md).

## 7. Struktur repositori

```
TST-PAWM-SEBATSKUYY/
├── README.md                  dokumen ini (Tugas 2)
├── README.pdf                 versi PDF README untuk pengumpulan Tugas 2
├── README.txt                 dokumen integrasi Tugas 3 (ParkirIn+)
├── docker-compose.yml         core-service, gateway, tunnel (profile quick / token)
├── .env.example               contoh konfigurasi, salin ke .env
├── .github/workflows/         ci.yml (tes otomatis) dan deploy.yml (deploy ke STB)
├── gateway/
│   └── nginx.conf             reverse proxy + rate limit
├── core-service/              microservice Node.js + Express
│   ├── Dockerfile
│   ├── openapi.yaml           spesifikasi API (disajikan di /api/docs)
│   ├── src/
│   │   ├── server.js          entry point, routing, error handler
│   │   ├── domain.js          aturan tarif dinamis dan biaya
│   │   ├── db.js, seedData.js penyimpanan JSON + data awal 8 zona Bandung
│   │   ├── auth.js            JWT dan cek peran
│   │   ├── apiKeys.js         API key per kelompok + rate limit
│   │   ├── simulator.js       simulasi sensor okupansi
│   │   ├── landing.js         halaman depan di /
│   │   └── routes/            auth, zones, parking, enforcement, public
│   └── test/api.test.js
├── mobile/                    aplikasi Expo (React Native)
│   ├── src/app/               layar (Expo Router)
│   ├── src/components/        komponen UI
│   ├── src/services/          ApiService + adapter JamHijau dan Dine-N-Dash
│   └── __tests__/             tes Jest
└── docs/
    ├── INTEGRATION_GUIDE.md   panduan integrasi untuk kelompok lain
    ├── Dokumentasi-Aplikasi-ParkirIn-Sebatskuy.pdf
    └── bukti/                 screenshot uji fungsional dan integrasi di HP
```

## 8. Batasan

- Data disimpan di file JSON pada volume Docker. Cukup untuk demo, belum untuk beban tinggi.
- Pembayaran masih simulasi. Di produksi diganti payment gateway melalui ACL yang sama.
- Sensor dan ANPR disimulasikan: setiap 5 menit service menggeser okupansi tiap zona mengikuti pola jam (kendaraan masuk membuat sesi, kendaraan keluar menyelesaikan sesi dan membayar). Bisa dimatikan dengan `SIMULATE_SENSORS=false`. Status slot juga bisa dikirim lewat `PATCH /api/slots/:id/sensor`.
- Data awal: 8 zona di Bandung (Braga, Asia Afrika, Dago, Ganesha, Dipatiukur, Riau, Sultan Agung, Ciwalk) dengan 184 slot. Nama jalan dan koordinat asli, tarif dasar tepi jalan mengacu Perwal Bandung No. 66/2021. Tarif Ciwalk (Rp5.000, batas Rp4.000-7.000) masih mengikuti Kepwal 551/Kep.3132-Dishub/2022 yang sudah dicabut oleh Kepwal 551/Kep.155-Dishub/2023, jadi semua angka tarif adalah parameter simulasi, bukan tarif resmi. Okupansi, pelat nomor, dan riwayat transaksi juga simulasi.

## 9. Integrasi dengan kelompok lain (Tugas 3)

Layanan baru **ParkirIn+ : Parkir Sehat dan Tepat Waktu** menggabungkan ParkirIn dengan dua kelompok lain. Layanan integrasi berjalan di aplikasi mobile (bukan di STB). Detail teknis di [`README.txt`](README.txt) dan [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md).

### Kesepakatan tertulis

**ParkirIn memakai API kelompok lain**

| Kelompok | Endpoint | Format data | Batas pemanggilan | Kontak |
| --- | --- | --- | --- | --- |
| JamHijau (kelompok fah, K02) | `GET https://fah.stei.site/api/risk?lat&lon&profile` | JSON: `location`, `generatedAt`, `greenWindow`, `hours[]` (level HIJAU/KUNING/MERAH, ISPU, UV, suhu). Waktu ISO 8601 +07:00 | Tanpa key 30/menit per IP. App memakai cache 15 menit dan mengikuti `Retry-After` saat 429 | GitHub Issue [faizsauqii/fah](https://github.com/faizsauqii/fah/issues) |
| Dine-N-Dash | `GET https://tandaihadir.stei.site/api/food/restaurants/discover?lat&lon&radius_m` | JSON: `restaurants[]` (nama, amenity, cuisine, opening_hours, lat, lon), `attribution` OpenStreetMap | Tanpa auth. App memakai radius 800 m, cache 30 menit per zona, timeout 45 detik, prefetch 3 zona terdekat dari Beranda | GitHub Issue [danyaSoe/dine-n-dash](https://github.com/danyaSoe/dine-n-dash/issues) |
| Dine-N-Dash | `GET /api/mobility/locations`, `POST /api/meal-planning/recommendations` | Gedung kampus (OSM). Body jadwal `HH:MM` + koordinat gedung, respons `recommendations[]`, `unavailable_reasons[]`, `estimation_notes[]` | Tanpa auth. Daftar gedung di-cache 1 hari | GitHub Issue [danyaSoe/dine-n-dash](https://github.com/danyaSoe/dine-n-dash/issues) |

**Kelompok lain memakai ParkirIn**

| Kelompok | Endpoint ParkirIn | Format data | Batas pemanggilan | Kontak |
| --- | --- | --- | --- | --- |
| Dine-N-Dash | `GET https://sebatskuy.stei.site/api/public/availability?near=lat,lng&radiusKm=2` (lewat adapter `GET /api/mobility/external/parking-availability` mereka) | JSON `v1`: `zoneId`, `name`, `lat`, `lng`, `freeSlots`, `totalSlots`, `tariffPerHour` (IDR/jam), `distanceKm` | 30/menit per IP tanpa key, 120/menit dengan API key (`X-API-Key`) | Fathan (PIC backend), GitHub Issue repo ini |
| JamHijau (kelompok fah, K02) | `GET https://sebatskuy.stei.site/api/public/availability?near=lat,lng&radiusKm=2`, disepakati untuk fitur parkir terdekat pada layar Detail Rencana aplikasi mereka (pemakaian dari sisi JamHijau belum kami verifikasi) | Sama | Sama | Fathan (PIC backend), GitHub Issue repo ini |

API key per kelompok diterbitkan admin lewat `POST /api/admin/api-keys` dan dikirim lewat kanal pribadi. Pemanggilan per key tercatat di `GET /api/admin/api-keys`.

### Ketahanan

Setiap kartu partner di aplikasi dimuat terpisah dengan timeout, cache, dan pesan error + tombol Coba Lagi. Kalau satu API partner mati, fitur parkir dan kartu partner lain tetap jalan. Data partner yang gagal tidak diganti data tiruan.

### Bukti

Log pemanggilan live dan daftar tes otomatis ada di [`README.txt`](README.txt) bagian 6. Screenshot uji di HP ada di [`docs/bukti/`](docs/bukti/), dan semuanya ditunjukkan di video demo.

## 10. Dokumen pengumpulan

| Dokumen | Lokasi |
| --- | --- |
| URL microservice | `https://sebatskuy.stei.site/api` |
| README Tugas 2 | [`README.md`](README.md), [`README.pdf`](README.pdf) |
| README Tugas 3 | [`README.txt`](README.txt) |
| Panduan integrasi | [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md) |
| Dokumentasi aplikasi | [`docs/Dokumentasi-Aplikasi-ParkirIn-Sebatskuy.pdf`](docs/Dokumentasi-Aplikasi-ParkirIn-Sebatskuy.pdf) |
| APK Android | [GitHub Releases v1.1.0](https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY/releases/tag/v1.1.0) |
| Video demo | https://youtu.be/ynGTQwE78Xo |
