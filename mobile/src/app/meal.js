// Parkir & Makan: integrasi Dine-N-Dash.
// Setelah parkir di dekat kampus, cari warung yang masih keburu sebelum kelas mulai.
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import ApiService from '../services/ApiService';
import { nowRounded, validateMealForm } from '../services/validators';
import { Badge, Button, Card, Empty, Field, FormError, colors, s } from '../components/ui';

function Chips({ label, options, value, onChange, error }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === o.value }}
            style={[s.badge, { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: value === o.value ? colors.primary : colors.primarySoft }]}
          >
            <Text style={[s.badgeText, { fontSize: 13, color: value === o.value ? '#fff' : colors.primary }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const MODES = [
  { value: 'dine_in', label: 'Makan di tempat' },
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
        ready_time: form.readyTime,
        class_start: form.classStart,
        buffer_minutes: Number(form.buffer),
        meal_mode: form.mode,
        meal_duration_minutes: Number(form.duration),
      });
      setResult(r);
    } catch (err) {
      setFormError(`Dine-N-Dash belum bisa dihubungi: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const locOptions = locations.list.map((l) => ({ value: l.name, label: l.name }));

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={s.muted}>Parkir di</Text>
          <Text style={s.h2}>{zoneName || 'Jl. Ganesha (ITB)'}</Text>
          <Text style={s.muted}>Rekomendasi dihitung oleh Dine-N-Dash: waktu jalan, antre, makan, sampai tiba di kelas.</Text>
        </Card>

        {locations.mock && (
          <View style={{ backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10 }}>
            <Text style={[s.body, { color: colors.warning }]}>
              Mode contoh: API Dine-N-Dash belum online, jadi hasil dihitung dari data contoh mereka.
            </Text>
          </View>
        )}

        {locations.status === 'loading' && <ActivityIndicator color={colors.primary} />}
        {locations.status === 'error' && (
          <View style={{ gap: 6 }}>
            <FormError message={`Daftar lokasi kampus gagal dimuat: ${locations.message}`} />
            <Button title="Coba lagi" variant="outline" onPress={loadLocations} />
          </View>
        )}

        {locations.status === 'ok' && (
          <>
            <FormError message={formError} />
            <Chips label="Berangkat dari" options={locOptions} value={form.origin} onChange={set('origin')} error={errors.origin} />
            <Chips label="Kelas di" options={locOptions} value={form.destination} onChange={set('destination')} error={errors.destination} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="Siap berangkat" value={form.readyTime} onChangeText={set('readyTime')} placeholder="11:40" keyboardType="numbers-and-punctuation" error={errors.readyTime} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Kelas mulai" value={form.classStart} onChangeText={set('classStart')} placeholder="12:30" keyboardType="numbers-and-punctuation" error={errors.classStart} />
              </View>
            </View>
            <Field label="Mau tiba lebih awal (menit)" value={form.buffer} onChangeText={set('buffer')} keyboardType="number-pad" error={errors.buffer} />
            <Chips label="Cara makan" options={MODES} value={form.mode} onChange={set('mode')} error={errors.mode} />
            {form.mode === 'dine_in' && (
              <Field label="Lama makan (menit)" value={form.duration} onChangeText={set('duration')} keyboardType="number-pad" error={errors.duration} />
            )}
            <Button title="Cari warung" onPress={submit} loading={loading} />
          </>
        )}

        {result && (
          <View style={{ gap: 10, marginTop: 8 }}>
            <Text style={s.h2}>{result.success ? `${result.recommendations.length} warung masih keburu` : 'Tidak ada warung yang keburu'}</Text>
            {!result.success && <Empty text="Coba berangkat lebih awal, pilih bungkus, atau kurangi lama makan." />}
            {result.recommendations.map((r, i) => (
              <Card key={r.restaurant_id}>
                <View style={s.row}>
                  <Text style={s.h2}>{r.restaurant_name}</Text>
                  <Badge label={i === 0 ? 'Paling longgar' : `Sisa ${r.remaining_minutes} mnt`} tone={i === 0 ? 'success' : 'default'} />
                </View>
                <Text style={s.body}>
                  Jalan {r.travel_to_restaurant_minutes} mnt · Antre {r.waiting_minutes} mnt
                  {r.meal_duration_minutes ? ` · Makan ${r.meal_duration_minutes} mnt` : ''} · Ke kelas {r.travel_to_class_minutes} mnt
                </Text>
                <Text style={s.muted}>
                  Tinggalkan warung paling lambat {r.departure_deadline}, sisa waktu {r.remaining_minutes} menit.
                </Text>
              </Card>
            ))}
            {result.unavailable_reasons.length > 0 && (
              <Card>
                <Text style={s.h2}>Tidak direkomendasikan</Text>
                {result.unavailable_reasons.map((reason) => (
                  <Text key={reason} style={s.muted}>• {reason}</Text>
                ))}
              </Card>
            )}
            <Text style={[s.muted, { fontSize: 11 }]}>Sumber: Dine-N-Dash{result.mock ? ' (data contoh)' : ''}</Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
