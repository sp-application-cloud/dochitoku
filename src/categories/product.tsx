import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { PRODUCT_UNITS, ProductComparisonCalculator, ProductUnit, num } from '../engine';
import { Chips, NumberField, SatisfactionPicker, SideCard, TextField, styles } from '../components/ui';
import { colors } from '../theme';
import { opt, req } from './parse';
import { CategoryDef, FormProps, patchSide } from './types';

interface Side {
  label: string;
  price: string;
  quantity: string;
  unit: ProductUnit;
  discount: string;
  point: string;
  satisfaction?: number;
}
interface State {
  a: Side;
  b: Side;
}

const empty = (label: string): Side => ({ label, price: '', quantity: '', unit: 'ml', discount: '', point: '' });

function SideForm({ side, v, set }: { side: 'A' | 'B'; v: Side; set: (p: Partial<Side>) => void }) {
  const accent = side === 'A' ? colors.a : colors.b;
  const [open, setOpen] = useState(!!(v.discount || v.point));
  return (
    <SideCard side={side} title={v.label || side}>
      <TextField label="名前" value={v.label} onChange={(t) => set({ label: t })} placeholder={`商品${side}`} />
      <NumberField label="価格" value={v.price} onChange={(t) => set({ price: t })} suffix="円" accent={accent} />
      <NumberField label="数量" value={v.quantity} onChange={(t) => set({ quantity: t })} suffix={v.unit} accent={accent} />
      <View style={{ marginTop: 8 }}>
        <Chips small options={PRODUCT_UNITS.map((u) => ({ value: u, label: u }))} value={v.unit} onChange={(u) => set({ unit: u })} accent={accent} />
      </View>
      <Pressable onPress={() => setOpen(!open)} style={{ marginTop: 12 }}>
        <Text style={[styles.fieldLabel, { color: accent }]}>{open ? '− 割引・ポイントを閉じる' : '＋ 割引・ポイントを入力'}</Text>
      </Pressable>
      {open && (
        <>
          <NumberField label="割引率" value={v.discount} onChange={(t) => set({ discount: t })} suffix="%OFF" optional accent={accent} quick={[10, 20, 30, 50]} quickUnit="%" />
          <NumberField label="ポイント還元率" value={v.point} onChange={(t) => set({ point: t })} suffix="%" optional accent={accent} quick={[1, 3, 5, 10]} />
        </>
      )}
      <SatisfactionPicker value={v.satisfaction} onChange={(n) => set({ satisfaction: n })} accent={accent} />
    </SideCard>
  );
}

function Form({ state, setState }: FormProps<State>) {
  // Aの単位を変えたとき、Bの数量がまだ空ならBの単位もそろえる（入力の手間を減らす）
  const onA = (p: Partial<Side>) =>
    setState((prev) => ({
      ...prev,
      a: { ...prev.a, ...p },
      b: p.unit && prev.b.quantity === '' ? { ...prev.b, unit: p.unit } : prev.b,
    }));
  return (
    <>
      <SideForm side="A" v={state.a} set={onA} />
      <SideForm side="B" v={state.b} set={patchSide(setState, 'b')} />
    </>
  );
}

const toInput = (s: Side, name: string) => ({
  label: s.label.trim() || name,
  price: req(s.price, `${name}の価格`),
  quantity: req(s.quantity, `${name}の数量`),
  unit: s.unit,
  discountPercent: opt(s.discount),
  pointPercent: opt(s.point),
  satisfaction: s.satisfaction,
});

export const productCategory: CategoryDef<State> = {
  id: 'product',
  title: '商品比較',
  icon: 'product',
  description: '容量・個数・割引・ポイントまで含めて単価で比べる',
  timeRelevant: false,
  initial: { a: empty(''), b: empty('') },
  sample: {
    a: { label: '500ml', price: '150', quantity: '500', unit: 'ml', discount: '', point: '' },
    b: { label: '2L', price: '198', quantity: '2', unit: 'L', discount: '', point: '' },
  },
  Form,
  describe: (s) =>
    `${s.a.label.trim() || 'A'} ${num(Number(s.a.price))}円 vs ${s.b.label.trim() || 'B'} ${num(Number(s.b.price))}円`,
  compute: (s, settings) => ProductComparisonCalculator.compare(toInput(s.a, 'A'), toInput(s.b, 'B'), settings),
};
