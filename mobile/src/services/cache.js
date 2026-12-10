// Cache sederhana di memori untuk API kelompok lain.
// - Data masih segar: langsung dipakai, tidak memanggil API.
// - API gagal tapi ada data lama: data lama dikembalikan dengan tanda stale = true.
// - API gagal dan belum ada data: error diteruskan ke layar.
// - Permintaan yang sama dan sedang berjalan dipakai bersama (misalnya prefetch dari Beranda
//   lalu kartu di detail zona), jadi API lambat tidak dipanggil dua kali.
const store = new Map();
const inflight = new Map();

export async function cached(key, ttlMs, loader, now = () => Date.now()) {
  const hit = store.get(key);
  if (hit && now() - hit.fetchedAt < ttlMs) {
    return { data: hit.data, fetchedAt: hit.fetchedAt, stale: false, fromCache: true };
  }
  let pending = inflight.get(key);
  if (!pending) {
    pending = (async () => {
      const data = await loader();
      const fetchedAt = now();
      store.set(key, { data, fetchedAt });
      return { data, fetchedAt };
    })();
    inflight.set(key, pending);
    pending.then(
      () => inflight.delete(key),
      () => inflight.delete(key),
    );
  }
  try {
    const { data, fetchedAt } = await pending;
    return { data, fetchedAt, stale: false, fromCache: false };
  } catch (err) {
    const last = store.get(key);
    if (last) return { data: last.data, fetchedAt: last.fetchedAt, stale: true, fromCache: true, error: err };
    throw err;
  }
}

// Data terakhir untuk key ini (segar atau tidak), tanpa memanggil API. null kalau belum ada.
export function peek(key, ttlMs = Infinity, now = () => Date.now()) {
  const hit = store.get(key);
  if (!hit) return null;
  return { data: hit.data, fetchedAt: hit.fetchedAt, stale: now() - hit.fetchedAt >= ttlMs };
}

export function isLoading(key) {
  return inflight.has(key);
}

export function clearCache() {
  store.clear();
  inflight.clear();
}
