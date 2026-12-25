import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { TransportationCalculator, num } from '../engine';
import { Chips, NumberField, SatisfactionPicker, SideCard, TextField, styles } from '../components/ui';
import { colors } from '../theme';
import { opt, req } from './parse';
import { CostField, costFieldsFor } from './transportFields';
import { CategoryDef, FormProps, patchSide } from './types';

interface Side {
  label: string;
  fare: string;
  fuel: string;
  parking: string;
  other: string;
  minutes: string;
  satisfaction?: number;
}
interface State {
  a: Side;
  b: Side;
}

const MODES = ['電車', '車', 'バス', 'タクシー', '自転車', '徒歩'];
const COST_LABEL: Record<string, string> = { fare: '運賃', fuel: 'ガソリン代', parking: '駐車料金', other: '高速代など' };
const empty = (label: string): Side => ({ label, fare: '', fuel: '', parking: '', other: '', minutes: '' });


const MINUTES = [10, 15, 20, 30, 45, 60, 90];

function SideForm({ side, v, set }: { side: 'A' | 'B'; v: Side; set: (p: Partial<Side>) => void }) {
  const accent = side === 'A' ? colors.a : colors.b;
  const [all, setAll] = useState(false);
  const usual = costFieldsFor(v.label);
  // 手段に合う欄＋すでに値が入っている欄を表示
  const show = (k: CostField) => all || usual.includes(k) || v[k] !== '';
  const hidden = (['fare', 'fuel', 'parking', 'other'] as CostField[]).filter((k) => !show(k));
  return (
    <SideCard side={side} title={v.label || side}>
      <View style={{ marginTop: 4 }}>
        <Chips small options={MODES.map((m) => ({ value: m, label: m }))} value={v.label} onChange={(m) => set({ label: m })} accent={accent} />
      </View>
      <TextField label="移動手段" value={v.label} onChange={(t) => set({ label: t })} placeholder="例：新幹線" />
      <NumberField label="所要時間" value={v.minutes} onChange={(t) => set({ minutes: t })} suffix="分" accent={accent} quick={MINUTES} />
      {show('fare') && <NumberField label="運賃・基本料金" value={v.fare} onChange={(t) => set({ fare: t })} suffix="円" optional accent={accent} />}
      {show('fuel') && <NumberField label="ガソリン代" value={v.fuel} onChange={(t) => set({ fuel: t })} suffix="円" optional accent={accent} />}
      {show('parking') && <NumberField label="駐車料金" value={v.parking} onChange={(t) => set({ parking: t })} suffix="円" optional accent={accent} />}
      {show('other') && <NumberField label="その他（高速代など）" value={v.other} onChange={(t) => set({ other: t })} suffix="円" optional accent={accent} />}
      {usual.length === 0 && hidden.length === 4 && <Text style={styles.hint}>費用は0円として比べます。</Text>}
      {hidden.length > 0 && (
        <Pressable onPress={() => setAll(true)} style={{ marginTop: 10 }} accessibilityRole="button">
          <Text style={[styles.fieldLabel, { color: accent }]}>＋ ほかの費用も入力（{hidden.map((k) => COST_LABEL[k]).join('・')}）</Text>
        </Pressable>
      )}
      <SatisfactionPicker value={v.satisfaction} onChange={(n) => set({ satisfaction: n })} accent={accent} />
    </SideCard>
  );
}

function Form({ state, setState }: FormProps<State>) {
  return (
    <>
      <SideForm side="A" v={state.a} set={patchSide(setState, 'a')} />
      <SideForm side="B" v={state.b} set={patchSide(setState, 'b')} />
    </>
  );
}

const toInput = (s: Side, name: string) => ({
  label: s.label.trim() || name,
  fare: opt(s.fare),
  fuel: opt(s.fuel),
  parking: opt(s.parking),
  other: opt(s.other),
  minutes: req(s.minutes, `${s.label.trim() || name}の所要時間`),
  satisfaction: s.satisfaction,
});

export const transportCategory: CategoryDef<State> = {
  id: 'transport',
  title: '移動手段',
  icon: 'transport',
  description: '運賃・ガソリン・駐車場と、移動時間をまとめて比べる',
  timeRelevant: true,
  initial: { a: empty('電車'), b: empty('車') },
  sample: {
    a: { label: '車', fare: '', fuel: '300', parking: '800', other: '', minutes: '30' },
    b: { label: '電車', fare: '500', fuel: '', parking: '', other: '', minutes: '45' },
  },
  Form,
  describe: (s) => {
    const cost = (x: Side) => [x.fare, x.fuel, x.parking, x.other].reduce((t, v) => t + (Number(v) || 0), 0);
    return `${s.a.label.trim() || 'A'} ${num(cost(s.a))}円・${s.a.minutes}分 vs ${s.b.label.trim() || 'B'} ${num(cost(s.b))}円・${s.b.minutes}分`;
  },
  compute: (s, settings) => TransportationCalculator.compare(toInput(s.a, 'A'), toInput(s.b, 'B'), settings),
};
