// Form plat nomor dipakai di layar Reservasi dan Check-in.
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { normalizePlate, validatePlate } from '../services/validators';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Chip, Field, FormError, colors, font, gradients, s } from './ui';

export default function PlateForm({ zoneName, intro, submitLabel, onSubmit }) {
  const { user } = useAuth();
  const vehicles = user?.vehicles || [];
  const [plate, setPlate] = useState(vehicles[0] || '');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    const e = validatePlate(plate);
    setError(e || '');
    setFormError('');
    if (e) return;
    setLoading(true);
    try {
      await onSubmit(normalizePlate(plate));
    } catch (err) {
      if (err.details?.plateNumber) setError(err.details.plateNumber);
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 16, gap: 8, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="location" size={16} color={colors.accent} />
          <Text style={{ fontFamily: font.bold, fontSize: 17, color: '#fff', flex: 1 }}>{zoneName}</Text>
        </View>
        <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: '#E2F4EE' }}>{intro}</Text>
      </LinearGradient>
      <FormError message={formError} />
      <Field
        label="Plat Nomor Kendaraan"
        icon="car-outline"
        value={plate}
        onChangeText={setPlate}
        autoCapitalize="characters"
        placeholder="D 1234 ABC"
        error={error}
      />
      {vehicles.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: -4, marginBottom: 8 }}>
          {vehicles.map((v) => (
            <Chip key={v} label={v} active={normalizePlate(plate) === v} onPress={() => setPlate(v)} />
          ))}
        </View>
      )}
      <Button title={submitLabel} onPress={submit} loading={loading} />
    </ScrollView>
  );
}
