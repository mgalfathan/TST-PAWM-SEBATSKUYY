// Masuk: satu fokus, judul di atas lalu langsung form.
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { validateLogin } from '../services/validators';
import { ParkingMarks, Button, Field, FormError, colors, font, s } from '../components/ui';


export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    const e = validateLogin(form);
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setLoading(true);
    try {
      await signIn(form.email, form.password);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Motif garis petak parkir di pojok kanan atas, memudar sebelum mencapai judul. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, width: '62%', height: 140, overflow: 'hidden' }}>
        <ParkingMarks color="#CFE7DF" labels={['A01', 'A02', 'A03', 'A04']} free={2} top={-6} right={-12} />
        <LinearGradient colors={['rgba(255,255,255,0)', '#FFFFFF']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 70 }} />
        <LinearGradient colors={['#FFFFFF', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 80 }} />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: 24, paddingTop: insets.top + 32, gap: 4 }}>
          <Image
            source={require('../../assets/icon.png')}
            accessibilityIgnoresInvertColors
            style={{ width: 48, height: 48, borderRadius: 14, marginBottom: 28 }}
          />
          <Text style={{ fontFamily: font.extrabold, fontSize: 28, lineHeight: 34, color: colors.ink, letterSpacing: -0.5 }}>Masuk ke ParkirIn</Text>
          <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.muted, marginBottom: 28 }}>
            Cari, pesan, dan bayar parkir di Bandung.
          </Text>
          <FormError message={formError} />
          <Field
            label="Email"
            icon="mail-outline"
            value={form.email}
            onChangeText={set('email')}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="nama@email.com"
            error={errors.email}
          />
          <Field
            label="Password"
            icon="lock-closed-outline"
            value={form.password}
            onChangeText={set('password')}
            secureTextEntry
            autoComplete="password"
            placeholder="Masukkan password"
            onSubmitEditing={submit}
            returnKeyType="go"
            error={errors.password}
          />
          <Button title="Masuk" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, marginTop: 16 }}>
            <Text style={[s.body, { color: colors.muted }]}>Belum punya akun?</Text>
            <Link href="/register" style={{ color: colors.primary, fontFamily: font.bold, fontSize: 14 }}>
              Daftar
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
