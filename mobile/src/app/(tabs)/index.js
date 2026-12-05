// Beranda: sesi aktif, kondisi udara, cari dan saring zona parkir.
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import ApiService from '../../services/ApiService';
import { rupiah } from '../../services/validators';
import { CAMPUS_ZONES, REFERENCE, clockDuration, distanceKm, estimateCost, km, slotLabel, useNow } from '../../services/format';
import AirQualityCard from '../../components/AirQualityCard';
import { Bar, Chip, Empty, FormError, SectionTitle, colors, font, occupancyColor, s } from '../../components/ui';

const FILTERS = [
  { value: 'near', label: 'Terdekat' },
  { value: 'free', label: 'Ada Slot' },
  { value: 'cheap', label: 'Termurah' },
  { value: 'campus', label: 'Kampus' },
];

function ActiveBanner({ session, reservation, zoneName, onPress }) {
  const now = useNow(1000);
  if (session) {
    const est = estimateCost(session.startedAt, session.tariffPerHour, now);
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={{ backgroundColor: colors.ink, borderRadius: 18, padding: 16, gap: 10 }}>
        <View style={s.row}>
          <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.ink }}>Sedang Parkir</Text>
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: '#D6D1C4' }}>{session.plateNumber}</Text>
        </View>
        <View style={[s.row, { alignItems: 'flex-end' }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 15, color: '#fff' }}>{zoneName(session.zoneId)}, slot {slotLabel(session.slotCode)}</Text>
            <Text style={{ fontFamily: font.extrabold, fontSize: 30, color: colors.accent, fontVariant: ['tabular-nums'] }}>
              {clockDuration(now - new Date(session.startedAt).getTime())}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#D6D1C4' }}>Estimasi</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 17, color: '#fff' }}>{rupiah(est.amount)}</Text>
          </View>
        </View>
      </Pressable>
    );
  }
  if (reservation) {
    const left = new Date(reservation.expiresAt).getTime() - now;
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={{ backgroundColor: colors.ink, borderRadius: 18, padding: 16, gap: 6 }}>
        <View style={s.row}>
          <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.ink }}>Slot Ditahan</Text>
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: '#D6D1C4' }}>{reservation.plateNumber}</Text>
        </View>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: '#fff' }}>{zoneName(reservation.zoneId)}, slot {slotLabel(reservation.slotCode)}</Text>
        <Text style={{ fontFamily: font.extrabold, fontSize: 26, color: colors.accent, fontVariant: ['tabular-nums'] }}>
          Sisa {clockDuration(left).slice(3)}
        </Text>
      </Pressable>
    );
  }
  return null;
}

function ZoneCard({ zone, onPress }) {
  const color = occupancyColor(zone.occupancyRate);
  const up = zone.baseTariff && zone.tariffPerHour > zone.baseTariff;
  const down = zone.baseTariff && zone.tariffPerHour < zone.baseTariff;
  const trend = up ? 'Naik, Sedang Ramai' : down ? 'Lebih Murah, Sepi' : 'Normal';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.card, { gap: 10 }, pressed && { opacity: 0.85 }]}>
      <View style={[s.row, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{zone.name}</Text>
          <Text style={s.muted}>
            {[zone.district, km(zone.distance), zone.kind === 'off_street' ? 'gedung parkir' : 'tepi jalan'].filter(Boolean).join(', ')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{rupiah(zone.tariffPerHour)}/jam</Text>
          <Text style={{ fontFamily: font.semibold, fontSize: 11, color: up ? colors.warning : down ? colors.primary : colors.muted }}>{trend}</Text>
        </View>
      </View>
      <Bar value={zone.occupancyRate} color={color} />
      <View style={s.row}>
        <Text style={s.muted}>
          <Text style={{ fontFamily: font.bold, color }}>{zone.freeSlots} kosong</Text> dari {zone.totalSlots}
        </Text>
        <Text style={s.muted}>{Math.round(zone.occupancyRate * 100)}% terisi</Text>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [zones, setZones] = useState([]);
  const [session, setSession] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('near');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [z, sess, res] = await Promise.all([
        ApiService.getZones(),
        ApiService.mySessions().catch(() => ({ data: [] })),
        ApiService.myReservations().catch(() => ({ data: [] })),
      ]);
      setZones(z.data.map((x) => ({ ...x, distance: distanceKm(x.location.lat, x.location.lng) })));
      setSession(sess.data.find((x) => x.status === 'active') || null);
      setReservation(res.data.find((x) => x.status === 'active') || null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const zoneName = useCallback((id) => zones.find((z) => z.id === id)?.name || id, [zones]);
  // Ringkasan udara mengikuti zona tempat parkir (sesi atau reservasi aktif), selain itu sekitar Kampus ITB.
  const activeZoneId = session?.zoneId || reservation?.zoneId;
  const airZone = zones.find((z) => z.id === activeZoneId) || null;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = zones.filter((z) => !q || `${z.name} ${z.address || ''} ${z.district || ''}`.toLowerCase().includes(q));
    if (filter === 'free') list = list.filter((z) => z.freeSlots > 0);
    if (filter === 'campus') list = list.filter((z) => CAMPUS_ZONES.includes(z.id));
    const byCheap = (a, b) => a.tariffPerHour - b.tariffPerHour || a.distance - b.distance;
    return [...list].sort(filter === 'cheap' ? byCheap : (a, b) => a.distance - b.distance);
  }, [zones, query, filter]);

  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <FlatList
        contentContainerStyle={s.content}
        data={shown}
        keyExtractor={(z) => z.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.subtitle}>Halo, {user?.name || 'Pengendara'}</Text>
                <Text style={s.display}>Mau Parkir di Mana?</Text>
              </View>
              <Pressable
                onPress={() => router.push('/profile')}
                accessibilityRole="button"
                accessibilityLabel="Buka profil"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{(user?.name || 'P')[0].toUpperCase()}</Text>
              </Pressable>
            </View>

            <ActiveBanner session={session} reservation={reservation} zoneName={zoneName} onPress={() => router.push('/activity')} />

            <AirQualityCard
              lat={airZone ? airZone.location.lat : REFERENCE.lat}
              lng={airZone ? airZone.location.lng : REFERENCE.lng}
              placeLabel={airZone ? `sekitar ${airZone.name}` : `sekitar ${REFERENCE.name}`}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, height: 46 }}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Cari jalan atau tempat"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Cari zona"
                returnKeyType="search"
                style={{ flex: 1, fontFamily: font.regular, fontSize: 14, color: colors.ink }}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} accessibilityLabel="Hapus pencarian" hitSlop={10}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} active={filter === f.value} onPress={() => setFilter(f.value)} />
              ))}
            </View>

            <SectionTitle title="Zona Parkir" right={`${shown.length} zona, jarak dari ${REFERENCE.name}`} />
            <FormError message={error} />
          </View>
        }
        ListEmptyComponent={!loading ? <Empty text={query ? 'Tidak ada zona yang cocok.' : 'Belum ada zona yang bisa ditampilkan.'} /> : null}
        renderItem={({ item }) => <ZoneCard zone={item} onPress={() => router.push(`/zone/${item.id}`)} />}
      />
    </SafeAreaView>
  );
}
