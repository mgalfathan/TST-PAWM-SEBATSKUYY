// Komponen dan gaya dasar ParkirIn. Font Plus Jakarta Sans, warna teal + saffron di atas latar putih.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

export const colors = {
  primary: '#0E7C66',
  primaryDark: '#0A5C4C',
  primarySoft: '#D7F0E8',
  accent: '#F5B700',
  ink: '#13201C',
  text: '#13201C',
  muted: '#5B6660',
  subtle: '#46524C',
  border: '#D8E0DC',
  borderStrong: '#BAC5C0',
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  soft: '#F2F5F4',
  success: '#0E7C66',
  successSoft: '#D7F0E8',
  warning: '#B45309',
  warningSoft: '#FDF0C4',
  danger: '#C2410C',
  dangerSoft: '#FCDCCB',
  // Warna tambahan untuk pintasan dan aksen yang lebih ceria.
  sky: '#1D6FD1',
  skySoft: '#DCEAFB',
  coral: '#E0532B',
  coralSoft: '#FCE3D8',
  saffronDeep: '#8A6500',
  saffronSoft: '#FDF0C4',
};

// Gradient utama: teal gelap ke teal terang, dan versi malam untuk banner parkir aktif.
export const gradients = {
  brand: ['#063F35', '#0A6654', '#0C7360'],
  night: ['#13201C', '#0E3E34'],
  // Header Beranda: teal gelap di atas, memudar ke putih di bawah.
  headerFade: ['#063F35', '#0A6654', '#2B8571', '#79BCAD', '#CDE8E0', '#FFFFFF'],
};

const occupancy = {
  success: { label: 'Lega', tone: 'success', color: colors.success, background: colors.successSoft },
  warning: { label: 'Sedang', tone: 'warning', color: colors.warning, background: colors.warningSoft },
  danger: { label: 'Ramai', tone: 'danger', color: colors.danger, background: colors.dangerSoft },
};

export function occupancyStatus(rate) {
  if (rate >= 0.8) return occupancy.danger;
  if (rate >= 0.5) return occupancy.warning;
  return occupancy.success;
}

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export function occupancyColor(rate) {
  return occupancyStatus(rate).color;
}

export function occupancySoft(rate) {
  return occupancyStatus(rate).background;
}

