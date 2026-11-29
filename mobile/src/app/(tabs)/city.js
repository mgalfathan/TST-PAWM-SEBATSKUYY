// Info Kota: gabungan data ParkirIn (sendiri) + JamHijau (kelompok fah) + Dine-N-Dash.
// Setiap sumber dimuat terpisah, jadi kalau satu API mati, bagian lain tetap tampil.
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import ApiService from '../../services/ApiService';
import { rupiah } from '../../services/validators';
import { Badge, Button, Card, s } from '../../components/ui';

// Titik acuan: Kampus ITB Ganesha
const ITB = { lat: -6.8932, lng: 107.6106 };
const levelTone = { HIJAU: 'success', KUNING: 'warning', MERAH: 'danger' };

export default function CityScreen() {
  const router = useRouter();
  const [nearby, setNearby] = useState({ status: 'loading' });
  const [air, setAir] = useState({ status: 'loading' });
  const [dnd, setDnd] = useState({ status: 'loading' });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    await Promise.allSettled([
      ApiService.publicAvailability(ITB.lat, ITB.lng, 2)
        .then((res) => setNearby({ status: 'ok', data: res.data }))
        .catch((e) => setNearby({ status: 'error', message: e.message })),
      ApiService.getAirRisk(ITB.lat, ITB.lng, 'umum')
        .then((data) => setAir({ status: 'ok', data }))
        .catch((e) => setAir({ status: 'error', message: e.message })),
      ApiService.pingDineNDash()
        .then((r) => setDnd({ status: r?.status === 'mock' ? 'mock' : 'ok' }))
        .catch((e) => setDnd({ status: 'error', message: e.message })),
    ]);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Udara aman: sarankan zona paling lega. Udara kurang baik: sarankan zona terdekat yang masih ada slot.
  const withSlots = nearby.status === 'ok' ? nearby.data.filter((z) => z.freeSlots > 0) : [];
  const roomiest = [...withSlots].sort((a, b) => b.freeSlots - a.freeSlots)[0];
  const nearest = [...withSlots].sort((a, b) => a.distanceKm - b.distanceKm)[0];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      <Text style={s.subtitle}>Ringkasan sekitar Kampus ITB Ganesha</Text>

      <Card>
        <View style={s.row}>
          <Text style={s.h2}>Parkir terdekat (2 km)</Text>
          <Badge label="ParkirIn" />
        </View>
        {nearby.status === 'error' && <Text style={s.muted}>Data parkir belum bisa dimuat: {nearby.message}</Text>}
        {nearby.status === 'ok' && nearby.data.length === 0 && <Text style={s.muted}>Tidak ada zona parkir dalam radius 2 km.</Text>}
        {nearby.status === 'ok' &&
          nearby.data.map((z) => (
            <Text key={z.zoneId} style={s.body}>
              {z.name}: {z.freeSlots} kosong, {z.distanceKm} km, {rupiah(z.tariffPerHour)}/jam
            </Text>
          ))}
      </Card>

      <Card>
        <View style={s.row}>
          <Text style={s.h2}>Kualitas udara</Text>
          <Badge label="JamHijau" tone="muted" />
        </View>
        {air.status === 'error' && <Text style={s.muted}>JamHijau sedang tidak bisa dihubungi: {air.message}</Text>}
        {air.status === 'ok' && (
          <View style={{ gap: 4 }}>
            <View style={[s.row, { justifyContent: 'flex-start' }]}>
              <Badge label={air.data.level || 'TIDAK LENGKAP'} tone={levelTone[air.data.level] || 'muted'} />
              <Text style={[s.body, { flex: 1 }]}>{air.data.advice}</Text>
            </View>
            <Text style={s.muted}>
              {air.data.greenWindow
                ? `Jam hijau: ${air.data.greenWindow.start}–${air.data.greenWindow.end}`
                : 'Tidak ada jam hijau dalam 24 jam ke depan'}
            </Text>
            {air.data.level === 'HIJAU' && roomiest && (
              <Text style={s.body}>Udara aman untuk jalan kaki. Parkir paling lega: {roomiest.name} ({roomiest.freeSlots} slot).</Text>
            )}
            {air.data.level !== 'HIJAU' && nearest && (
              <Text style={s.body}>Kurangi jalan kaki di luar. Parkir terdekat yang masih ada slot: {nearest.name} ({nearest.distanceKm} km).</Text>
            )}
          </View>
        )}
      </Card>

      <Card>
        <View style={s.row}>
          <Text style={s.h2}>Makan sebelum kelas</Text>
          <Badge
            label={dnd.status === 'ok' ? 'online' : dnd.status === 'mock' ? 'data contoh' : dnd.status === 'error' ? 'offline' : 'memuat'}
            tone={dnd.status === 'ok' ? 'success' : dnd.status === 'error' ? 'danger' : 'warning'}
          />
        </View>
        <Text style={s.muted}>Dine-N-Dash menghitung warung yang masih keburu sebelum kelas.</Text>
        {dnd.status === 'error' && <Text style={s.muted}>Dine-N-Dash sedang tidak bisa dihubungi: {dnd.message}</Text>}
        <Button title="Buka Parkir & Makan" variant="outline" onPress={() => router.push({ pathname: '/meal', params: { zoneName: 'Jl. Ganesha (ITB)' } })} />
      </Card>
    </ScrollView>
  );
}
