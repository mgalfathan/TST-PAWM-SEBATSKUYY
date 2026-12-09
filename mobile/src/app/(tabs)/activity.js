// Aktivitas: sesi dan reservasi yang berjalan, riwayat per tanggal, pembayaran lewat lembar bawah.
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import ApiService from '../../services/ApiService';
import { rupiah } from '../../services/validators';
import { clockDuration, dateLabel, estimateCost, humanMinutes, monthLabel, slotLabel, timeOf, useNow } from '../../services/format';
import PaySheet from '../../components/PaySheet';
import Reveal from '../../components/Reveal';
import { Badge, Bar, Button, Card, Empty, FormError, LiveDot, Segmented, Stat, SuccessBurst, colors, font, gradients, s } from '../../components/ui';

const HOLD_MS = 15 * 60000;
const statusBadge = {
  paid: ['Lunas', 'success'],
  ended: ['Belum Bayar', 'warning'],
  used: ['Dipakai', 'success'],
  cancelled: ['Dibatalkan', 'muted'],
  expired: ['Kedaluwarsa', 'muted'],
};

// Sesi aktif memakai gaya gelap yang sama dengan banner di Beranda.
function ActiveSession({ session, zoneName, busy, onEnd }) {
  const now = useNow(1000);
  const est = estimateCost(session.startedAt, session.tariffPerHour, now);
  const tile = { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 };
  return (
    <LinearGradient colors={gradients.night} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 16, gap: 14, overflow: 'hidden' }}>
      <View style={s.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <LiveDot />
          <Text style={{ fontFamily: font.bold, fontSize: 13, color: colors.accent }}>Sesi Parkir Aktif</Text>
        </View>
        <View style={{ borderWidth: 1, borderColor: '#3A4843', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 12, color: '#E5EAE8', letterSpacing: 0.5 }}>{session.plateNumber}</Text>
        </View>
      </View>
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 17, color: '#fff' }}>{zoneName}, slot {slotLabel(session.slotCode)}</Text>
        <Text style={{ fontFamily: font.regular, fontSize: 12, color: '#B9C2BE' }}>
          Mulai {timeOf(session.startedAt)}, tarif terkunci {rupiah(session.tariffPerHour)}/jam
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={tile}>
          <Text style={{ fontFamily: font.regular, fontSize: 11, color: '#B9C2BE' }}>Durasi</Text>
          <Text style={{ fontFamily: font.extrabold, fontSize: 22, color: '#fff', fontVariant: ['tabular-nums'] }}>
            {clockDuration(now - new Date(session.startedAt).getTime())}
          </Text>
        </View>
        <View style={tile}>
          <Text style={{ fontFamily: font.regular, fontSize: 11, color: '#B9C2BE' }}>Estimasi Biaya</Text>
          <Text style={{ fontFamily: font.extrabold, fontSize: 22, color: colors.accent, fontVariant: ['tabular-nums'] }}>{rupiah(est.amount)}</Text>
        </View>
      </View>
      {est.nextHourIn <= 60 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="time-outline" size={14} color="#FFD45C" />
          <Text style={{ fontFamily: font.medium, fontSize: 12, color: '#FFD45C' }}>
            Masuk jam ke-{est.hours + 1} dalam {est.nextHourIn} menit (+{rupiah(session.tariffPerHour)})
          </Text>
        </View>
      )}
      <Button title="Akhiri Parkir & Bayar" variant="accent" loading={busy} onPress={onEnd} />
    </LinearGradient>
  );
}