// Kolom isian: latar abu lembut, garis teal saat aktif, ikon opsional, dan tombol lihat password.
export function Field({ label, error, icon, secureTextEntry, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  return (
    <View style={s.field}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.input, { flexDirection: 'row', alignItems: 'center', gap: 10, borderColor, backgroundColor: focused ? colors.surface : colors.soft }]}>
        {icon ? <Ionicons name={icon} size={18} color={focused ? colors.primary : colors.muted} /> : null}
        <TextInput
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={{ flex: 1, height: '100%', fontSize: 15, fontFamily: font.regular, color: colors.ink }}
          {...props}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan password' : 'Sembunyikan password'}
            hitSlop={12}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const btnVariants = {
  primary: { bg: colors.primary, fg: '#fff', border: colors.primary },
  dark: { bg: colors.ink, fg: '#fff', border: colors.ink },
  outline: { bg: colors.surface, fg: colors.ink, border: colors.borderStrong },
  danger: { bg: colors.surface, fg: colors.danger, border: '#F6C7AE' },
  soft: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
  accent: { bg: colors.accent, fg: colors.ink, border: colors.accent },
};

// Animasi dibuat halus dan dimatikan kalau pengguna memilih "kurangi gerakan" di HP.
const NATIVE = Platform.OS !== 'web';
const easeOut = Easing.out(Easing.cubic);

// Nilai terakhir yang diketahui, supaya layar yang dibuka berikutnya tidak perlu menunggu jawaban HP dulu.
let knownReducedMotion = null;
export function reducedMotionKnown() {
  return knownReducedMotion;
}

export function useReducedMotion(initialValue = false) {
  const [reduced, setReduced] = useState(knownReducedMotion ?? initialValue);
  useEffect(() => {
    let alive = true;
    const update = (v) => {
      knownReducedMotion = !!v;
      if (alive) setReduced(!!v);
    };
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(update)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', update);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

// Pressable yang sedikit mengecil saat ditekan. containerStyle untuk tata letak (flex), style untuk tampilan.
export function PressableScale({ children, style, containerStyle, onPress, disabled, scaleTo = 0.97, ...rest }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value) =>
    Animated.timing(scale, { toValue: value, duration: value === 1 ? 180 : 90, easing: easeOut, useNativeDriver: NATIVE }).start();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      style={containerStyle}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({ title, onPress, loading, variant = 'primary', disabled, style, small }) {
  const v = btnVariants[variant] || btnVariants.primary;
  const off = loading || disabled;
  return (
    <PressableScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      containerStyle={style}
      style={[
        s.btn,
        small && { height: 40, borderRadius: 12, paddingHorizontal: 14 },
        { backgroundColor: v.bg, borderColor: v.border },
        disabled && { opacity: 0.45 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[s.btnText, small && { fontSize: 13 }, { color: v.fg }]}>{title}</Text>
      )}
    </PressableScale>
  );
}

// View tidak menerima style berupa fungsi, jadi kartu tanpa onPress tetap View biasa.
export function Card({ children, style, onPress, ...rest }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" scaleTo={0.985} style={[s.card, style]} {...rest}>
      {children}
    </PressableScale>
  );
}

const badgeTones = {
  default: [colors.primarySoft, colors.primary],
  success: [colors.successSoft, colors.success],
  warning: [colors.warningSoft, colors.warning],
  danger: [colors.dangerSoft, colors.danger],
  muted: ['#EEF2F0', colors.subtle],
  accent: [colors.accent, colors.ink],
};

export function Badge({ label, tone = 'default' }) {
  const [bg, fg] = badgeTones[tone] || badgeTones.default;
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Chip({ label, active, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[s.chip, active ? { backgroundColor: colors.ink, borderColor: colors.ink } : null]}
    >
      <Text style={[s.chipText, active ? { color: '#fff', fontFamily: font.semibold } : null]}>{label}</Text>
    </Pressable>
  );
}

// Bar terisi dari kosong saat pertama tampil, lalu bergeser pelan kalau nilainya berubah.
export function Bar({ value, color, height = 6, track = '#E6ECE9', delay = 0 }) {
  const target = Math.max(0, Math.min(1, value || 0));
  const reduced = useReducedMotion(false);
  const anim = useRef(new Animated.Value(knownReducedMotion ? target : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (reduced) {
      anim.setValue(target);
      return undefined;
    }
    const intro = first.current;
    first.current = false;
    const animation = Animated.timing(anim, {
      toValue: target,
      delay: intro ? delay : 0,
      duration: intro ? 800 : 320,
      easing: easeOut,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [target, reduced, anim, delay]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={{ height, backgroundColor: track, borderRadius: height / 2, overflow: 'hidden' }}
    >
      <Animated.View style={{ height, width, borderRadius: height / 2, backgroundColor: color || colors.primary }} />
    </View>
  );
}

// Angka yang menghitung naik dari 0 ke nilai sebenarnya. Pembaca layar langsung mendapat nilai akhir.
export function CountUp({ value, style, duration = 800, delay = 0 }) {
  const target = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
  const reduced = useReducedMotion(false);
  const [shown, setShown] = useState(knownReducedMotion ? target : 0);
  const anim = useRef(new Animated.Value(0)).current;
  const from = useRef(0);
  useEffect(() => {
    if (reduced || target === from.current) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    anim.setValue(from.current);
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    const animation = Animated.timing(anim, { toValue: target, delay, duration, easing: easeOut, useNativeDriver: false });
    animation.start(() => {
      from.current = target;
      setShown(target);
    });
    return () => {
      animation.stop();
      anim.removeListener(id);
      from.current = target;
    };
  }, [target, reduced, anim, delay, duration]);
  return <Text style={style} accessibilityLabel={String(target)}>{shown}</Text>;
}

// Muncul dengan pantulan kecil (skala + pudar). Dipakai untuk ubin pintasan, petak slot, dan centang sukses.
export function Pop({ children, style, delay = 0, from = 0.6, ...rest }) {
  const reduced = useReducedMotion(false);
  const progress = useRef(new Animated.Value(knownReducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }
    const animation = Animated.spring(progress, { toValue: 1, delay, friction: 6, tension: 120, useNativeDriver: NATIVE });
    animation.start();
    return () => animation.stop();
  }, [reduced, progress, delay]);
  return (
    <Animated.View
      {...rest}
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// Centang sukses: lingkaran meletup lalu cincin memudar keluar sekali.
export function SuccessBurst({ color = colors.success, size = 28 }) {
  const reduced = useReducedMotion(false);
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return undefined;
    const animation = Animated.timing(ring, { toValue: 1, delay: 120, duration: 700, easing: easeOut, useNativeDriver: NATIVE });
    animation.start();
    return () => animation.stop();
  }, [reduced, ring]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {reduced ? null : (
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: color,
            opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.2] }) }],
          }}
        />
      )}
      <Pop from={0.2}>
        <Ionicons name="checkmark-circle" size={size} color={color} accessible={false} />
      </Pop>
    </View>
  );
}

