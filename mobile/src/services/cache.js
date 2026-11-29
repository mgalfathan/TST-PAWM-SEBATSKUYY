// Cache sederhana di memori untuk API kelompok lain.
// - Data masih segar: langsung dipakai, tidak memanggil API.
// - API gagal tapi ada data lama: data lama dikembalikan dengan tanda stale = true.
// - API gagal dan belum ada data: error diteruskan ke layar.
const store = new Map();

export async function cached(key, ttlMs, loader, now = () => Date.now()) {
  const hit = store.get(key);
  if (hit && now() - hit.fetchedAt < ttlMs) {
    return { data: hit.data, fetchedAt: hit.fetchedAt, stale: false, fromCache: true };
  }
  try {
    const data = await loader();
    const fetchedAt = now();
    store.set(key, { data, fetchedAt });
    return { data, fetchedAt, stale: false, fromCache: false };
  } catch (err) {
    if (hit) return { data: hit.data, fetchedAt: hit.fetchedAt, stale: true, fromCache: true, error: err };
    throw err;
  }
}

export function clearCache() {
  store.clear();
}