function ActiveReservation({ reservation, zoneName, busy, onCancel, onArrive }) {
  const now = useNow(1000);
  const left = new Date(reservation.expiresAt).getTime() - now;
  return (
    <Card style={{ gap: 10 }}>
      <View style={s.row}>
        <Badge label={`Reservasi, Sisa ${clockDuration(left).slice(3)}`} tone="warning" />
        <Text style={s.muted}>{reservation.plateNumber}</Text>
      </View>
      <View>
        <Text style={s.h2}>{zoneName}</Text>
        <Text style={s.bodyStrong}>Slot {slotLabel(reservation.slotCode)}</Text>
        <Text style={s.muted}>Ditahan sampai {timeOf(reservation.expiresAt)}, {rupiah(reservation.tariffPerHour)}/jam</Text>
      </View>
      <Bar value={left / HOLD_MS} color={colors.warning} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Batalkan" variant="danger" style={{ flex: 1 }} onPress={onCancel} />
        <Button title="Sudah Sampai" style={{ flex: 1 }} loading={busy} onPress={onArrive} />
      </View>
    </Card>
  );
}

function HistoryItem({ item, zoneName, onPay }) {
  const isSession = item.kind === 'session';
  const [label, tone] = statusBadge[item.status] || [item.status, 'muted'];
  return (
    <Card style={{ gap: 6 }}>
      <View style={[s.row, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.bodyStrong}>{zoneName}</Text>
          <Text style={s.muted}>
            {isSession
              ? `${timeOf(item.startedAt)} – ${item.endedAt ? timeOf(item.endedAt) : '-'}, ${humanMinutes(item.durationMinutes || 0)}, ${item.plateNumber}`
              : `Reservasi ${timeOf(item.createdAt)}, slot ${slotLabel(item.slotCode)}, ${item.plateNumber}`}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          {isSession && item.amount != null ? <Text style={s.bodyStrong}>{rupiah(item.amount)}</Text> : null}
          <Badge label={label} tone={tone} />
        </View>
      </View>
      {isSession && item.status === 'ended' && <Button title="Bayar Sekarang" small onPress={() => onPay(item)} />}
    </Card>
  );
}

export default function ActivityScreen() {
  const [tab, setTab] = useState('running');
  const [zones, setZones] = useState({});
  const [reservations, setReservations] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(null);
  const [paying, setPaying] = useState(null);
  const [paymentNotice, setPaymentNotice] = useState(null);
  const [error, setError] = useState('');

  // Spinner hanya untuk muat pertama dan tarik-untuk-refresh. Saat halaman dibuka lagi, data diperbarui diam-diam.
  const loaded = useRef(false);
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!(quiet && loaded.current)) setLoading(true);
    setError('');
    try {
      const [r, sess, z] = await Promise.all([ApiService.myReservations(), ApiService.mySessions(), ApiService.getZones()]);
      setReservations(r.data);
      setSessions(sess.data);
      setZones(Object.fromEntries(z.data.map((x) => [x.id, x.name])));
    } catch (e) {
      setError(e.message);
    } finally {
      loaded.current = true;
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load({ quiet: true });
    }, [load]),
  );

  async function run(id, fn) {
    setBusy(id);
    try {
      const result = await fn();
      await load({ quiet: true });
      return result;
    } catch (e) {
      Alert.alert('Gagal', e.message);
      return null;
    } finally {
      setBusy(null);
    }
  }

  const endAndPay = async (session) => {
    const res = await run(session.id, () => ApiService.endSession(session.id));
    if (res?.session) setPaying(res.session);
  };

  const pay = async (session, method) => {
    await ApiService.paySession(session.id, method);
    setPaying(null);
    setPaymentNotice(session.id);
    setTab('history');
    await load({ quiet: true });
  };

  const cancel = (r) =>
    Alert.alert('Batalkan reservasi?', `Slot ${slotLabel(r.slotCode)} akan dilepas untuk pengendara lain.`, [
      { text: 'Tidak', style: 'cancel' },
      { text: 'Batalkan', style: 'destructive', onPress: () => run(r.id, () => ApiService.cancelReservation(r.id)) },
    ]);

  const activeSessions = sessions.filter((x) => x.status === 'active');
  const unpaid = sessions.filter((x) => x.status === 'ended');
  const activeReservations = reservations.filter((x) => x.status === 'active');
  const runningCount = activeSessions.length + activeReservations.length + unpaid.length;

  const { groups, monthTotal, monthCount, avgMinutes } = useMemo(() => {
    const items = [
      ...sessions.filter((x) => x.status === 'paid' || x.status === 'ended').map((x) => ({ ...x, kind: 'session', at: x.startedAt })),
      ...reservations.filter((x) => ['cancelled', 'expired'].includes(x.status)).map((x) => ({ ...x, kind: 'reservation', at: x.createdAt })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    const byDate = [];
    for (const it of items) {
      const label = dateLabel(it.at);
      let g = byDate.find((x) => x.label === label);
      if (!g) byDate.push((g = { label, items: [] }));
      g.items.push(it);
    }
    const now = new Date();
    const month = sessions.filter((x) => x.status === 'paid' && new Date(x.startedAt).getMonth() === now.getMonth() && new Date(x.startedAt).getFullYear() === now.getFullYear());
    const total = month.reduce((sum, x) => sum + (x.amount || 0), 0);
    const avg = month.length ? Math.round(month.reduce((sum, x) => sum + (x.durationMinutes || 0), 0) / month.length) : 0;
    return { groups: byDate, monthTotal: total, monthCount: month.length, avgMinutes: avg };
  }, [sessions, reservations]);

  return (
    <SafeAreaView edges={['top']} style={s.screen}>
      <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load()} tintColor={colors.primary} />}>
        {tab === 'history' && paymentNotice ? (
          <Reveal key={paymentNotice}>
            <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 12, backgroundColor: colors.successSoft }}>
              <SuccessBurst />
              <Text style={s.bodyStrong}>Pembayaran Berhasil</Text>
            </View>
          </Reveal>
        ) : null}
        <Text style={s.title}>Aktivitas</Text>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'running', label: runningCount ? `Berjalan (${runningCount})` : 'Berjalan' },
            { value: 'history', label: 'Riwayat' },
          ]}
        />
        <FormError message={error} />

        {tab === 'running' && (
          <>
            {runningCount === 0 && !loading && <Empty text="Tidak ada parkir atau reservasi yang berjalan." />}
            {activeSessions.map((x) => (
              <ActiveSession key={x.id} session={x} zoneName={zones[x.zoneId] || x.zoneId} busy={busy === x.id} onEnd={() => endAndPay(x)} />
            ))}
            {unpaid.map((x) => (
              <HistoryItem key={x.id} item={{ ...x, kind: 'session' }} zoneName={zones[x.zoneId] || x.zoneId} onPay={setPaying} />
            ))}
            {activeReservations.map((r) => (
              <ActiveReservation
                key={r.id}
                reservation={r}
                zoneName={zones[r.zoneId] || r.zoneId}
                busy={busy === r.id}
                onCancel={() => cancel(r)}
                onArrive={() => run(r.id, () => ApiService.startSession(r.zoneId, r.plateNumber))}
              />
            ))}
            <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.muted}>Pengeluaran Parkir {monthLabel()}</Text>
                <Text style={{ fontFamily: font.extrabold, fontSize: 18, color: colors.ink }}>{rupiah(monthTotal)}</Text>
              </View>
              <Text style={[s.muted, { textAlign: 'right' }]}>
                {monthCount} sesi{avgMinutes ? `\nrata-rata ${humanMinutes(avgMinutes)}` : ''}
              </Text>
            </Card>
          </>
        )}

        {tab === 'history' && (
          <>
            {groups.length === 0 && !loading && <Empty text="Belum ada riwayat parkir." />}
            {groups.map((g) => (
              <View key={g.label} style={{ gap: 10 }}>
                <Text style={[s.label, { marginBottom: 0, marginTop: 4 }]}>{g.label}</Text>
                {g.items.map((it) => (
                  <HistoryItem key={it.id} item={it} zoneName={zones[it.zoneId] || it.zoneId} onPay={setPaying} />
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <PaySheet session={paying} zoneName={paying ? zones[paying.zoneId] : ''} onClose={() => setPaying(null)} onPay={pay} />
    </SafeAreaView>
  );
}
