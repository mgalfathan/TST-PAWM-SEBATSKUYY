// Kartu kondisi udara dari JamHijau (kelompok fah) untuk koordinat zona parkir.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import ApiService from '../services/ApiService';
import { getItem, setItem } from '../services/storage';
import { Badge, Button, Card, colors, s } from './ui';

const PROFILE_KEY = 'parkirin_health_profile';
const levelTone = { HIJAU: 'success', KUNING: 'warning', MERAH: 'danger' };
const fmt = (v, unit = '') => (v === null || v === undefined ? '-' : `${v}${unit}`);
const clock = (ms) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export default function AirQualityCard({ lat, lng }) {
  const [profile, setProfile] = useState(null);
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    getItem(PROFILE_KEY).then((p) => setProfile(p || 'umum')).catch(() => setProfile('umum'));
  }, []);

  const load = useCallback(async () => {
    if (!profile) return;
    setState({ status: 'loading' });
    try {
      const data = await ApiService.getAirRisk(lat, lng, profile);
      setState({ status: 'ok', data });
    } catch (e) {
      setState({ status: 'error', message: e.message });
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
  return (
    <Card>
      <View style={s.row}>
        <Text style={s.h2}>Kondisi udara sekitar</Text>
        <Badge label="JamHijau" tone="muted" />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {ApiService.healthProfiles.map((p) => (
          <Pressable
            key={p.value}
            onPress={() => choose(p.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: profile === p.value }}
            style={[s.badge, { backgroundColor: profile === p.value ? colors.primary : colors.primarySoft }]}
          >
            <Text style={[s.badgeText, { color: profile === p.value ? '#fff' : colors.primary }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {state.status === 'loading' && <ActivityIndicator color={colors.primary} style={{ marginVertical: 8 }} />}

      {state.status === 'error' && (
        <View style={{ gap: 6 }}>
          <Text style={s.muted}>Data udara dari JamHijau belum bisa dimuat ({state.message}). Fitur parkir tetap bisa dipakai.</Text>
          <Button title="Coba lagi" variant="outline" onPress={load} />
        </View>
      )}

      {state.status === 'ok' && (
        <View style={{ gap: 4 }}>
          <View style={[s.row, { justifyContent: 'flex-start' }]}>
            <Badge label={d.level || 'TIDAK LENGKAP'} tone={levelTone[d.level] || 'muted'} />
            <Text style={[s.body, { flex: 1 }]}>{d.advice}</Text>
          </View>
          <Text style={s.muted}>
            ISPU {fmt(d.ispu)}{d.ispuCategory ? ` (${d.ispuCategory})` : ''} · UV {fmt(d.uvIndex)} · Suhu {fmt(d.temperature, '°C')} · Terasa {fmt(d.heatIndex, '°C')}
          </Text>
          <Text style={s.body}>
            {d.greenWindow
              ? `Jam hijau: ${d.greenWindow.start}–${d.greenWindow.end} (${d.greenWindow.hours} jam)`
              : 'Tidak ada jam hijau dalam 24 jam ke depan'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
            {d.nextHours.map((h) => (
              <View key={h.time} style={{ alignItems: 'center', minWidth: 44 }}>
                <Text style={s.muted}>{h.time}</Text>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: h.level === 'HIJAU' ? colors.success : h.level === 'KUNING' ? colors.warning : h.level === 'MERAH' ? colors.danger : colors.border }} />
              </View>
            ))}
          </View>
          {d.missing.length > 0 && <Text style={s.muted}>Data tidak tersedia: {d.missing.join(', ')}</Text>}
          <Text style={[s.muted, { fontSize: 11 }]}>
            Sumber: JamHijau ({d.source}){d.stale ? ` · data terakhir ${clock(d.fetchedAt)}, JamHijau sedang tidak bisa dihubungi` : ''}
          </Text>
        </View>
      )}
    </Card>
  );
}
