// Beranda: sesi aktif, kondisi udara, cari dan saring zona parkir.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Platform, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { setStatusBarStyle } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import ApiService from '../../services/ApiService';
import { DINENDASH } from '../../config';
import { rupiah } from '../../services/validators';
import { CAMPUS_ZONES, REFERENCE, clockDuration, distanceKm, estimateCost, km, slotLabel, timeOf, useNow } from '../../services/format';
import AirQualityCard from '../../components/AirQualityCard';
import Reveal from '../../components/Reveal';
import { Badge, Bar, Card, CountUp, Empty, FormError, LiveDot, ParkingMarks, Pop, PressableScale, SectionTitle, colors, font, gradients, occupancyStatus, s } from '../../components/ui';

const HOLD_MS = 15 * 60000;

// Pintasan berwarna ala aplikasi super app, sekaligus filter daftar zona.
const FILTERS = [
  { value: 'near', label: 'Terdekat', icon: 'navigate', fg: colors.primary, bg: colors.primarySoft },
  { value: 'free', label: 'Ada Slot', icon: 'checkmark-circle', fg: colors.sky, bg: colors.skySoft },
  { value: 'cheap', label: 'Termurah', icon: 'pricetag', fg: colors.saffronDeep, bg: colors.saffronSoft },
  { value: 'campus', label: 'Kampus', icon: 'school', fg: colors.coral, bg: colors.coralSoft },
];

function Shortcut({ item, active, onPress }) {
  // Ubin yang baru dipilih memantul sekali, jadi perubahan filter terasa.
  const bounce = useRef(new Animated.Value(1)).current;
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return undefined;
    }
    if (!active) return undefined;
    bounce.setValue(0.82);
    const animation = Animated.spring(bounce, { toValue: 1, friction: 4, tension: 160, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [active, bounce]);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      scaleTo={0.92}
      containerStyle={{ flex: 1 }}
      style={{ alignItems: 'center', gap: 6 }}
    >
      <Animated.View
        style={{
          transform: [{ scale: bounce }],
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: active ? item.fg : item.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={active ? item.icon : `${item.icon}-outline`} size={24} color={active ? '#fff' : item.fg} />
      </Animated.View>
      <Text style={{ fontFamily: active ? font.bold : font.medium, fontSize: 12, color: active ? colors.ink : colors.subtle }}>{item.label}</Text>
    </PressableScale>
  );
}

// Banner gelap di atas: parkir yang sedang berjalan atau slot yang sedang ditahan.
function BannerShell({ label, plate, place, onPress, children }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityHint="Buka Aktivitas" scaleTo={0.985}>
      <LinearGradient colors={gradients.night} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 16, gap: 12, overflow: 'hidden' }}>
      <View style={s.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <LiveDot />
          <Text style={{ fontFamily: font.bold, fontSize: 13, color: colors.accent }}>{label}</Text>
        </View>
        <View style={{ borderWidth: 1, borderColor: '#3A4843', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 12, color: '#E7E3D8', letterSpacing: 0.5 }}>{plate}</Text>
        </View>
      </View>
      <Text style={{ fontFamily: font.semibold, fontSize: 15, color: '#fff' }}>{place}</Text>
      {children}
      </LinearGradient>
    </PressableScale>
  );
}

