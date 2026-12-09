import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { normalizePlate, validateRegister } from '../services/validators';
import { Button, Field, FormError, s } from '../components/ui';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', plateNumber: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    const e = validateRegister(form);
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setLoading(true);
    try {
      await signUp({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.plateNumber ? { plateNumber: normalizePlate(form.plateNumber) } : {}),
      });
    } catch (err) {
      // Tampilkan error validasi dari server per field kalau ada
      if (err.details) setErrors(err.details);
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={[s.subtitle, { fontSize: 14, lineHeight: 20, marginBottom: 8 }]}>Satu akun untuk cari slot, reservasi, dan bayar parkir.</Text>
        <FormError message={formError} />
        <Field label="Nama Lengkap" icon="person-outline" autoComplete="name" value={form.name} onChangeText={set('name')} error={errors.name} />
        <Field
          label="Email"
          icon="mail-outline"
          placeholder="nama@email.com"
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
          error={errors.email}
        />
        <Field label="Password (Min. 8 Karakter)" icon="lock-closed-outline" value={form.password} onChangeText={set('password')} secureTextEntry error={errors.password} />
        <Field label="Ulangi Password" icon="lock-closed-outline" value={form.confirm} onChangeText={set('confirm')} secureTextEntry error={errors.confirm} />
        <Field
          label="Plat Nomor Kendaraan (Opsional)"
          icon="car-outline"
          value={form.plateNumber}
          onChangeText={set('plateNumber')}
          autoCapitalize="characters"
          placeholder="D 1234 ABC"
          error={errors.plateNumber}
        />
        <Button title="Buat Akun" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
