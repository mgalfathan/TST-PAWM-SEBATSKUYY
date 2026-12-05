// Detail zona: ketersediaan, tarif dinamis, peta slot per sisi/lantai, udara, Parkir & Makan.
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import ApiService from '../../services/ApiService';
import { slotLabel } from '../../services/format';
import { rupiah } from '../../services/validators';
import AirQualityCard from '../../components/AirQualityCard';
import NearbyFoodCard from '../../components/NearbyFoodCard';
import { Bar, Button, Card, FormError, InfoRow, SectionTitle, colors, font, occupancyColor, s } from '../../components/ui';

// Fitur Parkir & Makan memakai data gedung kampus ITB, jadi hanya tampil di zona Ganesha.
const MEAL_ZONES = ['Z-ITB'];

const slotStyle = {
  free: { bg: colors.successSoft, border: colors.success, fg: colors.success, label: 'Kosong' },
  reserved: { bg: colors.warningSoft, border: colors.warning, fg: colors.warning, label: 'Dipesan' },
  occupied: { bg: colors.borderStrong, border: colors.borderStrong, fg: colors.subtle, label: 'Terisi' },
};
const groupName = (g, kind) => (kind === 'off_street' ? `Lantai ${g}` : `Sisi ${g}`);
const shortCode = slotLabel;
const decimal = (n) => String(n).replace('.', ',');

function Legend() {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {['free', 'reserved', 'occupied'].map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: slotStyle[k].bg, borderWidth: 1, borderColor: slotStyle[k].border }} />
          <Text style={[s.muted, { fontSize: 11 }]}>{slotStyle[k].label}</Text>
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
  const color = occupancyColor(zone.occupancyRate);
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
        <Card style={{ gap: 10 }}>
          <View style={[s.row, { alignItems: 'flex-end' }]}>
            <View>
              <Text style={{ fontFamily: font.extrabold, fontSize: 40, lineHeight: 44, color }}>{zone.freeSlots}</Text>
              <Text style={s.muted}>slot kosong dari {zone.totalSlots}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 22, color: colors.ink }}>
                {rupiah(t.perHour)}
                <Text style={{ fontFamily: font.medium, fontSize: 13, color: colors.muted }}>/jam</Text>
              </Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 12, color: t.multiplier > 1 ? colors.warning : colors.muted }}>
                {rupiah(t.baseTariff)} × {decimal(t.multiplier)} ({reason}{t.peakHour ? ', jam sibuk' : ''})
              </Text>
            </View>
          </View>
          <Bar value={zone.occupancyRate} color={color} height={8} />
          {zone.address ? (
            <Text style={[s.muted, { lineHeight: 18 }]}>
              {zone.address}, Kec. {zone.district}
              {'\n'}
              {zone.operatingHours ? `Buka ${zone.operatingHours}, ` : ''}batas tarif {rupiah(t.bounds.min)}–{rupiah(t.bounds.max)}
            </Text>
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={s.row}>
            <Text style={s.h2}>Peta Slot</Text>
            <Legend />
          </View>
          {groups.map((g) => (
            <View key={g.key} style={{ gap: 6 }}>
              <Text style={s.label}>{groupName(g.key, zone.kind)}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {g.slots.map((slot) => {
                  const st = slotStyle[slot.status] || slotStyle.occupied;
                  return (
                    <View
                      key={slot.id}
                      accessibilityLabel={`${slot.code} ${st.label}`}
                      style={{ width: '11%', minWidth: 36, height: 34, borderRadius: 8, backgroundColor: st.bg, borderWidth: 1, borderColor: st.border, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ fontFamily: font.semibold, fontSize: 10, color: st.fg }}>{shortCode(slot.code)}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
          {special.length > 0 && (
            <Text style={[s.muted, { fontSize: 11 }]}>
              Slot khusus: {special.map((x) => `${shortCode(x.code)} (${x.type === 'ev' ? 'EV Charging' : 'Disabilitas'})`).join(', ')}
            </Text>
          )}
        </Card>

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