function ActiveBanner({ session, reservation, zoneName, onPress }) {
  const now = useNow(1000);
  if (session) {
    const est = estimateCost(session.startedAt, session.tariffPerHour, now);
    return (
      <BannerShell
        label="Sedang Parkir"
        plate={session.plateNumber}
        place={`${zoneName(session.zoneId)}, slot ${slotLabel(session.slotCode)}`}
        onPress={onPress}
      >
        <View style={[s.row, { alignItems: 'flex-end' }]}>
          <View>
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#B9C2BE' }}>Durasi</Text>
            <Text style={{ fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, color: '#fff', fontVariant: ['tabular-nums'], letterSpacing: -0.5 }}>
              {clockDuration(now - new Date(session.startedAt).getTime())}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#B9C2BE' }}>Estimasi Biaya</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 18, color: colors.accent, fontVariant: ['tabular-nums'] }}>{rupiah(est.amount)}</Text>
          </View>
        </View>
      </BannerShell>
    );
  }
  if (reservation) {
    const left = Math.max(0, new Date(reservation.expiresAt).getTime() - now);
    return (
      <BannerShell
        label="Slot Ditahan"
        plate={reservation.plateNumber}
        place={`${zoneName(reservation.zoneId)}, slot ${slotLabel(reservation.slotCode)}`}
        onPress={onPress}
      >
        <View style={[s.row, { alignItems: 'flex-end' }]}>
          <View>
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#B9C2BE' }}>Sisa Waktu</Text>
            <Text style={{ fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, color: '#fff', fontVariant: ['tabular-nums'], letterSpacing: -0.5 }}>
              {clockDuration(left).slice(3)}
            </Text>
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: 12, color: '#B9C2BE', marginBottom: 6 }}>Sampai {timeOf(reservation.expiresAt)}</Text>
        </View>
        <View style={{ height: 4, backgroundColor: '#2C3A35', borderRadius: 2, overflow: 'hidden' }}>
          <View style={{ height: 4, width: `${Math.min(100, (left / HOLD_MS) * 100)}%`, backgroundColor: colors.accent }} />
        </View>
      </BannerShell>
    );
  }
  return null;
}

