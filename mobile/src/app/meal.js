// Parkir & Makan: integrasi Dine-N-Dash (nama mitra tidak ditampilkan di UI).
// Setelah parkir di dekat kampus, cari tempat makan yang masih keburu sebelum kelas mulai.
// Gedung asal dan tujuan dikirim beserta koordinatnya, jadi rekomendasi memakai tempat makan asli (OpenStreetMap).
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import ApiService from '../services/ApiService';
import { nowRounded, validateMealForm } from '../services/validators';
import { Badge, Button, Card, Chip, Empty, Field, FormError, Sheet, colors, font, s } from '../components/ui';

function Chips({ label, options, value, onChange, error }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} active={value === o.value} onPress={() => onChange(o.value)} />
        ))}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

// Pilihan gedung: daftar dari OpenStreetMap bisa puluhan, jadi dipilih lewat lembar dengan pencarian.
function LocationSelect({ label, locations, value, onChange, error }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? locations.filter((l) => l.name.toLowerCase().includes(q)) : locations;
  }, [locations, query]);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || 'belum dipilih'}`}
        style={[s.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, error && { borderColor: colors.danger }]}
      >
        <Text style={[s.body, !value && { color: colors.muted }]}>{value || 'Pilih gedung'}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Cari gedung"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Cari gedung"
          style={[s.input, { fontSize: 15, fontFamily: font.regular, color: colors.ink }]}
        />
        <FlatList
          style={{ maxHeight: 360 }}
          data={shown}
          keyExtractor={(l) => l.id || l.name}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Empty text="Gedung tidak ditemukan." />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onChange(item.name);
                setQuery('');
                setOpen(false);
              }}
              accessibilityRole="button"
              style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between' }}
            >
              <Text style={[s.body, value === item.name && { fontFamily: font.bold, color: colors.primary }]}>{item.name}</Text>
              {value === item.name ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
            </Pressable>
          )}
        />
      </Sheet>
    </View>
  );
}

const MODES = [
  { value: 'dine_in', label: 'Makan di Tempat' },
  { value: 'takeaway', label: 'Bungkus' },
];

export default function MealScreen() {
  const { zoneName } = useLocalSearchParams();
  const [locations, setLocations] = useState({ status: 'loading', list: [] });
  const [form, setForm] = useState({
    origin: '',
    destination: '',
    readyTime: nowRounded(),
    classStart: '',
    buffer: '5',
    mode: 'dine_in',
    duration: '20',
  });
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const loadLocations = () => {
    setLocations({ status: 'loading', list: [] });
    ApiService.getCampusLocations()
      .then((r) => setLocations({ status: 'ok', list: r.locations, mock: r.mock }))
      .catch((e) => setLocations({ status: 'error', list: [], message: e.message }));
  };
  useEffect(loadLocations, []);

  async function submit() {
    const e = validateMealForm(form);
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setLoading(true);
    setResult(null);
    try {
      const r = await ApiService.planMeal({
        origin: form.origin,
        destination: form.destination,
        originLoc: locations.list.find((l) => l.name === form.origin),
        destinationLoc: locations.list.find((l) => l.name === form.destination),
        ready_time: form.readyTime,
        class_start: form.classStart,
        buffer_minutes: Number(form.buffer),
        meal_mode: form.mode,
        meal_duration_minutes: Number(form.duration),
      });
      setResult(r);
    } catch (err) {
      setFormError(`Rekomendasi belum bisa dimuat: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={s.muted}>Parkir di</Text>
          <Text style={s.h2}>{zoneName || 'Jl. Ganesha (ITB)'}</Text>
          <Text style={s.muted}>Rekomendasi menghitung waktu jalan, antre, makan, sampai tiba di kelas.</Text>
        </Card>

        {locations.mock && (
          <View style={{ backgroundColor: colors.warningSoft, borderRadius: 12, padding: 12 }}>
            <Text style={[s.body, { color: colors.warning }]}>
              Mode contoh untuk pengembangan: hasil dihitung dari data contoh, bukan data asli.
            </Text>
          </View>
        )}

        {locations.status === 'loading' && (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
            <ActivityIndicator color={colors.primary} />
            <Text style={s.muted}>Memuat daftar gedung kampus, bisa sampai 30 detik.</Text>
          </View>
        )}
        {locations.status === 'error' && (
          <View style={{ gap: 6 }}>
            <FormError message={`Daftar lokasi kampus gagal dimuat: ${locations.message}`} />
            <Button title="Coba Lagi" variant="outline" onPress={loadLocations} />
          </View>
        )}

        {locations.status === 'ok' && (
          <>
            <FormError message={formError} />
            <LocationSelect label="Berangkat Dari" locations={locations.list} value={form.origin} onChange={set('origin')} error={errors.origin} />
            <LocationSelect label="Kelas Di" locations={locations.list} value={form.destination} onChange={set('destination')} error={errors.destination} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="Siap Berangkat" value={form.readyTime} onChangeText={set('readyTime')} placeholder="11:40" keyboardType="numbers-and-punctuation" error={errors.readyTime} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Kelas Mulai" value={form.classStart} onChangeText={set('classStart')} placeholder="12:30" keyboardType="numbers-and-punctuation" error={errors.classStart} />
              </View>
            </View>
            <Field label="Tiba Lebih Awal (Menit)" value={form.buffer} onChangeText={set('buffer')} keyboardType="number-pad" error={errors.buffer} />
            <Chips label="Cara Makan" options={MODES} value={form.mode} onChange={set('mode')} error={errors.mode} />
            {form.mode === 'dine_in' && (
              <Field label="Lama Makan (Menit)" value={form.duration} onChangeText={set('duration')} keyboardType="number-pad" error={errors.duration} />
            )}
            <Button title="Cari Tempat Makan" onPress={submit} loading={loading} />
          </>
        )}

        {result && (
          <View style={{ gap: 10, marginTop: 8 }}>
            <Text style={s.h2}>{result.success ? `${result.recommendations.length} Tempat Makan Masih Keburu` : 'Tidak Ada yang Keburu'}</Text>
            {!result.success && <Empty text="Coba berangkat lebih awal, pilih bungkus, atau kurangi lama makan." />}
            {result.recommendations.map((r, i) => (
              <Card key={r.restaurant_id}>
                <View style={s.row}>
                  <Text style={[s.h2, { flex: 1 }]}>{r.restaurant_name}</Text>
                  <Badge label={i === 0 ? 'Paling Longgar' : `Sisa ${r.remaining_minutes} Menit`} tone={i === 0 ? 'success' : 'default'} />
                </View>
                <Text style={s.body}>
                  Jalan {r.travel_to_restaurant_minutes} menit, antre {r.waiting_minutes} menit
                  {r.meal_duration_minutes ? `, makan ${r.meal_duration_minutes} menit` : ''}, ke kelas {r.travel_to_class_minutes} menit
                </Text>
                <Text style={s.muted}>
                  Tinggalkan tempat makan paling lambat {r.departure_deadline}, sisa waktu {r.remaining_minutes} menit.
                </Text>
              </Card>
            ))}
            {result.unavailable_reasons.length > 0 && (
              <Card>
                <Text style={s.h2}>Tidak Direkomendasikan</Text>
                {result.unavailable_reasons.slice(0, 5).map((reason) => (
                  <Text key={reason} style={s.muted}>• {reason}</Text>
                ))}
                {result.unavailable_reasons.length > 5 && (
                  <Text style={s.muted}>dan {result.unavailable_reasons.length - 5} tempat lain</Text>
                )}
              </Card>
            )}
            {result.notes.length > 0 && (
              <Card style={{ gap: 4 }}>
                <Text style={s.label}>Catatan Perhitungan</Text>
                {result.notes.map((n) => (
                  <Text key={n} style={s.muted}>• {n}</Text>
                ))}
              </Card>
            )}
            {result.attribution ? <Text style={[s.muted, { fontSize: 11 }]}>Data {result.attribution}</Text> : null}
            {result.mock ? <Text style={[s.muted, { fontSize: 11 }]}>Dihitung dari data contoh.</Text> : null}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
