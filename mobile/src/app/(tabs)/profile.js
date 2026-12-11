// Profil: akun, kendaraan, profil kesehatan, tentang aplikasi.
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import ApiService from '../../services/ApiService';
import { getItem, setItem } from '../../services/storage';
import { normalizePlate, validatePlate } from '../../services/validators';
import { PROFILE_KEY } from '../../components/AirQualityCard';
import { ParkingMarks, Button, Card, Chip, Field, Sheet, colors, font, gradients, s } from '../../components/ui';

const roleLabel = { driver: 'Pengendara', officer: 'Petugas Dishub', admin: 'Admin Kota' };
const APP_VERSION = '1.1.0';

function MenuRow({ label, value, onPress, last }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}
    >
      <Text style={s.body}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {value ? <Text style={[s.muted, { fontSize: 13 }]}>{value}</Text> : null}
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut, refreshUser } = useAuth();
  const [sheet, setSheet] = useState(null); // 'vehicle' | 'editVehicle' | 'health' | 'about'
  const [plate, setPlate] = useState('');
  const [editing, setEditing] = useState(null); // plat lama yang sedang diubah
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState('umum');

  useFocusEffect(
    useCallback(() => {
      getItem(PROFILE_KEY).then((p) => setHealth(p || 'umum')).catch(() => {});
    }, []),
  );

  const vehicles = user?.vehicles || [];
  const healthLabel = ApiService.healthProfiles.find((p) => p.value === health)?.label || 'Umum';

  async function addVehicle() {
    const e = validatePlate(plate);
    setError(e || '');
    if (e) return;
    setLoading(true);
    try {
      await ApiService.addVehicle(normalizePlate(plate));
      await refreshUser();
      setPlate('');
      setSheet(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openAdd() {
    setPlate('');
    setError('');
    setSheet('vehicle');
  }

  function openEdit(v) {
    setEditing(v);
    setPlate(v);
    setError('');
    setConfirmDelete(false);
    setSheet('editVehicle');
  }

  function closeSheet() {
    setSheet(null);
    setEditing(null);
    setConfirmDelete(false);
    setError('');
  }

  async function saveVehicle() {
    const e = validatePlate(plate);
    setError(e || '');
    if (e) return;
    const next = normalizePlate(plate);
    if (next === editing) return closeSheet();
    setLoading(true);
    try {
      await ApiService.updateVehicle(editing, next);
      await refreshUser();
      closeSheet();
    } catch (err) {
      setError(err.details?.plateNumber && err.code === 'VALIDATION_ERROR' ? err.details.plateNumber : err.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteVehicle() {
    setLoading(true);
    try {
      await ApiService.deleteVehicle(editing);
      await refreshUser();
      closeSheet();
    } catch (err) {
      setConfirmDelete(false);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const chooseHealth = (p) => {
    setHealth(p);
    setItem(PROFILE_KEY, p).catch(() => {});
  };

  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Profil</Text>

        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' }}>
          <ParkingMarks labels={['A01', 'A02']} free={-1} depth={64} top={-6} lane={false} />
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 22, color: colors.ink }}>{(user?.name || 'P')[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.h2, { color: '#fff' }]}>{user?.name}</Text>
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#E2F4EE' }}>{user?.email}</Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: '#fff' }}>{roleLabel[user?.role] || user?.role}</Text>
          </View>
        </LinearGradient>

        <Card style={{ gap: 12 }}>
          <View style={s.row}>
            <Text style={s.h2}>Kendaraan</Text>
            <Button title="+ Tambah" variant="soft" small onPress={openAdd} />
          </View>
          {vehicles.length === 0 && <Text style={s.muted}>Belum ada kendaraan. Tambahkan plat nomor untuk reservasi lebih cepat.</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {vehicles.map((v, i) => (
              <Pressable
                key={v}
                onPress={() => openEdit(v)}
                accessibilityRole="button"
                accessibilityLabel={`Ubah atau hapus plat ${v}`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderWidth: 1, borderColor: colors.ink, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: pressed ? colors.soft : 'transparent' })}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 15, letterSpacing: 0.5, color: colors.ink }}>{v}</Text>
                {i === 0 ? <Text style={{ fontFamily: font.semibold, fontSize: 11, color: colors.primary }}>Utama</Text> : null}
                <Ionicons name="create-outline" size={16} color={colors.muted} />
              </Pressable>
            ))}
          </View>
          {vehicles.length > 0 && <Text style={[s.muted, { fontSize: 12 }]}>Ketuk plat untuk mengubah atau menghapusnya.</Text>}
        </Card>

        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow label="Profil Kesehatan (Udara)" value={healthLabel} onPress={() => setSheet('health')} />
          <MenuRow label="Riwayat & Struk" onPress={() => router.push('/activity')} />
          <MenuRow label="Tentang Aplikasi" value={`v${APP_VERSION}`} onPress={() => setSheet('about')} last />
        </Card>

        <Button title="Keluar" variant="danger" onPress={signOut} />
        <Text style={[s.muted, { textAlign: 'center', fontSize: 11 }]}>ParkirIn v{APP_VERSION}</Text>
      </ScrollView>

      <Sheet visible={sheet === 'vehicle'} onClose={closeSheet} title="Tambah Kendaraan">
        <Field label="Plat Nomor" value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder="D 1234 ABC" error={error} autoFocus />
        <Button title="Simpan Kendaraan" onPress={addVehicle} loading={loading} />
      </Sheet>

      <Sheet visible={sheet === 'editVehicle'} onClose={closeSheet} title="Ubah Kendaraan">
        {confirmDelete ? (
          <>
            <Text style={s.body}>
              Hapus plat <Text style={{ fontFamily: font.bold }}>{editing}</Text> dari akunmu? Riwayat parkir dengan plat ini tetap tersimpan.
            </Text>
            <Button title="Ya, Hapus" variant="danger" onPress={deleteVehicle} loading={loading} />
            <Button title="Batal" variant="outline" onPress={() => setConfirmDelete(false)} disabled={loading} />
          </>
        ) : (
          <>
            <Field label="Plat Nomor" value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder="D 1234 ABC" error={error} />
            <Button title="Simpan Perubahan" onPress={saveVehicle} loading={loading} />
            <Button title="Hapus Kendaraan" variant="danger" onPress={() => { setError(''); setConfirmDelete(true); }} disabled={loading} />
          </>
        )}
      </Sheet>

      <Sheet visible={sheet === 'health'} onClose={() => setSheet(null)} title="Profil Kesehatan">
        <Text style={s.body}>Saran kondisi udara di app disesuaikan dengan profil ini.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ApiService.healthProfiles.map((p) => (
            <Chip key={p.value} label={p.label} active={health === p.value} onPress={() => chooseHealth(p.value)} />
          ))}
        </View>
        <Button title="Selesai" onPress={() => setSheet(null)} />
      </Sheet>

      <Sheet visible={sheet === 'about'} onClose={() => setSheet(null)} title="Tentang Aplikasi">
        <Text style={s.body}>ParkirIn membantu mencari, memesan, dan membayar parkir di Kota Bandung.</Text>
        <View style={{ backgroundColor: colors.soft, borderRadius: 12, padding: 12, gap: 6 }}>
          <Text style={s.muted}>Versi {APP_VERSION}</Text>
          <Text style={s.muted}>Dibuat oleh tim Sebatskuy di Bandung</Text>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