// Motif ParkirIn: marka petak parkir dilihat dari atas. Petak berbentuk U dengan nomor slot dicat
// di mulut petak, satu petak bertanda P (kosong), lalu garis jalur putus-putus di bawahnya.
// Dipasang samar di pojok kanan atas permukaan berwarna. Induknya harus overflow: 'hidden'.
export function ParkingMarks({ color = 'rgba(255,255,255,0.14)', labels = ['A01', 'A02', 'A03', 'A04'], free = 2, highlightColor, bay = 48, depth = 78, line = 3, right = -10, top = -8, lane = true, showLabels = true, arrive = false }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', right, top, alignItems: 'flex-end' }}
    >
      <View style={{ flexDirection: 'row', borderBottomWidth: 0 }}>
        {labels.map((label, i) => (
          <View
            key={label}
            style={{
              width: bay,
              height: depth,
              borderLeftWidth: line,
              borderRightWidth: i === labels.length - 1 ? line : 0,
              borderTopWidth: line,
              borderColor: color,
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingBottom: 8,
              gap: 6,
            }}
          >
            {i === free ? (
              arrive ? (
                <ArrivingCar distance={depth + 24} color={highlightColor || color} />
              ) : (
                <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: line - 1, borderColor: highlightColor || color, backgroundColor: highlightColor, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.extrabold, fontSize: 11, color: highlightColor ? colors.ink : color }}>P</Text>
                </View>
              )
            ) : null}
            {showLabels ? <Text style={{ fontFamily: font.extrabold, fontSize: 11, letterSpacing: 0.5, color }}>{label}</Text> : null}
          </View>
        ))}
      </View>
      {lane ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {labels.map((label) => (
            <View key={label} style={{ width: bay - 10, height: line, borderRadius: line, backgroundColor: color }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// Mobil masuk ke petak kosong dari jalur di bawahnya, lalu tanda P meletup di atasnya. Main sekali.
function ArrivingCar({ distance, color }) {
  const reduced = useReducedMotion(false);
  const drive = useRef(new Animated.Value(knownReducedMotion ? 1 : 0)).current;
  const badge = useRef(new Animated.Value(knownReducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      drive.setValue(1);
      badge.setValue(1);
      return undefined;
    }
    const animation = Animated.sequence([
      Animated.timing(drive, { toValue: 1, delay: 350, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      Animated.spring(badge, { toValue: 1, friction: 5, tension: 140, useNativeDriver: NATIVE }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [reduced, drive, badge]);
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      <Animated.View
        style={{
          width: 18,
          height: 18,
          borderRadius: 5,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: badge.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
          transform: [{ scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
        }}
      >
        <Text style={{ fontFamily: font.extrabold, fontSize: 10, color: colors.ink }}>P</Text>
      </Animated.View>
      <Animated.View
        style={{
          opacity: drive.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: drive.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        }}
      >
        <Ionicons name="car-sport" size={22} color={color} />
      </Animated.View>
    </View>
  );
}

// Titik "live" berdenyut, dipakai di banner parkir yang sedang berjalan.
export function LiveDot({ color = colors.accent, size = 8 }) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return undefined;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: easeOut, useNativeDriver: NATIVE }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  const ring = {
    position: 'absolute',
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: color,
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
  };
  return (
    <View style={{ width: size * 2.6, height: size * 2.6, alignItems: 'center', justifyContent: 'center' }}>
      {reduced ? null : <Animated.View style={ring} />}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

// Kotak ikon kecil untuk baris info (udara, makan, dll).
export function IconTile({ name, tone = 'default' }) {
  const [bg, fg] = badgeTones[tone] || badgeTones.default;
  return (
    <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={20} color={fg} />
    </View>
  );
}

export function InfoRow({ icon, tone, title, subtitle, onPress, right }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      <IconTile name={icon} tone={tone} />
      <View style={{ flex: 1 }}>
        <Text style={s.bodyStrong}>{title}</Text>
        {subtitle ? <Text style={s.muted}>{subtitle}</Text> : null}
      </View>
      {right || (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null)}
    </Card>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[s.segmentItem, active && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong }]}
          >
            <Text style={[s.segmentText, active && { color: colors.ink, fontFamily: font.bold }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stat({ label, value, color }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.soft, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Text style={[s.muted, { fontSize: 11 }]}>{label}</Text>
      <Text style={[s.statValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

// Lembar dari bawah layar.
export function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(19,32,28,0.55)' }} onPress={onClose} accessibilityLabel="Tutup" />
      <View style={s.sheet}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, alignSelf: 'center' }} />
        <View style={s.row}>
          <Text style={s.h1}>{title}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color={colors.muted} />
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

export function SectionTitle({ title, right }) {
  return (
    <View style={[s.row, { alignItems: 'baseline', marginTop: 4 }]}>
      <Text style={s.h2}>{title}</Text>
      {right ? <Text style={s.muted}>{right}</Text> : null}
    </View>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return <Text style={[s.error, { marginBottom: 12, fontSize: 14 }]}>{message}</Text>;
}

export function Empty({ text }) {
  return <Text style={s.empty}>{text}</Text>;
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  display: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink, letterSpacing: -0.3 },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, letterSpacing: -0.3 },
  h1: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink },
  h2: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
  subtitle: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
  body: { fontFamily: font.regular, fontSize: 14, color: colors.ink },
  bodyStrong: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  muted: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
  statValue: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  field: { marginBottom: 12 },
  label: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.soft,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  error: { fontFamily: font.medium, color: colors.danger, fontSize: 12, marginTop: 4 },
  btn: { height: 50, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: font.bold, fontSize: 15 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontFamily: font.bold, fontSize: 12 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, justifyContent: 'center' },
  chipText: { fontFamily: font.medium, fontSize: 13, color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.soft, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: colors.border },
  segmentItem: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: font.medium, fontSize: 14, color: colors.subtle },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingTop: 10, paddingBottom: 32, gap: 14 },
  empty: { fontFamily: font.regular, textAlign: 'center', color: colors.muted, marginTop: 24 },
});
