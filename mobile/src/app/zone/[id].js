// Detail zona: ketersediaan, tarif dinamis, peta slot per sisi/lantai, udara, Parkir & Makan.
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import ApiService from '../../services/ApiService';
import { slotLabel } from '../../services/format';
import { rupiah } from '../../services/validators';
import AirQualityCard from '../../components/AirQualityCard';
import NearbyFoodCard from '../../components/NearbyFoodCard';
import Reveal from '../../components/Reveal';
import { Bar, CountUp, ParkingMarks, Pop, Button, Card, FormError, InfoRow, SectionTitle, colors, font, gradients, occupancyStatus, s } from '../../components/ui';

// Fitur Parkir & Makan memakai data gedung kampus ITB, jadi hanya tampil di zona Ganesha.
const MEAL_ZONES = ['Z-ITB'];

const slotStyle = {
  free: { bg: colors.successSoft, border: colors.success, fg: colors.success, label: 'Kosong', icon: 'checkmark' },
  reserved: { bg: colors.warningSoft, border: colors.warning, fg: colors.warning, label: 'Dipesan', icon: 'time-outline' },
  occupied: { bg: '#EEF2F0', border: '#C9D2CE', fg: colors.muted, label: 'Terisi', icon: 'car-outline' },
};
const specialIcon = { ev: 'flash', disabilitas: 'accessibility' };
const crowdDot = { success: '#7BE0B8', warning: colors.accent, danger: '#FF8A5C' };
const groupName = (g, kind) => (kind === 'off_street' ? `Lantai ${g}` : `Sisi ${g}`);
const shortCode = slotLabel;
const decimal = (n) => String(n).replace('.', ',');
// Bagi slot per baris dan isi sisa baris terakhir dengan tempat kosong supaya kolomnya rata.
const chunk = (list, n) => {
  const rows = [];
  for (let i = 0; i < list.length; i += n) rows.push(list.slice(i, i + n));
  const last = rows[rows.length - 1];
  while (last && last.length < n) last.push(null);
  return rows;
};