function ZoneCard({ zone, onPress, delay = 0 }) {
  const { color, background, label, tone } = occupancyStatus(zone.occupancyRate);
  const full = zone.freeSlots === 0;
  const higherTariff = zone.baseTariff && zone.tariffPerHour > zone.baseTariff;
  const lowerTariff = zone.baseTariff && zone.tariffPerHour < zone.baseTariff;
  const tariffNote = higherTariff ? 'Tarif Naik' : lowerTariff ? 'Tarif Turun' : null;
  const meta = [zone.district, km(zone.distance), zone.kind === 'off_street' ? 'gedung parkir' : 'tepi jalan'].filter(Boolean).join(', ');
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${zone.name}, ${full ? 'penuh' : `${zone.freeSlots} slot kosong`}, ${rupiah(zone.tariffPerHour)} per jam, ${label}${tariffNote ? `, ${tariffNote}` : ''}`}
      style={{ flexDirection: 'row', gap: 14, alignItems: 'stretch' }}
    >
      <View style={{ width: 72, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderWidth: 2, borderBottomWidth: 0, borderColor: color, backgroundColor: background, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 10 }}>
        <CountUp value={zone.freeSlots} delay={delay + 150} style={{ fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, color, fontVariant: ['tabular-nums'] }} />
        <Text style={{ fontFamily: font.bold, fontSize: 11, color: full ? colors.danger : colors.ink, textAlign: 'center' }}>{full ? 'Penuh' : 'Slot Kosong'}</Text>
      </View>
      <View style={{ flex: 1, gap: 8, minWidth: 0 }}>
        <View style={[s.row, { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.bodyStrong}>{zone.name}</Text>
            <Text style={s.muted}>{meta}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} accessible={false} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {rupiah(zone.tariffPerHour)}
            <Text style={{ fontFamily: font.medium, fontSize: 12, color: colors.muted }}>/jam</Text>
          </Text>
          <Badge label={label} tone={tone} />
        </View>
        <Bar value={zone.occupancyRate} color={color} delay={delay + 150} />
        <Text style={s.muted}>
          {Math.round(zone.occupancyRate * 100)}% terisi dari {zone.totalSlots} slot{tariffNote ? `, ${tariffNote.toLowerCase()}` : ''}
        </Text>
      </View>
    </Card>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [zones, setZones] = useState([]);
  const [session, setSession] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('near');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Spinner hanya untuk muat pertama dan tarik-untuk-refresh. Saat halaman dibuka lagi, data diperbarui diam-diam.
  const loaded = useRef(false);
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!(quiet && loaded.current)) setLoading(true);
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
      loaded.current = true;
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load({ quiet: true });
      // Header Beranda berwarna gelap, jadi ikon status bar dibuat terang selama layar ini tampil.
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [load]),
  );

  // Tempat makan Dine-N-Dash untuk zona terdekat diambil di belakang layar, karena request
  // pertama ke mereka bisa sekitar 30 detik. Saat detail zona dibuka, datanya sudah siap atau
  // tinggal menunggu sisa request yang sedang berjalan.
  const foodPrefetched = useRef(false);
  useEffect(() => {
    if (foodPrefetched.current || zones.length === 0) return;
    foodPrefetched.current = true;
    const nearest = [...zones]
      .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
      .slice(0, DINENDASH.foodPrefetchZones)
      .map((z) => z.location);
    ApiService.prefetchNearbyFood(nearest);
  }, [zones]);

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
    <View style={s.screen}>
      <FlatList
        contentContainerStyle={[s.content, { paddingTop: 0 }]}
        data={shown}
        keyExtractor={(z) => z.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load()} tintColor="#fff" progressViewOffset={insets.top} />}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            {/* Hijau di atas memudar pelan ke putih, jadi tidak ada batas atau sudut yang terlihat di balik kartu pintasan. */}
            <LinearGradient
              colors={gradients.headerFade}
              locations={[0, 0.42, 0.6, 0.76, 0.89, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ marginHorizontal: -16, paddingHorizontal: 16, paddingTop: insets.top + 14, paddingBottom: 72, gap: 16, overflow: 'hidden' }}
            >
              <ParkingMarks
                color="rgba(255,255,255,0.12)"
                highlightColor={colors.accent}
                labels={['A01', 'A02', 'A03']}
                free={0}
                bay={36}
                depth={58}
                line={2}
                top={insets.top - 2}
                right={-4}
                showLabels={false}
                arrive
              />
              <Reveal style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.medium, fontSize: 13, color: '#E2F4EE' }}>Halo, {user?.name || 'Pengendara'}</Text>
                  <Text style={[s.display, { color: '#fff' }]}>Mau Parkir di Mana?</Text>
                </View>
                <Pressable
                  onPress={() => router.push('/profile')}
                  accessibilityRole="button"
                  accessibilityLabel="Buka profil"
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' }}
                >
                  <Text style={{ fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{(user?.name || 'P')[0].toUpperCase()}</Text>
                </Pressable>
              </Reveal>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, height: 48 }}>
                <Ionicons name="search" size={18} color={colors.primary} />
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
            </LinearGradient>

            <View
              style={{
                marginTop: -68,
                backgroundColor: colors.surface,
                borderRadius: 20,
                paddingVertical: 14,
                paddingHorizontal: 8,
                flexDirection: 'row',
                shadowColor: '#08493D',
                shadowOpacity: 0.12,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 6 },
                elevation: 4,
              }}
            >
              {FILTERS.map((f, i) => (
                <Pop key={f.value} delay={120 + i * 70} style={{ flex: 1 }}>
                  <Shortcut item={f} active={filter === f.value} onPress={() => setFilter(f.value)} />
                </Pop>
              ))}
            </View>

            {session || reservation ? (
              <Reveal delay={200}>
                <ActiveBanner session={session} reservation={reservation} zoneName={zoneName} onPress={() => router.push('/activity')} />
              </Reveal>
            ) : null}

            <AirQualityCard
              lat={airZone ? airZone.location.lat : REFERENCE.lat}
              lng={airZone ? airZone.location.lng : REFERENCE.lng}
              placeLabel={airZone ? `sekitar ${airZone.name}` : `sekitar ${REFERENCE.name}`}
            />

            <SectionTitle title="Zona Parkir" right={`${shown.length} zona, jarak dari ${REFERENCE.name}`} />
            <FormError message={error} />
          </View>
        }
        ListEmptyComponent={!loading ? <Empty text={query ? 'Tidak ada zona yang cocok.' : 'Belum ada zona yang bisa ditampilkan.'} /> : null}
        renderItem={({ item, index }) => (
          <Reveal delay={(index < 8 ? 250 + index * 70 : 200)}>
            <ZoneCard zone={item} delay={(index < 8 ? 250 + index * 70 : 200)} onPress={() => router.push(`/zone/${item.id}`)} />
          </Reveal>
        )}
      />
    </View>
  );
}
