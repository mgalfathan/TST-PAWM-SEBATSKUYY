// Halaman depan sederhana untuk route "/" (HTML statis, tanpa JavaScript).
// Status dirender di server dari data yang sama dengan GET /api/health.
const db = require('./db');
const { zoneView } = require('./domain');

function readStatus() {
  try {
    const zones = db.load().zones.map(zoneView);
    return {
      ok: true,
      zones: zones.length,
      freeSlots: zones.reduce((n, z) => n + (Number(z.freeSlots) || 0), 0),
      uptimeSec: Math.round(process.uptime()),
    };
  } catch (err) {
    console.error(err);
    return { ok: false, zones: 0, freeSlots: 0, uptimeSec: Math.round(process.uptime()) };
  }
}

function formatUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d} hari ${h} jam`;
  if (h > 0) return `${h} jam ${m} menit`;
  return m > 0 ? `${m} menit` : 'Baru Saja';
}

function renderLanding() {
  const s = readStatus();
  const statusText = s.ok ? 'Layanan Aktif' : 'Layanan Bermasalah';
  const time = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="60">
<title>ParkirIn</title>
<meta name="description" content="ParkirIn: layanan parkir pintar untuk mencari slot kosong, reservasi, dan pembayaran sesi parkir.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  :root { --teal: #0E7C66; --teal-dark: #0A5E4E; --saffron: #F5B700; --ink: #14211D; --muted: #5B6B66; --line: #E4E9E7; --soft: #F3F8F6; }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; background: #fff; color: var(--ink); min-height: 100vh; display: flex; flex-direction: column; }
  main { flex: 1; width: 100%; max-width: 760px; margin: 0 auto; padding: 56px 24px 40px; }
  .brand { display: flex; align-items: center; gap: 12px; font-weight: 800; font-size: 22px; letter-spacing: -0.01em; }
  .mark { width: 40px; height: 40px; border-radius: 12px; background: var(--teal); color: #fff; display: grid; place-items: center; font-size: 22px; font-weight: 800; position: relative; }
  .mark::after { content: ''; position: absolute; right: -3px; bottom: -3px; width: 12px; height: 12px; border-radius: 50%; background: var(--saffron); border: 2px solid #fff; }
  h1 { margin-top: 48px; font-size: clamp(32px, 6vw, 44px); line-height: 1.1; font-weight: 800; letter-spacing: -0.02em; }
  h1 span { color: var(--teal); }
  .lead { margin-top: 16px; font-size: 17px; line-height: 1.6; color: var(--muted); max-width: 580px; }
  .status { margin-top: 36px; border: 1px solid var(--line); border-radius: 18px; padding: 22px 24px; background: var(--soft); }
  .status-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .pill { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: ${s.ok ? 'var(--teal)' : '#C8442F'}; box-shadow: 0 0 0 4px ${s.ok ? 'rgba(14,124,102,.15)' : 'rgba(200,68,47,.15)'}; }
  .time { font-size: 13px; color: var(--muted); }
  .stats { margin-top: 18px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .stat { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; }
  .stat b { display: block; font-size: 24px; font-weight: 800; }
  .stat small { font-size: 13px; color: var(--muted); }
  .actions { margin-top: 28px; display: flex; flex-wrap: wrap; gap: 12px; }
  .btn { display: inline-flex; align-items: center; padding: 13px 20px; border-radius: 12px; font-weight: 700; font-size: 15px; text-decoration: none; transition: transform .15s ease, background .15s ease; }
  .btn:hover { transform: translateY(-1px); }
  .btn-primary { background: var(--teal); color: #fff; }
  .btn-primary:hover { background: var(--teal-dark); }
  .btn-accent { background: var(--saffron); color: var(--ink); }
  .btn-ghost { border: 1px solid var(--line); color: var(--ink); }
  .base { margin-top: 28px; font-size: 14px; color: var(--muted); }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; background: var(--soft); border: 1px solid var(--line); padding: 2px 6px; border-radius: 6px; color: var(--ink); }
  footer { border-top: 1px solid var(--line); padding: 20px 24px; text-align: center; font-size: 13px; color: var(--muted); }
  footer a { color: var(--teal); font-weight: 600; text-decoration: none; }
  @media (max-width: 520px) { .stats { gap: 8px; } .stat { padding: 12px; } .stat b { font-size: 18px; } .stat small { font-size: 12px; } main { padding-top: 36px; } h1 { margin-top: 36px; } }
</style>
</head>
<body>
<main>
  <div class="brand"><div class="mark">P</div>ParkirIn</div>
  <h1>Parkir Lebih Mudah,<br><span>Tanpa Muter&#8209;Muter</span></h1>
  <p class="lead">ParkirIn membantu pengemudi melihat slot parkir yang masih kosong, memesan tempat sebelum tiba, lalu check-in, check-out, dan membayar sesi parkir dari aplikasi. Halaman ini adalah pintu masuk layanan backend ParkirIn.</p>

  <section class="status" aria-label="Status Layanan">
    <div class="status-head">
      <span class="pill"><span class="dot"></span>${statusText}</span>
      <span class="time">Diperbarui ${time} WIB</span>
    </div>
    <div class="stats">
      <div class="stat"><b>${s.zones}</b><small>Zona Parkir</small></div>
      <div class="stat"><b>${s.freeSlots}</b><small>Slot Kosong</small></div>
      <div class="stat"><b>${formatUptime(s.uptimeSec)}</b><small>Waktu Aktif</small></div>
    </div>
  </section>

  <div class="actions">
    <a class="btn btn-primary" href="/api/docs">Buka Dokumentasi API</a>
    <a class="btn btn-accent" href="/api/health">Cek Status JSON</a>
    <a class="btn btn-ghost" href="/api/openapi.yaml">Unduh OpenAPI</a>
  </div>

  <p class="base">Base URL API: <code>/api</code></p>
</main>
<footer>Kelompok Sebatskuy, II3160 Teknologi Sistem Terintegrasi. <a href="https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY">Repositori GitHub</a></footer>
</body>
</html>`;
}

module.exports = { renderLanding };