function Legend() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(slotStyle).map(([status, { bg, fg, icon, label }]) => (
        <View key={status} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Ionicons name={icon} size={14} color={fg} accessible={false} />
          <Text style={[s.muted, { color: fg }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function ZoneDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [zone, setZone] = useState(null);
  const [error, setError] = useState('');
  const { width, fontScale } = useWindowDimensions();
  const columns = Math.max(2, Math.min(8, Math.floor((width - 60) / (30 * Math.max(1, fontScale) + 6))));

  useFocusEffect(
    useCallback(() => {
      ApiService.getZone(id)
        .then(setZone)
        .catch((e) => setError(e.message));
    }, [id]),
  );

  if (!zone) {
    return (
      <View style={[s.screen, s.content]}>
        {error ? <FormError message={error} /> : <ActivityIndicator color={colors.primary} />}
      </View>
    );
  }

  const t = zone.tariff;
  const occupancy = occupancyStatus(zone.occupancyRate);
  const groups = [];
  for (const slot of zone.slots) {
    const g = slot.group || '-';
    let entry = groups.find((x) => x.key === g);
    if (!entry) groups.push((entry = { key: g, slots: [] }));
    entry.slots.push(slot);
  }
  const special = zone.slots.filter((x) => x.type && x.type !== 'regular');
  const reason = t.multiplier > 1 ? `ramai ${Math.round(zone.occupancyRate * 100)}%` : t.multiplier < 1 ? 'sedang sepi' : 'normal';
  const go = (pathname) => router.push({ pathname, params: { zoneId: zone.id, zoneName: zone.name } });

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: zone.name }} />
      <ScrollView contentContainerStyle={s.content}>
        <Reveal>
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 18, gap: 14, overflow: 'hidden' }}>
          <ParkingMarks labels={['A01', 'A02', 'A03']} free={1} depth={62} bay={44} lane={false} />
          <View style={[s.row, { alignItems: 'flex-end' }]}>
            <View>
              <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: crowdDot[occupancy.tone] }} />
                <Text style={{ fontFamily: font.bold, fontSize: 12, color: '#fff' }}>{occupancy.label}</Text>
              </View>
              <CountUp
                value={zone.freeSlots}
                delay={200}
                duration={1000}
                style={{ fontFamily: font.extrabold, fontSize: 48, lineHeight: 54, color: '#fff', fontVariant: ['tabular-nums'], letterSpacing: -1, marginTop: 8 }}
              />
              <Text style={{ fontFamily: font.medium, fontSize: 12, color: '#E2F4EE' }}>slot kosong dari {zone.totalSlots}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 24, color: '#fff', fontVariant: ['tabular-nums'] }}>
                {rupiah(t.perHour)}
                <Text style={{ fontFamily: font.medium, fontSize: 13, color: '#E2F4EE' }}>/jam</Text>
              </Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 12, textAlign: 'right', color: '#E2F4EE' }}>
                {rupiah(t.baseTariff)} × {decimal(t.multiplier)} ({reason}{t.peakHour ? ', jam sibuk' : ''})
              </Text>
            </View>
          </View>
          <Bar value={zone.occupancyRate} color={colors.accent} track="rgba(255,255,255,0.22)" height={8} delay={200} />
          {zone.address ? (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Ionicons name="location-outline" size={16} color="#E2F4EE" style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: '#E6F5F0' }}>{zone.address}, Kec. {zone.district}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Ionicons name="time-outline" size={16} color="#E2F4EE" style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: '#E6F5F0' }}>
                  {zone.operatingHours ? `Buka ${zone.operatingHours}, ` : ''}batas tarif {rupiah(t.bounds.min)}–{rupiah(t.bounds.max)}
                </Text>
              </View>
            </View>
          ) : null}
        </LinearGradient>
        </Reveal>

        <Reveal delay={120}>
        <Card style={{ gap: 12 }}>
          <Text style={s.h2}>Peta Slot</Text>
          <Legend />
          {groups.map((g) => (
            <View key={g.key} style={{ gap: 6 }}>
              <Text style={s.label}>{groupName(g.key, zone.kind)}</Text>
              {chunk(g.slots, columns).map((row, i) => (
                <View key={i} style={{ gap: 6 }}>
                  {i % 2 === 1 ? (
                    <View accessible={false} style={{ height: 18, borderRadius: 4, paddingHorizontal: 8, backgroundColor: colors.soft, justifyContent: 'center' }}>
                      <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong }} />
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {row.map((slot, j) => {
                      if (!slot) return <View key={`kosong-${j}`} style={{ flex: 1 }} />;
                      const st = slotStyle[slot.status] || slotStyle.occupied;
                      const special = specialIcon[slot.type];
                      // Petak muncul mengalir dari kiri atas, seperti lampu indikator yang menyala satu per satu.
                      const order = Math.min(zone.slots.indexOf(slot), 30);
                      return (
                        <Pop
                          key={slot.id}
                          delay={250 + order * 22}
                          from={0.5}
                          accessible
                          accessibilityLabel={`${slot.code} ${st.label}${special ? `, ${slot.type === 'ev' ? 'EV Charging' : 'Disabilitas'}` : ''}`}
                          style={{ flex: 1, minHeight: 50, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: st.bg, borderWidth: 2, borderBottomWidth: 0, borderColor: st.border, alignItems: 'center', justifyContent: 'center', paddingVertical: 5, gap: 2 }}
                        >
                          <Ionicons name={st.icon} size={13} color={st.fg} accessible={false} />
                          {special ? <Ionicons name={special} size={9} color={st.fg} accessible={false} style={{ position: 'absolute', top: 2, right: 2 }} /> : null}
                          <Text style={{ fontFamily: font.semibold, fontSize: 10, color: st.fg, fontVariant: ['tabular-nums'] }}>{shortCode(slot.code)}</Text>
                        </Pop>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          ))}
          {special.length > 0 && (
            <Text style={[s.muted, { fontSize: 11, lineHeight: 16 }]}>
              Slot khusus: {special.map((x) => `${shortCode(x.code)} (${x.type === 'ev' ? 'EV Charging' : 'Disabilitas'})`).join(', ')}
            </Text>
          )}
        </Card>
        </Reveal>

        <SectionTitle title="Sekitar Zona" />
        <AirQualityCard lat={zone.location.lat} lng={zone.location.lng} placeLabel={`sekitar ${zone.name}`} />
        <NearbyFoodCard lat={zone.location.lat} lng={zone.location.lng} />

        {MEAL_ZONES.includes(zone.id) && (
          <InfoRow
            icon="restaurant-outline"
            title="Parkir & Makan"
            subtitle="Cari tempat makan yang masih keburu sebelum kelas"
            onPress={() => router.push({ pathname: '/meal', params: { zoneName: zone.name } })}
          />
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
          <Button title="Check-In" variant="outline" style={{ flex: 1 }} onPress={() => go('/checkin')} />
          <Button
            title={zone.freeSlots === 0 ? 'Zona Penuh' : 'Reservasi, Tahan 15 Menit'}
            disabled={zone.freeSlots === 0}
            style={{ flex: 2 }}
            onPress={() => go('/reserve')}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}
