// Lembar pembayaran setelah parkir selesai: rincian biaya + pilihan QRIS / e-wallet.
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { rupiah } from '../services/validators';
import { humanMinutes, slotLabel, timeOf } from '../services/format';
import { Button, FormError, Sheet, colors, font, s } from './ui';

const METHODS = [
  { value: 'qris', title: 'QRIS', desc: 'Scan dari aplikasi bank atau e-wallet apa pun' },
  { value: 'ewallet', title: 'E-Wallet', desc: 'Bayar langsung dari saldo e-wallet' },
];

function Line({ label, value, strong }) {
  return (
    <View style={[s.row, { alignItems: 'flex-start' }]}>
      <Text style={strong ? s.bodyStrong : [s.body, { color: colors.muted }]}>{label}</Text>
      <Text style={[strong ? { fontFamily: font.extrabold, fontSize: 24, color: colors.ink } : s.bodyStrong, { flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

export default function PaySheet({ session, zoneName, onClose, onPay }) {
  const [method, setMethod] = useState('qris');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMethod('qris');
    setError('');
  }, [session?.id]);

  if (!session) return null;
  const hours = Math.ceil((session.durationMinutes || 1) / 60);

  async function pay() {
    setLoading(true);
    setError('');
    try {
      await onPay(session, method);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet visible={!!session} onClose={onClose} title="Parkir Selesai">
      <View style={{ backgroundColor: colors.soft, borderRadius: 14, padding: 14, gap: 8 }}>
        <Line label="Lokasi" value={`${zoneName || session.zoneId}, slot ${slotLabel(session.slotCode)}`} />
        <Line label="Kendaraan" value={session.plateNumber} />
        <Line label="Waktu" value={`${timeOf(session.startedAt)} – ${timeOf(session.endedAt)}`} />
        <Line label="Durasi" value={`${humanMinutes(session.durationMinutes)} → ${hours} jam`} />
        <Line label="Tarif Terkunci" value={`${rupiah(session.tariffPerHour)}/jam`} />
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <Line label="Total" value={rupiah(session.amount)} strong />
      </View>

      <Text style={s.h2}>Metode Pembayaran</Text>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {METHODS.map((m) => {
          const active = method === m.value;
          return (
            <Pressable
              key={m.value}
              onPress={() => setMethod(m.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderRadius: 14,
                padding: 14,
                borderWidth: active ? 2 : 1,
                borderColor: active ? colors.primary : colors.borderStrong,
                backgroundColor: active ? '#ECF8F3' : colors.surface,
              }}
            >
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: active ? colors.primary : colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                {active ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{m.title}</Text>
                <Text style={s.muted}>{m.desc}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.muted}>Durasi dibulatkan ke atas per jam. Slot langsung dilepas setelah kamu keluar.</Text>
      <FormError message={error} />
      <Button title={`Bayar ${rupiah(session.amount)}`} loading={loading} onPress={pay} />
    </Sheet>
  );
}
