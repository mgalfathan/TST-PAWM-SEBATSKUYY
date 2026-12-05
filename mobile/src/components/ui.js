// Komponen dan gaya dasar ParkirIn. Font Plus Jakarta Sans, warna teal + saffron di atas krem.
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
  border: '#E7E3D8',
  borderStrong: '#D6D1C4',
  bg: '#F6F4EE',
  surface: '#FFFFFF',
  soft: '#F6F4EE',
  success: '#0E7C66',
  successSoft: '#D7F0E8',
  warning: '#B45309',
  warningSoft: '#FDF0C4',
  danger: '#C2410C',
  dangerSoft: '#FCDCCB',
};

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

// Warna okupansi: lega (teal), sedang (amber), ramai (oranye bata).
export function occupancyColor(rate) {
  if (rate >= 0.8) return colors.danger;
  if (rate >= 0.5) return colors.warning;
  return colors.success;
}

export function Field({ label, error, ...props }) {
  return (
    <View style={s.field}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        style={[s.input, error && { borderColor: colors.danger }]}
        {...props}
      />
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
};

export function Button({ title, onPress, loading, variant = 'primary', disabled, style, small }) {
  const v = btnVariants[variant] || btnVariants.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.btn,
        small && { height: 40, borderRadius: 12, paddingHorizontal: 14 },
        { backgroundColor: v.bg, borderColor: v.border },
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[s.btnText, small && { fontSize: 13 }, { color: v.fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

// View tidak menerima style berupa fungsi, jadi hanya Pressable yang memakai state pressed.
export function Card({ children, style, onPress }) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>
      {children}
    </Pressable>
  );
}

const badgeTones = {
  default: [colors.primarySoft, colors.primary],
  success: [colors.successSoft, colors.success],
  warning: [colors.warningSoft, colors.warning],
  danger: [colors.dangerSoft, colors.danger],
  muted: ['#EFECE4', colors.subtle],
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

export function Bar({ value, color, height = 6 }) {
  const pct = Math.max(0, Math.min(1, value || 0)) * 100;
  return (
    <View style={{ height, backgroundColor: colors.border, borderRadius: height / 2, overflow: 'hidden' }}>
      <View style={{ height, width: `${pct}%`, backgroundColor: color || colors.primary }} />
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
            style={[s.segmentItem, active && { backgroundColor: colors.surface }]}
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
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    fontFamily: font.regular,
    color: colors.ink,
  },
  error: { fontFamily: font.medium, color: colors.danger, fontSize: 12, marginTop: 4 },
  btn: { height: 50, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: font.bold, fontSize: 15 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontFamily: font.bold, fontSize: 12 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, justifyContent: 'center' },
  chipText: { fontFamily: font.medium, fontSize: 13, color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.border, borderRadius: 12, padding: 4 },
  segmentItem: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: font.medium, fontSize: 14, color: colors.subtle },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingTop: 10, paddingBottom: 32, gap: 14 },
  empty: { fontFamily: font.regular, textAlign: 'center', color: colors.muted, marginTop: 24 },
});
