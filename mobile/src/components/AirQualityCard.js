// Kondisi udara di sekitar zona (JamHijau lewat server ParkirIn). Ringkas, bisa dibuka untuk detail.
// placeLabel: teks lokasi, misalnya "sekitar Kampus ITB".
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import ApiService from '../services/ApiService';
import { getItem, setItem } from '../services/storage';
import { titleCase } from '../services/format';
import { Button, Card, Chip, IconTile, colors, font, s } from './ui';

export const PROFILE_KEY = 'parkirin_health_profile';
const levelTone = { HIJAU: 'success', KUNING: 'warning', MERAH: 'danger' };
const levelColor = { HIJAU: colors.success, KUNING: colors.warning, MERAH: colors.danger };
const fmt = (v, unit = '') => (v === null || v === undefined ? '-' : `${v}${unit}`);
const clock = (ms) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');

export default function AirQualityCard({ lat, lng, startOpen = false, placeLabel }) {
  const [profile, setProfile] = useState(null);
  const [open, setOpen] = useState(startOpen);
  const [state, setState] = useState({ status: 'loading' });
  const requestId = useRef(0); // respons untuk zona/profil sebelumnya diabaikan

  useEffect(() => {
    getItem(PROFILE_KEY).then((p) => setProfile(p || 'umum')).catch(() => setProfile('umum'));
  }, []);

  const load = useCallback(async () => {
    if (!profile) return;
    const id = ++requestId.current;
    setState({ status: 'loading' });
    try {
      const data = await ApiService.getAirRisk(lat, lng, profile);
      if (id === requestId.current) setState({ status: 'ok', data });
    } catch (e) {
      if (id === requestId.current) setState({ status: 'error', message: e.message });
    }
  }, [lat, lng, profile]);

  useEffect(() => {
    load();
  }, [load]);

  const choose = (p) => {
    setProfile(p);
    setItem(PROFILE_KEY, p).catch(() => {});
  };

  const d = state.data;
  let title = 'Memuat kondisi udara';
  let subtitle = '';
  let tone = 'muted';
  if (state.status === 'error') {
    title = 'Data Udara Belum Tersedia';
    subtitle = 'Fitur parkir tetap bisa dipakai';
  } else if (state.status === 'ok') {
    tone = levelTone[d.level] || 'muted';
    title = d.level ? `Udara ${titleCase(d.level)}${d.ispu != null ? `, ISPU ${d.ispu}` : ''}` : 'Data Risiko Belum Tersedia';
    subtitle = d.greenWindowText;
  }

  return (
    <Card style={{ paddingVertical: 12 }}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <IconTile name="leaf-outline" tone={tone} />
        <View style={{ flex: 1 }}>
          <Text style={s.bodyStrong}>{title}</Text>
          {subtitle ? <Text style={s.muted} numberOfLines={open ? undefined : 1}>{subtitle}</Text> : null}
        </View>
        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        )}
      </Pressable>

      {open && state.status === 'error' && (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={s.muted}>Belum bisa terhubung ({state.message}).</Text>
          <Button title="Coba Lagi" variant="outline" small onPress={load} />
        </View>
      )}

      {open && state.status === 'ok' && (
        <View style={{ gap: 12, marginTop: 6 }}>
          <Text style={s.body}>{d.advice}</Text>
          <Text style={s.muted}>
            {[placeLabel ? titleCase(placeLabel.charAt(0)) + placeLabel.slice(1) : null, d.generatedAt ? `prakiraan dibuat ${d.generatedAt}${d.timezone === 'Asia/Jakarta' ? ' WIB' : ''}` : null]
              .filter(Boolean)
              .join(', ')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              ['ISPU', fmt(d.ispu)],
              ['UV', fmt(d.uvIndex)],
              ['Suhu', fmt(d.temperature, '°')],
              ['Terasa', fmt(d.heatIndex, '°')],
            ].map(([k, v]) => (
              <View key={k} style={{ flex: 1, backgroundColor: colors.soft, borderRadius: 10, paddingVertical: 8, alignItems: 'center' }}>
                <Text style={[s.muted, { fontSize: 11 }]}>{k}</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{v}</Text>
              </View>
            ))}
          </View>
          <View>
            <Text style={[s.label, { marginBottom: 8 }]}>6 Jam ke Depan</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {d.nextHours.map((h) => (
                <View key={h.time} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: levelColor[h.level] || colors.border }} />
                  <Text style={[s.muted, { fontSize: 11 }]}>{h.time}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Text style={s.label}>Profil Kesehatan</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ApiService.healthProfiles.map((p) => (
                <Chip key={p.value} label={p.label} active={profile === p.value} onPress={() => choose(p.value)} />
              ))}
            </View>
          </View>
          {d.missing.length > 0 && <Text style={s.muted}>Data belum tersedia: {d.missing.join(', ')}</Text>}
          {d.stale && <Text style={s.muted}>Menampilkan data terakhir pukul {clock(d.fetchedAt)}, sumber sedang tidak bisa dihubungi.</Text>}
        </View>
      )}
    </Card>
  );
}
