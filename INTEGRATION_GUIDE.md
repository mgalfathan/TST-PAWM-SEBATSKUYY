# ParkirIn: Ringkasan Sistem dan Panduan Integrasi

> **Untuk:** kelompok lain di II3160 yang mau memakai data atau API ParkirIn, atau menyambungkan sistemnya ke ParkirIn.
>
> **Kelompok:** Sebatskuy (Muhammad Ghiffary Alfathan 18224084, Muhammad Arkan Dhaifullah 18224116)
>
> **Base URL:** `https://sebatskuy.stei.site/api` (domain kelas K02) atau `https://sebatskuy.site/api` (domain cadangan, isi sama)
>
> **Dokumentasi interaktif (Swagger):** `/api/docs` · **OpenAPI:** `/api/openapi.yaml` · **Repositori:** <https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY>
>
> **Status:** service berjalan di STB kelompok dan diakses lewat Cloudflare Tunnel. Kalau `GET /api/health` tidak merespons, kemungkinan STB sedang mati atau restart. Hubungi kontak di bagian 12.

## Daftar Isi

1. [Apa yang dilakukan ParkirIn](#1-apa-yang-dilakukan-parkirin)
2. [Apa yang sudah ada](#2-apa-yang-sudah-ada)
3. [Arsitektur](#3-arsitektur)
4. [Cara tarif dan reservasi dihitung](#4-cara-tarif-dan-reservasi-dihitung)
5. [Konvensi API](#5-konvensi-api)
6. [API Publik (tanpa login)](#6-api-publik-tanpa-login)
7. [Akun dan autentikasi](#7-akun-dan-autentikasi)
8. [API Zona, Reservasi, dan Sesi](#8-api-zona-reservasi-dan-sesi)
9. [API Sensor dan Penegakan](#9-api-sensor-dan-penegakan)
10. [Memakai API ParkirIn di aplikasi kelompok lain](#10-memakai-api-parkirin-di-aplikasi-kelompok-lain)
11. [Menyambungkan API kelompok lain ke ParkirIn](#11-menyambungkan-api-kelompok-lain-ke-parkirin)
12. [Tes integrasi dan checklist serah terima](#12-tes-integrasi-dan-checklist-serah-terima)
13. [Peta source code](#13-peta-source-code)

## 1. Apa yang dilakukan ParkirIn

**ParkirIn membantu pengendara menemukan, memesan, dan membayar parkir di Bandung.** Sistem memantau status tiap slot parkir (dari sensor atau kamera ANPR), menghitung tarif per jam secara dinamis berdasarkan tingkat okupansi, lalu mengelola reservasi dan sesi parkir sampai pembayaran.

Contoh alur pengguna:

1. Pengendara membuka app dan melihat zona **Jl. Braga** masih punya 7 dari 10 slot kosong dengan tarif Rp4.000/jam.
2. Pengendara memesan slot. Slot ditahan **15 menit** dan tarifnya dikunci.
3. Saat tiba, kamera ANPR (atau tombol check-in di app) memulai sesi parkir.
4. Saat keluar, sesi diakhiri. Biaya = durasi dibulatkan ke atas per jam × tarif terkunci.
5. Pengendara membayar lewat QRIS atau e-wallet (simulasi).

Petugas Dishub bisa melihat slot yang terisi tanpa sesi aktif sebagai kandidat pelanggaran.

## 2. Apa yang sudah ada

| Kemampuan | Perilaku saat ini | Dampak untuk integrasi |
| --- | --- | --- |
| Ketersediaan parkir publik | Daftar zona, slot kosong, tarif, koordinat, filter jarak | **Titik integrasi utama.** Tanpa login, cocok untuk app transportasi, peta, pariwisata |
| API key kelompok lain | Header `X-API-Key`, satu key per kelompok, bisa dicabut, pemakaian tercatat | Opsional di API publik. Dengan key, batas pemanggilan lebih longgar |
| Dokumentasi | Swagger UI di `/api/docs`, spesifikasi di `/api/openapi.yaml` | Bisa langsung dicoba dari browser |
| Zona dan slot | 8 zona di Bandung, 184 slot | Lokasi dan tarif dasar mengacu data asli, okupansi disimulasikan |
| Tarif dinamis | Dihitung dari okupansi dan jam sibuk WIB | Tarif bisa berubah antar request |
| Reservasi dan sesi | Pesan slot, check-in, check-out, hitung biaya | Butuh akun pengguna ParkirIn (JWT) |
| Pembayaran | **Simulasi.** Selalu sukses, `gatewayRef` diawali `MOCK-` | Tidak ada uang sungguhan |
| Sensor / ANPR | Disimulasikan tiap 5 menit di service, juga bisa lewat endpoint `PATCH` dengan API key | Kelompok IoT bisa mengirim status slot |
| Penegakan | Daftar kandidat pelanggaran, catat tindakan | Khusus peran petugas/admin |
| Akun | Registrasi, login, profil, kendaraan | JWT berlaku 12 jam, tidak ada refresh token dan logout |
| Aplikasi mobile | React Native (Expo) dengan stack + tab | Memanggil API kelompok lain di Beranda dan Detail Zona |
| Event domain | Nama event ikut di response (`ReservasiDibuat`, dll.) | **Belum ada** webhook, message broker, atau push |

ParkirIn **tidak** melakukan: navigasi rute, pembayaran sungguhan, integrasi sensor fisik, atau data parkir real-time dari pihak ketiga.

## 3. Arsitektur

```mermaid
flowchart TD
    APP["App mobile ParkirIn / app kelompok lain"] --> CF["Cloudflare (sebatskuy.stei.site / sebatskuy.site)"]
    CF --> TUN["cloudflared (container tunnel)"]
    TUN --> GW["Nginx gateway :80"]
    GW --> CORE["core-service :3000 (Node.js + Express)"]
    CORE --> VOL[("Volume /data/db.json")]
    SENSOR["Sensor / ANPR (simulasi)"] --> CF
```

| Komponen | Tanggung jawab | Bukan tanggung jawabnya |
| --- | --- | --- |
| Cloudflare Tunnel | Akses publik HTTPS tanpa membuka port | Autentikasi aplikasi |
| Nginx gateway | Meneruskan `/api/*`, rate limit 10 req/detik per IP (burst 20) | Aturan bisnis |
| core-service | Semua bounded context: okupansi, tarif, reservasi, sesi, pembayaran, penegakan, akun, API publik | Penyimpanan skala besar |
| Volume data | Menyimpan semua data dalam satu file JSON | Database relasional |

Satu service menangani semua bounded context dari rancangan DDD Tugas 1. Pembagian modulnya:

| Bounded context | Jenis | Prefix endpoint |
| --- | --- | --- |
| Okupansi Slot | Core | `/api/zones`, `/api/slots` |
| Tarif Dinamis | Core | `/api/zones/:zoneId/tariff` |
| Reservasi & Sesi Parkir | Core | `/api/reservations`, `/api/sessions` |
| Penegakan Parkir | Supporting | `/api/enforcement` |
| Identitas & Akun | Generic | `/api/auth` |
| Pembayaran (simulasi) | Generic | `/api/sessions/:id/pay` |
| Open Host Service | Integrasi | `/api/public` |

## 4. Cara tarif dan reservasi dihitung

### Tarif dinamis

```text
occupancyRate = (totalSlots - freeSlots) / totalSlots
multiplier    = 0.8 jika occupancyRate < 0.5
                1.0 jika 0.5 <= occupancyRate <= 0.8
                1.5 jika occupancyRate > 0.8
multiplier   += 0.2 pada jam sibuk WIB (07.00–09.00 dan 16.00–19.00)
tariffPerHour = bulatkan(baseTariff × multiplier, kelipatan Rp500)
                lalu dibatasi ke [minTariff, maxTariff] zona
```

Slot yang dihitung "tidak kosong" adalah slot berstatus `reserved` atau `occupied`.

### Reservasi dan sesi

- Reservasi menahan **satu slot kosong pertama** di zona selama **15 menit**. Lewat dari itu, status jadi `expired` dan slot dilepas.
- Satu plat nomor hanya boleh punya **satu reservasi aktif** dan **satu sesi aktif**.
- Check-in memakai slot reservasi kalau plat itu punya reservasi aktif di zona yang sama. Kalau tidak, slot kosong pertama dipakai.
- Tarif **dikunci** saat reservasi (atau saat check-in kalau tanpa reservasi).
- Biaya = `ceil(durasiMenit / 60) × tariffPerHour`. Durasi minimal 1 menit, jadi parkir 1 menit tetap dihitung 1 jam.

### Batasan penting

- Semua waktu di response memakai **ISO 8601 UTC** (`2026-11-28T14:43:58.415Z`). Jam sibuk dihitung dalam WIB (UTC+7).
- Nilai uang berupa **integer rupiah** (IDR), tanpa desimal.
- Plat nomor dinormalisasi jadi huruf besar dengan satu spasi: `d  1234 abc` menjadi `D 1234 ABC`.

## 5. Konvensi API

### Base URL

```text
BASE_URL = https://sebatskuy.stei.site      (domain kelas)
BASE_URL = https://sebatskuy.site           (domain cadangan, isi sama)
```

Semua endpoint diawali `/api`. Kelompok yang sudah memakai `sebatskuy.site` tidak perlu mengubah apa-apa. Jangan memakai IP lokal STB sebagai endpoint integrasi.

### Format

- Request body JSON dengan `Content-Type: application/json`, maksimal 50 KB.
- Nama field memakai **camelCase** (`zoneId`, `plateNumber`, `tariffPerHour`).
- ID berupa string dengan prefix: zona `Z-…`, slot `Z-…-NN`, user `U-…`, reservasi `R-…`, sesi `S-…`, pembayaran `P-…`, pelanggaran `V-…`.
- List dibungkus objek: `{ "data": [...], "count": n }`. Tidak ada paginasi.
- **CORS terbuka untuk semua origin**, jadi app web kelompok lain bisa memanggil langsung dari browser.
- Hanya API publik yang punya versi (`"version": "v1"`). Endpoint lain belum diberi versi.

### Format error

Semua error dari service memakai bentuk yang sama:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Input tidak valid.", "details": { "plateNumber": "format plat contoh: D 1234 ABC" } } }
```

Pakai `error.code` untuk logika program. `message` berbahasa Indonesia dan bisa berubah.

| HTTP | `code` | Arti |
| --- | --- | --- |
| 400 | `BAD_JSON`, `BAD_QUERY` | Body bukan JSON valid, atau query salah format |
| 401 | `UNAUTHORIZED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS` | Tidak ada token, token salah/kedaluwarsa, atau login gagal |
| 403 | `FORBIDDEN` | Peran tidak diizinkan, atau data milik pengguna lain |
| 404 | `NOT_FOUND`, `ZONE_NOT_FOUND`, `SLOT_NOT_FOUND` | Route atau data tidak ada |
| 409 | `EMAIL_TAKEN`, `ALREADY_RESERVED`, `SESSION_EXISTS`, `ZONE_FULL`, `NOT_ACTIVE`, `NOT_PAYABLE` | Konflik state |
| 422 | `VALIDATION_ERROR` | Field tidak valid, detail per field ada di `details` |
| 500 | `INTERNAL_ERROR` | Kesalahan di server |

Respons dari **gateway** (bukan service) tidak memakai format di atas:

- Lebih dari 10 request per detik dari satu IP: Nginx membalas **HTTP 429 berupa HTML**, bukan JSON.
- STB atau tunnel mati: Cloudflare membalas halaman error (misalnya 502 atau 1033).

Klien sebaiknya menangani respons non-JSON dan memasang timeout sendiri.

### Health check

```text
GET /api/health      → {"status":"ok","uptimeSec":...,"zones":4,"time":"..."}
GET /api             → info service, akun demo, ringkasan endpoint
```

`/api/health` hanya menandakan service bisa merespons.

```text
GET /api/docs          → Swagger UI
GET /api/openapi.yaml  → spesifikasi OpenAPI 3.0
```

## 6. API Publik (tanpa login)

Ini **Open Host Service** ParkirIn. Formatnya (Published Language `v1`) dijaga stabil. Perubahan yang merusak kompatibilitas akan diberi versi baru, bukan mengubah `v1`.

### Autentikasi dan batas pemanggilan

| Pemanggil | Header | Batas |
| --- | --- | --- |
| Tanpa key (per IP) | — | 30 request/menit |
| Dengan API key (per key) | `X-API-Key: pk_...` | 120 request/menit |

| Kondisi | HTTP | `code` |
| --- | --- | --- |
| Key salah atau sudah dicabut | 401 | `INVALID_API_KEY` |
| Melewati batas | 429 | `RATE_LIMITED`, dengan header `Retry-After` (detik) |

Setiap respons membawa header `X-RateLimit-Limit` dan `X-RateLimit-Remaining`. Cara mendapat key ada di bagian 7.

### `GET /api/public/availability`

| Query | Wajib | Arti |
| --- | --- | --- |
| `near` | Tidak | Titik acuan `lat,lng`, contoh `-6.8932,107.6106` |
| `radiusKm` | Tidak | Radius dalam km, default `2`. Hanya berlaku kalau `near` diisi |

Tanpa `near`: semua zona dikembalikan. Dengan `near`: hanya zona di dalam radius, diurutkan dari yang terdekat, dan setiap item mendapat field `distanceKm`.

Contoh:

```http
GET https://sebatskuy.stei.site/api/public/availability?near=-6.8932,107.6106&radiusKm=1
```

HTTP 200:

```json
{
  "version": "v1",
  "source": "ParkirIn",
  "data": [
    {
      "zoneId": "Z-ITB",
      "name": "Jl. Ganesha (ITB)",
      "lat": -6.8932,
      "lng": 107.6106,
      "totalSlots": 8,
      "freeSlots": 5,
      "occupancyRate": 0.38,
      "tariffPerHour": 2500,
      "currency": "IDR",
      "updatedAt": "2026-11-28T14:43:58.231Z",
      "distanceKm": 0
    },
    {
      "zoneId": "Z-CIWALK",
      "name": "Gedung Parkir Cihampelas Walk",
      "lat": -6.8935,
      "lng": 107.6047,
      "totalSlots": 15,
      "freeSlots": 10,
      "occupancyRate": 0.33,
      "tariffPerHour": 4000,
      "currency": "IDR",
      "updatedAt": "2026-11-28T14:43:58.231Z",
      "distanceKm": 0.65
    }
  ],
  "count": 2
}
```

Contoh di atas dipotong. Respons asli berisi semua zona dalam radius. Angka slot dan tarif bergantung pada kondisi saat request.

| Kondisi | Hasil |
| --- | --- |
| Tidak ada zona di radius | 200, `data: []`, `count: 0` |
| `near` salah format | 400 `BAD_QUERY` |

`updatedAt` adalah waktu respons dibuat, bukan waktu terakhir sensor berubah.

### `GET /api/public/availability/{zoneId}`

```http
GET https://sebatskuy.stei.site/api/public/availability/Z-BRAGA
```

```json
{
  "version": "v1",
  "source": "ParkirIn",
  "data": {
    "zoneId": "Z-BRAGA",
    "name": "Jl. Braga",
    "lat": -6.9175,
    "lng": 107.6097,
    "totalSlots": 10,
    "freeSlots": 7,
    "occupancyRate": 0.3,
    "tariffPerHour": 4000,
    "currency": "IDR",
    "updatedAt": "2026-11-28T14:43:58.243Z"
  }
}
```

Zona tidak dikenal: 404 `ZONE_NOT_FOUND`.

### Data zona contoh

| zoneId | Nama | Kecamatan | Koordinat | Jenis | Slot | Tarif dasar | Batas tarif |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `Z-BRAGA` | Jl. Braga | Sumur Bandung | -6.9175, 107.6093 | Tepi jalan | 24 | Rp5.000 | Rp4.000–10.000 |
| `Z-ASIAAFRIKA` | Jl. Asia Afrika (Gedung Merdeka) | Sumur Bandung | -6.9211, 107.6094 | Tepi jalan | 18 | Rp5.000 | Rp4.000–10.000 |
| `Z-DAGO` | Jl. Ir. H. Juanda (Dago) | Coblong | -6.8853, 107.6134 | Tepi jalan | 28 | Rp5.000 | Rp4.000–10.000 |
| `Z-ITB` | Jl. Ganesha (ITB) | Coblong | -6.8933, 107.6105 | Tepi jalan | 16 | Rp4.000 | Rp3.000–8.000 |
| `Z-DIPATIUKUR` | Jl. Dipatiukur (Unpad) | Coblong | -6.8908, 107.6172 | Tepi jalan | 20 | Rp4.000 | Rp3.000–8.000 |
| `Z-RIAU` | Jl. L.L.R.E. Martadinata (Riau) | Bandung Wetan | -6.9036, 107.6176 | Tepi jalan | 24 | Rp5.000 | Rp4.000–10.000 |
| `Z-SULTANAGUNG` | Jl. Sultan Agung | Bandung Wetan | -6.9062, 107.6147 | Tepi jalan | 14 | Rp5.000 | Rp4.000–10.000 |
| `Z-CIWALK` | Gedung Parkir Cihampelas Walk | Coblong | -6.8936, 107.6053 | Gedung parkir | 40 | Rp5.000 | Rp4.000–7.000 |

Nama jalan dan koordinat sesuai lokasi asli. Tarif dasar mengacu Perwal Bandung No. 66/2021 (tepi jalan: pusat kota Rp5.000, penyangga Rp4.000) dan Kepwal 551/Kep.3132-Dishub/2022 (gedung parkir Rp4.000–7.000). Jumlah slot, okupansi, dan plat nomor adalah simulasi. Okupansi bergerak tiap 5 menit mengikuti pola jam (kampus ramai pagi-siang, Braga dan Sultan Agung ramai malam, Ciwalk ramai akhir pekan).

## 7. Akun dan autentikasi

### Endpoint

| Method | Path | Auth | Sukses |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | — | 201, token + user |
| POST | `/api/auth/login` | — | 200, token + user |
| GET | `/api/auth/me` | Bearer | 200, user |
| POST | `/api/auth/me/vehicles` | Bearer | 201, user dengan kendaraan baru |

Register:

```json
{ "name": "Budi Santoso", "email": "budi@contoh.com", "password": "minimal8karakter", "plateNumber": "D 1234 ABC" }
```

| Field | Aturan |
| --- | --- |
| `name` | Wajib, 3–60 karakter |
| `email` | Wajib, format email, disimpan huruf kecil, harus unik (409 `EMAIL_TAKEN`) |
| `password` | Wajib, 8–64 karakter |
| `plateNumber` | Opsional, format `D 1234 ABC` |

Login:

```json
{ "email": "driver@parkirin.id", "password": "parkirin123" }
```

HTTP 200:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": "U-1", "name": "Pengendara Demo", "email": "driver@parkirin.id", "role": "driver", "vehicles": ["D 1234 ABC"] }
}
```

Pakai token di setiap request yang butuh login:

```http
Authorization: Bearer <token>
```

### Akun demo

| Email | Password | Peran |
| --- | --- | --- |
| `driver@parkirin.id` | `parkirin123` | `driver` |
| `petugas@parkirin.id` | `parkirin123` | `officer` |

Akun admin tidak dibagikan. Admin dipakai kelompok Sebatskuy untuk mengatur tarif dan menerbitkan API key.

Akun demo dipakai bersama. Data reservasi dan sesinya bisa diubah kelompok lain saat tes. Untuk tes yang butuh state bersih, daftarkan akun sendiri.

### API key untuk kelompok lain

1. Hubungi kontak di bagian 12 (chat atau GitHub Issue di repositori kami) dengan nama kelompok dan kontak.
2. Kami menerbitkan satu key per kelompok dengan format `pk_` + 32 karakter heksadesimal, dikirim lewat chat pribadi.
3. Kirim key di header `X-API-Key` setiap memanggil `/api/public/*`.
4. Simpan key di backend atau `.env`, jangan di-commit. Key bisa dicabut kalau bocor, lalu diterbitkan ulang.

Kami mencatat jumlah pemanggilan per kelompok sebagai bukti integrasi. Yang disimpan hanya hash key, bukan key aslinya.

### Perilaku token dan peran

- Token berupa **JWT** (HS256) berlaku **12 jam**. Tidak ada refresh token dan tidak ada endpoint logout. Untuk "logout", klien cukup menghapus token.
- Jangan mengandalkan isi JWT untuk logika. Pakai `GET /api/auth/me` untuk mengambil data user.
- Registrasi publik selalu mendapat peran `driver`.
- Data milik user lain ditolak dengan 403. Admin boleh melihat semua.
- Token kelompok lain, token Cloudflare Tunnel, atau SSO **tidak** diterima. Tidak ada akun bersama antar kelompok.

| Peran | Akses |
| --- | --- |
| `driver` | Zona, tarif, reservasi/sesi/pembayaran milik sendiri |
| `officer` | Akses driver + penegakan + update sensor |
| `admin` | Semua akses + mengubah tarif zona |
| sensor (API key) | Hanya `PATCH /api/slots/{slotId}/sensor` |

## 8. API Zona, Reservasi, dan Sesi

Semua endpoint di bagian ini butuh `Authorization: Bearer <token>`.

### Zona dan tarif

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/api/zones` | Daftar zona. Query `available=true` untuk zona yang masih punya slot kosong |
| GET | `/api/zones/{zoneId}` | Detail zona, rincian tarif, dan status tiap slot |
| GET | `/api/zones/{zoneId}/tariff` | Rincian tarif dinamis |
| PUT | `/api/zones/{zoneId}/tariff` | **Admin.** Ubah `baseTariff`, `minTariff`, `maxTariff` |

Contoh `GET /api/zones/Z-BRAGA/tariff`:

```json
{ "zoneId": "Z-BRAGA", "baseTariff": 5000, "multiplier": 0.8, "peakHour": false, "occupancyRate": 0.3, "perHour": 4000, "bounds": { "min": 3000, "max": 10000 }, "currency": "IDR" }
```

Status slot di detail zona: `free`, `reserved`, atau `occupied`.

### Reservasi

| Method | Path | Keterangan |
| --- | --- | --- |
| POST | `/api/reservations` | Body `{ "zoneId", "plateNumber" }` |
| GET | `/api/reservations/me` | Riwayat reservasi, terbaru di atas |
| POST | `/api/reservations/{id}/cancel` | Batalkan reservasi aktif |

Contoh HTTP 201:

```json
{
  "event": "ReservasiDibuat",
  "reservation": {
    "id": "R-0001", "userId": "U-1", "zoneId": "Z-BRAGA", "slotId": "Z-BRAGA-01", "slotCode": "BRAGA-01",
    "plateNumber": "D 1234 ABC", "tariffPerHour": 4000, "status": "active",
    "createdAt": "2026-11-28T14:43:58.415Z", "expiresAt": "2026-11-28T14:58:58.415Z"
  }
}
```

Status reservasi: `active`, `used`, `cancelled`, `expired`.

### Sesi parkir dan pembayaran

| Method | Path | Keterangan |
| --- | --- | --- |
| POST | `/api/sessions` | Check-in. Body `{ "zoneId", "plateNumber" }`. Event `SesiDimulai` |
| GET | `/api/sessions/me` | Riwayat sesi |
| GET | `/api/sessions/{id}` | Detail sesi |
| POST | `/api/sessions/{id}/end` | Check-out, isi `durationMinutes` dan `amount`. Event `SesiSelesai` |
| POST | `/api/sessions/{id}/pay` | Body `{ "method": "qris" }` atau `"ewallet"` |

Status sesi: `active` → `ended` → `paid`. Membayar sesi yang belum diakhiri menghasilkan 409 `NOT_PAYABLE`.

Contoh respons pembayaran (HTTP 201):

```json
{
  "payment": { "id": "P-0001", "sessionId": "S-0001", "userId": "U-1", "amount": 4000, "method": "qris", "gatewayRef": "MOCK-…", "status": "success", "paidAt": "…" },
  "session": { "id": "S-0001", "status": "paid", "amount": 4000, "durationMinutes": 1, "…": "…" }
}
```

## 9. API Sensor dan Penegakan

### Sensor / ANPR

```http
PATCH /api/slots/{slotId}/sensor
X-Sensor-Key: <SENSOR_API_KEY>
Content-Type: application/json

{ "occupied": true, "plateNumber": "B 99 ZZ" }
```

HTTP 200:

```json
{ "event": "OkupansiSlotBerubah", "slot": { "id": "Z-ITB-01", "zoneId": "Z-ITB", "code": "ITB-01", "status": "occupied", "plateNumber": "B 99 ZZ", "updatedAt": "2026-11-28T14:43:58.465Z" } }
```

- `occupied: false` mengosongkan slot dan menghapus plat.
- Sebagai pengganti API key, bisa juga memakai Bearer token peran `officer` atau `admin`.
- `SENSOR_API_KEY` adalah rahasia. Minta lewat chat pribadi ke kontak kelompok, jangan ditaruh di repositori atau di kode app yang dipublikasikan.

### Penegakan (peran `officer` / `admin`)

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/api/enforcement/violations` | Slot `occupied` tanpa sesi aktif. Query opsional `zoneId` |
| POST | `/api/enforcement/violations` | Body `{ "slotId", "action": "teguran" \| "tilang" \| "derek", "note"? }`. Event `PelanggaranTercatat` |
| GET | `/api/enforcement/records` | Riwayat tindakan |

## 10. Memakai API ParkirIn di aplikasi kelompok lain

### Pilih integrasi yang paling kecil

| Kebutuhan kelompok lain | Endpoint ParkirIn | Perlu login? |
| --- | --- | --- |
| Menampilkan parkir terdekat (transportasi, peta, pariwisata, kampus) | `GET /api/public/availability?near=…` | Tidak |
| Menampilkan satu lokasi parkir | `GET /api/public/availability/{zoneId}` | Tidak |
| Pengguna memesan parkir dari app lain | `POST /api/reservations` | Ya, akun ParkirIn milik pengguna |
| Sistem IoT / kamera mengirim status slot | `PATCH /api/slots/{slotId}/sensor` | API key sensor |
| Dashboard kota (okupansi, pelanggaran) | API publik, atau `/api/enforcement/*` dengan akun petugas | Tergantung data |

Untuk tugas `ApiService.js` (memanggil minimal 2 API kelompok lain), cukup pakai **`GET /api/public/availability`**. Tanpa login. API key opsional, tapi disarankan supaya batasnya 120 request/menit.

### Contoh JavaScript (React Native / Expo)

```js
const PARKIRIN_URL = 'https://sebatskuy.stei.site/api';
const PARKIRIN_KEY = process.env.EXPO_PUBLIC_PARKIRIN_KEY || ''; // opsional

export async function getNearbyParking(lat, lng, radiusKm = 2) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(
      `${PARKIRIN_URL}/public/availability?near=${lat},${lng}&radiusKm=${radiusKm}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json', ...(PARKIRIN_KEY ? { 'X-API-Key': PARKIRIN_KEY } : {}) },
      },
    );
    const body = await res.json().catch(() => null); // gateway bisa membalas HTML
    if (!res.ok || !body) throw new Error(body?.error?.message || `ParkirIn HTTP ${res.status}`);
    return body.data; // [{ zoneId, name, freeSlots, tariffPerHour, distanceKm, ... }]
  } finally {
    clearTimeout(timer);
  }
}

// Contoh pemakaian di layar:
// const zones = await getNearbyParking(-6.8932, 107.6106);
// zones.map(z => `${z.name}: ${z.freeSlots} slot kosong, Rp${z.tariffPerHour}/jam`)
```

### Contoh command line

```bash
BASE_URL='https://sebatskuy.stei.site/api'

curl "$BASE_URL/public/availability?near=-6.8932,107.6106&radiusKm=2"
curl -H "X-API-Key: pk_xxxxxxxx" "$BASE_URL/public/availability/Z-ITB"

TOKEN=$(curl -s -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"driver@parkirin.id","password":"parkirin123"}' | jq -r .token)

curl "$BASE_URL/zones?available=true" -H "Authorization: Bearer $TOKEN"
```

### Hal yang perlu diperhatikan

- Batas tanpa key 30 request/menit per IP, dengan key 120 request/menit. Kalau dapat 429, tunggu sesuai header `Retry-After`.
- Simpan data ParkirIn di app kalian sebagai **cache sementara** (misalnya 30–60 detik). Data slot dan tarif cepat berubah.
- Tampilkan sumber data, misalnya "Data parkir: ParkirIn".
- Kalau ParkirIn tidak bisa diakses, app kalian sebaiknya tetap berjalan dan menampilkan pesan "data parkir tidak tersedia".

## 11. Menyambungkan API kelompok lain ke ParkirIn

### Yang sudah ada sekarang (Tugas 3)

Integrasi dijalankan di aplikasi mobile ParkirIn (`mobile/src/services/`). JamHijau dipanggil lewat server ParkirIn supaya API key-nya tidak ikut ke aplikasi. Tiap kartu dimuat terpisah dengan timeout dan pesan error yang jelas, jadi app tetap jalan kalau API kelompok lain mati.

| Kelompok | Endpoint yang dipakai | Dipakai di fitur | Cache | Kalau API mati |
| --- | --- | --- | --- | --- |
| fah (JamHijau) | App → `GET /api/partners/air?lat=&lon=&profile=` (server ParkirIn) → `GET https://fah.stei.site/api/risk` | Detail Zona → Sekitar Zona (level sekarang, ISPU, UV, suhu, jam hijau, 6 jam ke depan, waktu prakiraan, profil kesehatan) dan ringkasan udara di Beranda (zona parkir aktif, selain itu sekitar Kampus ITB) | 15 menit per koordinat dan profil, di server dan di app | Data terakhir dengan tanda, atau pesan + tombol Coba Lagi. 429 dari JamHijau: server berhenti memanggil sampai Retry-After habis |
| Dine-N-Dash | `GET https://tandaihadir.stei.site/api/food/restaurants/discover?lat=&lon=&radius_m=800` | Detail Zona → Sekitar Zona: tempat makan terdekat (jarak, jenis, jam buka perkiraan, atribusi OpenStreetMap) | 30 menit per zona | Pesan + tombol Coba Lagi. Tidak diganti data tiruan |
| Dine-N-Dash | `GET /api/mobility/locations`, `POST /api/meal-planning/recommendations` (dengan koordinat gedung) | Layar Parkir & Makan dari zona Jl. Ganesha: tempat makan yang masih keburu sebelum kelas | 1 hari untuk daftar gedung | Pesan error di form |

Konfigurasi:

```dotenv
# .env di STB (server ParkirIn)
JAMHIJAU_URL=https://fah.stei.site/api
JAMHIJAU_API_KEY=                     # opsional, minta ke kelompok fah

# mobile/.env
EXPO_PUBLIC_DINENDASH_URL=https://tandaihadir.stei.site/api
EXPO_PUBLIC_DINENDASH_MOCK=false      # true hanya untuk pengembangan
```

Kalau kelompok kalian ingin masuk ke ParkirIn, kirimkan endpoint GET publik berformat JSON beserta contoh respons, satuan, dan format waktunya. Kami akan menambahkan adapter seperti di atas.

### Integrasi lanjutan (usulan, belum dibuat)

| Layanan kelompok lain | Integrasi ke ParkirIn | Yang perlu dibuat |
| --- | --- | --- |
| Transportasi publik | Rekomendasi park and ride: parkir dekat halte | Pemetaan halte ke zona ParkirIn |
| Pendapatan daerah / retribusi | Laporan pendapatan parkir dari pembayaran | ACL di ParkirIn untuk format laporan mereka |
| Lingkungan / kualitas udara | Info kondisi kawasan sebelum parkir | Cukup dipanggil dari app (sudah tampil di Beranda dan Detail Zona) |
| Sensor IoT sungguhan | Status slot real | Pemetaan ID sensor ke `slotId`, dan API key per perangkat |
| Payment gateway | Ganti pembayaran simulasi | Adapter di endpoint `/pay`, tanpa mengubah model sesi |

Pola yang disarankan: **adapter (Anti-Corruption Layer)**. Logika tarif, reservasi, dan sesi tetap di ParkirIn. Data dari kelompok lain diterjemahkan dulu ke bentuk yang dipakai ParkirIn, misalnya `wait_seconds` jadi menit atau ID halte jadi `zoneId`.

## 12. Tes integrasi dan checklist serah terima

### Tes minimum

| Tes | Hasil yang diharapkan |
| --- | --- |
| `GET /api/health` | 200, `"status":"ok"` |
| `GET /api/public/availability` | 200, `version: "v1"`, 8 zona |
| `GET /api/public/availability?near=-6.8932,107.6106&radiusKm=1` | Zona terurut dari terdekat, ada `distanceKm` |
| `GET /api/public/availability?near=abc` | 400 `BAD_QUERY` |
| `GET /api/public/availability/Z-TIDAKADA` | 404 `ZONE_NOT_FOUND` |
| Login akun demo | 200 dengan `token` |
| `GET /api/zones` tanpa token | 401 `UNAUTHORIZED` |
| Reservasi dengan plat `xx` | 422 `VALIDATION_ERROR`, `details.plateNumber` |
| Reservasi kedua untuk plat yang sama | 409 `ALREADY_RESERVED` |
| Reservasi → check-in → end → pay | 201 → 201 → 200 → 201, status akhir `paid` |
| Bayar sebelum sesi diakhiri | 409 `NOT_PAYABLE` |
| Sensor tanpa API key | 401 |
| Akun driver membuka `/api/enforcement/violations` | 403 `FORBIDDEN` |
| `/api/public/availability` dengan `X-API-Key: pk_salah` | 401 `INVALID_API_KEY` |
| `/api/public/availability` dengan key valid | 200 |
| Lebih dari 30 request/menit tanpa key | 429 `RATE_LIMITED` + `Retry-After` |
| `GET /api/docs` | Swagger UI tampil |

### Yang kami butuhkan dari kelompok lain

- Nama kelompok dan layanan, serta kontak yang bisa dihubungi.
- Base URL publik yang sudah bisa diakses.
- Endpoint (method + path), contoh request dan response, termasuk error.
- Cara autentikasi (tanpa login, API key, atau token), dan kirim kredensial lewat chat pribadi.
- Satuan, format waktu (UTC atau WIB), dan arti nilai `null`.
- Perkiraan jam online server kalian.

### Kontak ParkirIn

| Nama | Peran |
| --- | --- |
| Muhammad Ghiffary Alfathan (18224084) | Server, STB, dan domain |
| Muhammad Arkan Dhaifullah (18224116) | Aplikasi mobile dan integrasi |

## 13. Peta source code

Path relatif terhadap root repositori.

| Path | Buka atau ubah file ini saat… |
| --- | --- |
| `core-service/src/routes/public.js` | Mengubah API publik (Open Host Service) |
| `core-service/src/apiKeys.js` | Mengubah API key, batas pemanggilan, dan pencatatan pemakaian |
| `core-service/openapi.yaml` | Mengubah dokumentasi Swagger |
| `core-service/src/routes/auth.js` | Mengubah registrasi, login, profil |
| `core-service/src/routes/zones.js` | Mengubah zona, tarif admin, endpoint sensor |
| `core-service/src/routes/parking.js` | Mengubah reservasi, sesi, pembayaran |
| `core-service/src/routes/enforcement.js` | Mengubah penegakan |
| `core-service/src/domain.js` | Mengubah rumus tarif, okupansi, kedaluwarsa reservasi |
| `core-service/src/db.js` | Melihat data contoh (zona, slot, akun demo) |
| `core-service/src/errors.js` | Mengubah validasi dan format plat nomor |
| `core-service/test/api.test.js` | Tes end-to-end (`npm test`) |
| `gateway/nginx.conf` | Mengubah routing gateway atau rate limit |
| `docker-compose.yml` | Mengubah container, batas memori/CPU, profile tunnel |
| `mobile/src/services/ApiService.js` | Pintu semua panggilan API dari app, termasuk ke kelompok lain |
| `mobile/src/services/jamhijau.js` | Adapter JamHijau (kelompok fah) |
| `mobile/src/services/dinendash.js`, `dinendashMock.js` | Adapter Dine-N-Dash (tempat makan, gedung, rencana makan) dan contoh data untuk tes |
| `core-service/src/routes/partners.js` | Perantara JamHijau (key di server, cache, Retry-After) |
| `mobile/src/config.js` | Mengubah URL API sendiri dan API partner |
| `mobile/src/app/(tabs)/index.js`, `mobile/src/components/AirQualityCard.js`, `mobile/src/app/meal.js` | Tampilan data kelompok lain |

---

**Ringkasnya:** untuk integrasi paling cepat, panggil `GET https://sebatskuy.stei.site/api/public/availability` (tanpa login, API key opsional). Coba semua endpoint di `/api/docs`.
