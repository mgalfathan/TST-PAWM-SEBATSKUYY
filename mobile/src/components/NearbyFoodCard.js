// Tempat makan terdekat dari zona (Dine-N-Dash, data OpenStreetMap).
// Loading, kosong, dan gagal ditampilkan terpisah. Kalau gagal, tidak diganti data tiruan.
// Food discover mereka bisa sekitar 30 detik, jadi kartu ini tidak pernah memblokir layar:
// - hasil dari cache (termasuk prefetch di Beranda) langsung tampil, lalu diperbarui diam-diam;
// - saat menunggu, tampil kerangka daftar dan pesan yang berubah kalau pencarian makin lama;
// - kalau gagal, ada tombol coba lagi dan hasil terakhir tetap dipakai bila ada.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import ApiService from '../services/ApiService';
import { DINENDASH } from '../config';
import { Button, Card, IconTile, colors, font, s } from './ui';

const LIMIT = 5;
const meters = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
const hours = (h) => h.replace(/:/g, '.').replace(/-/g, '–');

function FoodRow({ item, last }) {
  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, gap: 2 }}>
      <View style={[s.row, { alignItems: 'flex-start' }]}>
        <Text style={[s.bodyStrong, { flex: 1 }]}>{item.name}</Text>
        <Text style={{ fontFamily: font.semibold, fontSize: 12, color: colors.primary }}>{meters(item.distanceM)}</Text>
      </View>
      <Text style={s.muted}>{[item.type, item.cuisine, item.street].filter(Boolean).join(', ')}</Text>
      {item.openingHours ? <Text style={[s.muted, { fontSize: 11 }]}>Jam buka {hours(item.openingHours)} (perkiraan)</Text> : null}
    </View>
  );
}

const SLOW_HINT_MS = 8000;

function SkeletonRows() {
  return (
    <View accessibilityLabel="Memuat tempat makan" style={{ gap: 14, paddingVertical: 6 }}>
      {[0.72, 0.55, 0.64].map((w, i) => (
        <View key={i} style={{ gap: 6 }}>
          <View style={{ height: 12, width: `${Math.round(w * 100)}%`, borderRadius: 6, backgroundColor: colors.soft }} />
          <View style={{ height: 10, width: `${Math.round(w * 70)}%`, borderRadius: 5, backgroundColor: colors.soft }} />
        </View>
      ))}
    </View>
  );
}

export default function NearbyFoodCard({ lat, lng }) {
  const [state, setState] = useState(() => {
    const hit = ApiService.peekNearbyFood?.(lat, lng);
    return hit ? { status: 'ok', data: hit, refreshing: hit.stale } : { status: 'loading' };
  });
  const [slow, setSlow] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const hit = ApiService.peekNearbyFood?.(lat, lng);
    if (hit && !hit.stale) {
      setState({ status: 'ok', data: hit });
      return;
    }
    // Ada hasil lama: tetap tampil sambil memperbarui. Belum ada: tampilkan kerangka.
    setState(hit ? { status: 'ok', data: hit, refreshing: true } : { status: 'loading' });
    setSlow(false);
    try {
      const data = await ApiService.getNearbyFood(lat, lng);
      if (id === requestId.current) setState({ status: 'ok', data });
    } catch (e) {
      if (id !== requestId.current) return;
      if (hit) setState({ status: 'ok', data: { ...hit, stale: true }, refreshFailed: true });
      else setState({ status: 'error', message: e.message, code: e.code });
    }
  }, [lat, lng]);

  useEffect(() => {
    load();
  }, [load]);

  // Pesan tambahan kalau pencarian sudah lebih dari beberapa detik.
  const waiting = state.status === 'loading' || state.refreshing;
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => setSlow(true), SLOW_HINT_MS);
    return () => clearTimeout(t);
  }, [waiting]);

  const d = state.data;
  const items = d ? (showAll ? d.items : d.items.slice(0, LIMIT)) : [];

  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}>
        <IconTile name="restaurant-outline" />
        <View style={{ flex: 1 }}>
          <Text style={s.bodyStrong}>Tempat Makan Terdekat</Text>
          <Text style={s.muted}>
            {state.status === 'ok' ? `${d.items.length} tempat dalam radius ${meters(d.radiusM || DINENDASH.foodRadiusM)}` : `Radius ${meters(DINENDASH.foodRadiusM)} dari zona`}
          </Text>
        </View>
        {waiting ? <ActivityIndicator color={colors.primary} /> : null}
      </View>

      {state.status === 'loading' && (
        <View>
          <Text style={s.muted}>
            {slow
              ? 'Masih mencari tempat makan di sekitar zona. Pencarian pertama memang bisa sampai 45 detik, kamu boleh lanjut pakai fitur parkir.'
              : 'Mencari tempat makan di sekitar zona…'}
          </Text>
          <SkeletonRows />
        </View>
      )}

      {state.status === 'error' && (
        <View style={{ gap: 8 }}>
          <Text style={s.muted}>
            {state.code === 'TIMEOUT' ? 'Pencarian tempat makan terlalu lama.' : 'Data tempat makan belum bisa dimuat.'} Fitur parkir tetap bisa dipakai.
          </Text>
          <Button title="Coba Lagi" variant="outline" small onPress={load} />
        </View>
      )}

      {state.status === 'ok' && d.items.length === 0 && <Text style={s.muted}>Belum ada tempat makan tercatat dalam radius ini.</Text>}

      {state.status === 'ok' && d.items.length > 0 && (
        <View>
          {items.map((item, i) => (
            <FoodRow key={item.id} item={item} last={i === items.length - 1} />
          ))}
          {d.items.length > LIMIT && (
            <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" style={{ paddingVertical: 10 }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 13, color: colors.primary }}>
                {showAll ? 'Tampilkan Lebih Sedikit' : `Lihat Semua (${d.items.length})`}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {state.status === 'ok' && (
        <Text style={[s.muted, { fontSize: 11 }]}>
          Data {d.attribution}
          {state.refreshing ? ', sedang diperbarui' : d.stale ? ', menampilkan hasil terakhir' : ''}
          {d.mock ? ', mode contoh' : ''}
        </Text>
      )}

      {state.status === 'ok' && state.refreshFailed && (
        <Pressable onPress={load} accessibilityRole="button" style={{ paddingTop: 6 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 13, color: colors.primary }}>Perbarui lagi</Text>
        </Pressable>
      )}
    </Card>
  );
}
