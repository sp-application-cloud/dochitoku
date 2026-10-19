import { router } from 'expo-router';
import React, { ReactNode, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  KeyboardTypeOptions,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from '../theme';
import { Icon, IconName } from './icons';

/** 戻る：履歴がなければホームへ（Web で直接URLを開いた場合も戻れるように） */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * 二重タップ防止（MASTER_PROMPT §13）。
 * 実行後しばらくは同じボタンの再実行を無視する。
 * fn が false を返したとき（入力エラー等で何も保存しなかったとき）はすぐに解除する。
 */
export function useOnce(lockMs = 800) {
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return useCallback(
    (fn: () => boolean | void) => {
      if (locked.current) return;
      locked.current = true;
      let keep = true;
      try {
        keep = fn() !== false;
      } finally {
        if (keep) timer.current = setTimeout(() => (locked.current = false), lockMs);
        else locked.current = false;
      }
    },
    [lockMs],
  );
}

// ---------------- 画面の枠 ----------------

export function Header({
  title,
  subtitle,
  back = false,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 6 }]}>
      {back ? (
        <Pressable onPress={goBack} hitSlop={12} style={({ pressed }) => [s.backBtn, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel="戻る">
          <Icon name="back" size={22} weight="bold" />
          <Text style={s.backText}>戻る</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1, paddingLeft: back ? 2 : 16 }}>
        <Text style={s.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={s.headerSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={s.headerRight}>{right}</View>
    </View>
  );
}

export function HeaderButton({ icon, label, onPress, color = colors.ink }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [s.headerBtn, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

export function Screen({
  title,
  subtitle,
  back,
  right,
  children,
  footer,
  scroll = true,
  contentStyle,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={s.screen}>
      <Header title={title} subtitle={subtitle} back={back} right={right} />
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[{ paddingBottom: 32 }, contentStyle]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer ? <Footer>{footer}</Footer> : null}
    </View>
  );
}

export function Footer({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{children}</View>;
}

// ---------------- 部品 ----------------

type ButtonKind = 'primary' | 'outline' | 'danger' | 'ghost';

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  big,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? colors.warn : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [
        s.btn,
        big && s.btnBig,
        kind === 'primary' && { backgroundColor: colors.primary },
        kind === 'outline' && { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.card },
        kind === 'danger' && { borderWidth: 1.5, borderColor: colors.warn, backgroundColor: colors.card },
        kind === 'ghost' && { backgroundColor: 'transparent', paddingHorizontal: 8 },
        disabled && { opacity: 0.4 },
        pressed && !disabled && s.pressed,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={big ? 22 : 18} color={fg} weight="bold" /> : null}
      <Text style={[s.btnText, { color: fg }, big && { fontSize: 17 }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color = colors.primary }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        s.chip,
        selected ? { backgroundColor: color, borderColor: color } : null,
        pressed && s.pressed,
      ]}
    >
      <Text style={[s.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Tag({ label, color = colors.primary, soft }: { label: string; color?: string; soft?: string }) {
  return (
    <View style={[s.tag, { backgroundColor: soft ?? color + '1A' }]}>
      <Text style={[s.tagText, { color }]}>{label}</Text>
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && s.pressed]} accessibilityRole="button">
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionText}>{title}</Text>
      {right}
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  keyboardType,
  multiline,
  editable = true,
  suffix,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  error?: string | null;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  editable?: boolean;
  suffix?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.field, style]}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputWrap, !!error && { borderColor: colors.warn, borderWidth: 1.5 }, !editable && { backgroundColor: colors.bg }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          keyboardType={keyboardType}
          multiline={multiline}
          editable={editable}
          accessibilityLabel={label}
          style={[s.input, multiline && { minHeight: 64, textAlignVertical: 'top' }, !editable && { color: colors.sub }]}
        />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

/** タップで選択ダイアログを開く欄 */
export function SelectField({
  label,
  value,
  placeholder = '未設定',
  onPress,
  onClear,
  error,
  icon = 'down',
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  onPress: () => void;
  onClear?: () => void;
  error?: string | null;
  icon?: IconName;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputWrap, !!error && { borderColor: colors.warn, borderWidth: 1.5 }]}>
        <Pressable onPress={onPress} style={({ pressed }) => [s.selectPress, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={label}>
          <Text style={[s.input, { paddingVertical: 12 }, !value && { color: colors.faint }]} numberOfLines={1}>
            {value ?? placeholder}
          </Text>
          <Icon name={icon} size={18} color={colors.sub} />
        </Pressable>
        {value && onClear ? (
          <Pressable onPress={onClear} hitSlop={8} style={s.clearBtn} accessibilityRole="button" accessibilityLabel={`${label}をクリア`}>
            <Icon name="close" size={16} color={colors.sub} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyText}>{message}</Text>
      {action}
    </View>
  );
}

export function ErrorBox({ message, onRetry, children }: { message: string; onRetry?: () => void; children?: ReactNode }) {
  return (
    <View style={s.errorBox}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="warning" size={18} color={colors.warn} />
        <Text style={{ flex: 1, color: colors.warn, fontSize: font.small }}>{message}</Text>
        {onRetry ? <Button label="再試行" kind="ghost" onPress={onRetry} /> : null}
      </View>
      {children}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

export function Fab({ label, icon = 'plus', onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.fab, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={20} color="#fff" weight="bold" />
      <Text style={s.fabText}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingBottom: 8,
    paddingRight: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    minHeight: 52,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 6, paddingVertical: 6 },
  backText: { fontSize: 15, color: colors.ink, fontWeight: '600' },
  headerTitle: { fontSize: font.title - 2, fontWeight: '800', color: colors.ink },
  headerSub: { fontSize: font.small, color: colors.sub, marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  headerBtn: { padding: 8 },
  footer: { backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.m,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  btnBig: { paddingVertical: 16, borderRadius: radius.l },
  btnText: { fontSize: font.body, fontWeight: '700' },
  chipRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipText: { fontSize: font.small, color: colors.ink, fontWeight: '600' },
  tag: { borderRadius: radius.s, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  tagText: { fontSize: font.tiny, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.l,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  section: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  sectionText: { flex: 1, fontSize: font.h2, fontWeight: '800', color: colors.ink },
  field: { marginBottom: 14 },
  label: { fontSize: font.small, color: colors.sub, fontWeight: '700', marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.m,
  },
  input: { flex: 1, fontSize: 16, color: colors.ink, paddingHorizontal: 12, paddingVertical: 11 },
  suffix: { paddingRight: 12, color: colors.sub, fontSize: font.body },
  selectPress: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingRight: 12 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 10, borderLeftWidth: 1, borderLeftColor: colors.line },
  error: { color: colors.warn, fontSize: font.small, marginTop: 4 },
  empty: { alignItems: 'center', padding: 32, gap: 16 },
  emptyText: { color: colors.sub, fontSize: font.body, textAlign: 'center', lineHeight: 22 },
  errorBox: { backgroundColor: colors.warnSoft, borderRadius: radius.m, padding: 12, margin: 16 },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  fabText: { color: '#fff', fontWeight: '800', fontSize: font.body },
});
