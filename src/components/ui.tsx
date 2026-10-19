import React from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View, ViewStyle } from 'react-native';
import { colors, radius, sideColor, sideSoft } from '../theme';

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <View style={{ marginTop: 20, marginBottom: 8 }}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function NumberField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  placeholder?: string;
  optional?: boolean;
  accent?: string;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>
        {props.label}
        {props.optional ? <Text style={styles.optional}>  任意</Text> : null}
      </Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={props.value}
          onChangeText={(t) => props.onChange(t.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder={props.placeholder ?? '0'}
          placeholderTextColor={colors.faint}
          selectionColor={props.accent}
          accessibilityLabel={props.label}
        />
        {props.suffix ? <Text style={styles.suffix}>{props.suffix}</Text> : null}
      </View>
    </View>
  );
}

export function TextField(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        style={[styles.input, styles.inputRowStandalone]}
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={colors.faint}
        maxLength={16}
        accessibilityLabel={props.label}
      />
    </View>
  );
}

export function Chips<T extends string | number>(props: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  accent?: string;
  small?: boolean;
}) {
  const accent = props.accent ?? colors.ink;
  return (
    <View style={styles.chips}>
      {props.options.map((o) => {
        const active = o.value === props.value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => props.onChange(o.value)}
            style={[
              styles.chip,
              props.small && styles.chipSmall,
              active && { backgroundColor: accent, borderColor: accent },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.chipText, props.small && { fontSize: 13 }, active && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SatisfactionPicker(props: { value?: number; onChange: (v?: number) => void; accent: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>
        満足度<Text style={styles.optional}>  任意・1〜10</Text>
      </Text>
      <View style={styles.satRow}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const active = props.value === n;
          return (
            <Pressable
              key={n}
              onPress={() => props.onChange(active ? undefined : n)}
              style={[styles.satDot, active && { backgroundColor: props.accent, borderColor: props.accent }]}
              accessibilityLabel={`満足度${n}`}
            >
              <Text style={[styles.satText, active && { color: '#fff' }]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SideCard(props: { side: 'A' | 'B'; title: string; children: React.ReactNode }) {
  return (
    <View style={[styles.card, styles.sideCard, { borderTopColor: sideColor(props.side) }]}>
      <View style={styles.sideHeader}>
        <View style={[styles.sideBadge, { backgroundColor: sideColor(props.side) }]}>
          <Text style={styles.sideBadgeText}>{props.side}</Text>
        </View>
        <Text style={[styles.sideTitle, { color: sideColor(props.side) }]} numberOfLines={1}>
          {props.title}
        </Text>
      </View>
      {props.children}
    </View>
  );
}

export function SideBadge({ side, label }: { side: 'A' | 'B' | 'tie'; label: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: sideSoft(side) }]}>
      <Text style={[styles.pillText, { color: sideColor(side) }]}>{label}</Text>
    </View>
  );
}

export function PrimaryButton(props: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }, props.disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
    >
      <Text style={styles.primaryText}>{props.label}</Text>
    </Pressable>
  );
}

export function GhostButton(props: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <Text style={styles.ghostText}>{props.label}</Text>
    </Pressable>
  );
}

export function ToggleRow(props: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.toggleLabel}>{props.label}</Text>
        {props.description ? <Text style={styles.hint}>{props.description}</Text> : null}
      </View>
      <Switch value={props.value} onValueChange={props.onChange} trackColor={{ true: colors.b, false: colors.line }} />
    </View>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <View style={styles.error} accessibilityRole="alert">
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.l,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sideCard: { borderTopWidth: 4, marginBottom: 12 },
  sideHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  sideBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  sideBadgeText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  sideTitle: { fontSize: 16, fontWeight: '700', flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  hint: { fontSize: 12, color: colors.sub, marginTop: 3, lineHeight: 17 },
  fieldWrap: { marginTop: 10 },
  fieldLabel: { fontSize: 13, color: colors.sub, marginBottom: 5, fontWeight: '600' },
  optional: { fontSize: 11, color: colors.faint, fontWeight: '400' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.field,
    borderRadius: radius.m,
    paddingHorizontal: 12,
  },
  inputRowStandalone: { backgroundColor: colors.field, borderRadius: radius.m, paddingHorizontal: 12 },
  input: { flex: 1, fontSize: 17, color: colors.ink, paddingVertical: 11, fontVariant: ['tabular-nums'], minWidth: 0 },
  suffix: { fontSize: 14, color: colors.sub, marginLeft: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 14, color: colors.ink, fontWeight: '600' },
  satRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
  satDot: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  satText: { fontSize: 12, color: colors.sub, fontWeight: '600' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '700' },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: radius.l,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: 1 },
  ghost: { paddingVertical: 8, paddingHorizontal: 4 },
  ghostText: { color: colors.sub, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  toggleLabel: { fontSize: 15, color: colors.ink, fontWeight: '600' },
  error: { backgroundColor: colors.errorSoft, borderRadius: radius.m, padding: 12, marginTop: 12 },
  errorText: { color: colors.error, fontSize: 14, fontWeight: '600' },
});
