import React, { ReactNode, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { addDays, formatDate, parseDate, toDateString, todayString } from '../domain/logic/dates';
import { parsePrice } from '../domain/logic/validation';
import { colors, font, radius } from '../theme';
import { Icon } from './icons';
import { Button, Field } from './ui';

/** モーダルの土台。外側タップで閉じる（onRequestClose が null なら閉じない） */
export function Dialog({
  visible,
  title,
  onRequestClose,
  children,
  actions,
}: {
  visible: boolean;
  title: string;
  onRequestClose: (() => void) | null;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onRequestClose?.()}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={d.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => onRequestClose?.()} accessibilityLabel="閉じる" />
        <View style={d.box} accessibilityRole="alert">
          <Text style={d.title}>{title}</Text>
          {children ? <View style={{ marginTop: 10 }}>{children}</View> : null}
          {actions ? <View style={d.actions}>{actions}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** 確認ダイアログ（詳細仕様書 3.2） */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'キャンセル',
  destructive,
  onConfirm,
  onCancel,
  dismissable = true,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  dismissable?: boolean;
}) {
  return (
    <Dialog
      visible={visible}
      title={title}
      onRequestClose={dismissable ? onCancel : null}
      actions={
        <>
          <Button label={cancelLabel} kind="ghost" onPress={onCancel} />
          <Button label={confirmLabel} kind={destructive ? 'danger' : 'primary'} onPress={onConfirm} />
        </>
      }
    >
      {message ? <Text style={d.message}>{message}</Text> : null}
    </Dialog>
  );
}

export interface Option<T> {
  value: T;
  label: string;
  sub?: string | null;
}

/** 単一選択ダイアログ */
export function SelectDialog<T>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  extra,
}: {
  visible: boolean;
  title: string;
  options: Option<T>[];
  selected: T | null | undefined;
  onSelect: (v: T) => void;
  onClose: () => void;
  extra?: ReactNode;
}) {
  return (
    <Dialog visible={visible} title={title} onRequestClose={onClose} actions={<Button label="閉じる" kind="ghost" onPress={onClose} />}>
      {options.length === 0 ? <Text style={d.message}>選択肢がありません</Text> : null}
      <ScrollView style={{ maxHeight: 360 }}>
        {options.map((o, i) => {
          const active = o.value === selected;
          return (
            <Pressable
              key={i}
              onPress={() => onSelect(o.value)}
              style={({ pressed }) => [d.option, active && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <View style={[d.radio, active && { borderColor: colors.primary }]}>{active ? <View style={d.radioDot} /> : null}</View>
              <View style={{ flex: 1 }}>
                <Text style={d.optionText}>{o.label}</Text>
                {o.sub ? (
                  <Text style={d.optionSub} numberOfLines={1}>
                    {o.sub}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {extra ? <View style={d.extra}>{extra}</View> : null}
    </Dialog>
  );
}

/** テキスト1項目の入力ダイアログ */
export function PromptDialog({
  visible,
  title,
  label,
  initial = '',
  confirmLabel = '保存',
  multiline,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  label: string;
  initial?: string;
  confirmLabel?: string;
  multiline?: boolean;
  onConfirm: (text: string) => void;
  onCancel: () => void;
}) {
  return visible ? (
    <PromptInner title={title} label={label} initial={initial} confirmLabel={confirmLabel} multiline={multiline} onConfirm={onConfirm} onCancel={onCancel} />
  ) : null;
}

function PromptInner(p: { title: string; label: string; initial: string; confirmLabel: string; multiline?: boolean; onConfirm: (t: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(p.initial);
  return (
    <Dialog
      visible
      title={p.title}
      onRequestClose={p.onCancel}
      actions={
        <>
          <Button label="キャンセル" kind="ghost" onPress={p.onCancel} />
          <Button label={p.confirmLabel} onPress={() => p.onConfirm(text)} />
        </>
      }
    >
      <Field label={p.label} value={text} onChangeText={setText} multiline={p.multiline} />
    </Dialog>
  );
}

/** 購入済みにする確認（金額は任意：仕様書 13） */
export function PurchaseDialog({ productName, onConfirm, onCancel }: { productName: string | null; onConfirm: (price: number | null) => void; onCancel: () => void }) {
  return productName != null ? <PurchaseInner productName={productName} onConfirm={onConfirm} onCancel={onCancel} /> : null;
}

function PurchaseInner({ productName, onConfirm, onCancel }: { productName: string; onConfirm: (price: number | null) => void; onCancel: () => void }) {
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      visible
      title="購入済みにしますか？"
      onRequestClose={onCancel}
      actions={
        <>
          <Button label="キャンセル" kind="ghost" onPress={onCancel} />
          <Button
            label="購入済みにする"
            onPress={() => {
              const r = parsePrice(price);
              if (r.error) setError(r.error);
              else onConfirm(r.value);
            }}
          />
        </>
      }
    >
      <Text style={[d.message, { marginBottom: 12 }]}>「{productName}」を購入済みにして、購入履歴に保存します。</Text>
      <Field label="金額（任意）" value={price} onChangeText={(t) => { setPrice(t); setError(null); }} keyboardType="number-pad" suffix="円" error={error} />
    </Dialog>
  );
}

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** 日付選択（Web・iOS・Android で同じ見た目のカレンダー） */
export function DateDialog({ visible, title, value, onSelect, onCancel }: { visible: boolean; title: string; value: string | null; onSelect: (d: string) => void; onCancel: () => void }) {
  return visible ? <DateInner title={title} value={value} onSelect={onSelect} onCancel={onCancel} /> : null;
}

function DateInner({ title, value, onSelect, onCancel }: { title: string; value: string | null; onSelect: (d: string) => void; onCancel: () => void }) {
  const today = todayString();
  const [month, setMonth] = useState(() => {
    const d = parseDate(value ?? today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const cells = useMemo(() => {
    const first = new Date(month);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <Dialog
      visible
      title={title}
      onRequestClose={onCancel}
      actions={
        <>
          <Button label="キャンセル" kind="ghost" onPress={onCancel} />
        </>
      }
    >
      <View style={d.quickRow}>
        {[
          ['今日', 0],
          ['明日', 1],
          ['3日後', 3],
          ['1週間後', 7],
        ].map(([l, n]) => (
          <Pressable key={l as string} onPress={() => onSelect(addDays(today, n as number))} style={({ pressed }) => [d.quick, pressed && { opacity: 0.6 }]}>
            <Text style={d.quickText}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={d.calHead}>
        <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel="前の月">
          <Icon name="back" size={20} />
        </Pressable>
        <Text style={d.calTitle}>
          {month.getFullYear()}年{month.getMonth() + 1}月
        </Text>
        <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityLabel="次の月">
          <Icon name="chevron" size={20} />
        </Pressable>
      </View>
      <View style={d.grid}>
        {WEEK.map((w, i) => (
          <Text key={w} style={[d.week, i === 0 && { color: colors.warn }]}>
            {w}
          </Text>
        ))}
        {cells.map((c) => {
          const ds = toDateString(c);
          const inMonth = c.getMonth() === month.getMonth();
          const sel = ds === value;
          const isToday = ds === today;
          return (
            <Pressable key={ds} onPress={() => onSelect(ds)} style={d.cell} accessibilityLabel={formatDate(ds)}>
              <View style={[d.day, isToday && { borderWidth: 1.5, borderColor: colors.primary }, sel && { backgroundColor: colors.primary }]}>
                <Text style={[d.dayText, !inMonth && { color: colors.faint }, sel && { color: '#fff', fontWeight: '800' }]}>{c.getDate()}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Dialog>
  );
}

const d = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 420, backgroundColor: colors.card, borderRadius: radius.l, padding: 20 },
  title: { fontSize: font.h2, fontWeight: '800', color: colors.ink },
  message: { fontSize: font.body, color: colors.ink, lineHeight: 22 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 18, flexWrap: 'wrap' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderRadius: radius.m },
  optionText: { fontSize: font.body, color: colors.ink },
  optionSub: { fontSize: font.tiny, color: colors.sub, marginTop: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  extra: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 8, paddingTop: 8, alignItems: 'flex-start' },
  quickRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 },
  quick: { backgroundColor: colors.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  quickText: { color: colors.primaryDark, fontWeight: '700', fontSize: font.small },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  calTitle: { fontSize: font.body, fontWeight: '800', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  week: { width: '14.28%', textAlign: 'center', fontSize: font.tiny, color: colors.sub, paddingVertical: 4 },
  cell: { width: '14.28%', alignItems: 'center', paddingVertical: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: font.body, color: colors.ink },
});
