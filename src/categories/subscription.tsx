import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SubscriptionComparisonCalculator, num } from '../engine';
import { Card, Chips, NumberField, SatisfactionPicker, SideCard, TextField, styles } from '../components/ui';
import { colors } from '../theme';
import { opt, req } from './parse';
import { CategoryDef, FormProps, patchSide } from './types';

interface Side {
  label: string;
  fee: string;
  billing: 'monthly' | 'yearly';
  initialFee: string;
  annualExtra: string;
  hours: string;
  uses: string;
  overhead: string;
  satisfaction?: number;
}
interface State {
  period: string;
  a: Side;
  b: Side;
}

const empty = (): Side => ({ label: '', fee: '', billing: 'monthly', initialFee: '', annualExtra: '', hours: '', uses: '', overhead: '' });

function SideForm({ side, v, set }: { side: 'A' | 'B'; v: Side; set: (p: Partial<Side>) => void }) {
  const accent = side === 'A' ? colors.a : colors.b;
  const [more, setMore] = useState(!!(v.initialFee || v.annualExtra || v.overhead));
  return (
    <SideCard side={side} title={v.label || side}>
      <TextField label="サービス名" value={v.label} onChange={(t) => set({ label: t })} placeholder={`サブスク${side}`} />
      <View style={{ marginTop: 10 }}>
        <Chips
          small
          options={[
            { value: 'monthly', label: '月額' },
            { value: 'yearly', label: '年額' },
          ]}
          value={v.billing}
          onChange={(b) => set({ billing: b as Side['billing'] })}
          accent={accent}
        />
      </View>
      <NumberField label={v.billing === 'monthly' ? '月額料金' : '年額料金'} value={v.fee} onChange={(t) => set({ fee: t })} suffix="円" accent={accent} />
      <NumberField label="月間利用時間" value={v.hours} onChange={(t) => set({ hours: t })} suffix="時間" optional accent={accent} quick={[1, 5, 10, 20, 30]} />
      <NumberField label="月間利用回数" value={v.uses} onChange={(t) => set({ uses: t })} suffix="回" optional accent={accent} quick={[1, 4, 8, 12, 30]} />
      <Pressable onPress={() => setMore(!more)} style={{ marginTop: 12 }}>
        <Text style={[styles.fieldLabel, { color: accent }]}>{more ? '− 詳細を閉じる' : '＋ 初期費用・広告時間など'}</Text>
      </Pressable>
      {more && (
        <>
          <NumberField label="初期費用" value={v.initialFee} onChange={(t) => set({ initialFee: t })} suffix="円" optional accent={accent} />
          <NumberField label="年間追加料金" value={v.annualExtra} onChange={(t) => set({ annualExtra: t })} suffix="円" optional accent={accent} />
          <NumberField label="広告など余計にかかる時間" value={v.overhead} onChange={(t) => set({ overhead: t })} suffix="分/月" optional accent={accent} quick={[10, 30, 60]} quickUnit="分" />
        </>
      )}
      <SatisfactionPicker value={v.satisfaction} onChange={(n) => set({ satisfaction: n })} accent={accent} />
    </SideCard>
  );
}

function Form({ state, setState }: FormProps<State>) {
  return (
    <>
      <Card style={{ marginBottom: 12 }}>
        <Text style={styles.sectionTitle}>比較する期間</Text>
        <Text style={styles.hint}>初期費用はこの期間で按分します。利用時間・回数は両方に入れるとその単価で比べます。</Text>
        <View style={{ marginTop: 10 }}>
          <Chips
            small
            options={[
              { value: '6', label: '6か月' },
              { value: '12', label: '1年' },
              { value: '24', label: '2年' },
              { value: '36', label: '3年' },
            ]}
            value={state.period}
            onChange={(p) => setState((prev) => ({ ...prev, period: p }))}
          />
        </View>
      </Card>
      <SideForm side="A" v={state.a} set={patchSide(setState, 'a')} />
      <SideForm side="B" v={state.b} set={patchSide(setState, 'b')} />
    </>
  );
}

const toInput = (s: Side, name: string) => ({
  label: s.label.trim() || name,
  fee: req(s.fee, `${s.label.trim() || name}の料金`),
  billing: s.billing,
  initialFee: opt(s.initialFee),
  annualExtra: opt(s.annualExtra),
  monthlyHours: opt(s.hours),
  monthlyUses: opt(s.uses),
  overheadMinutesPerMonth: opt(s.overhead),
  satisfaction: s.satisfaction,
});

export const subscriptionCategory: CategoryDef<State> = {
  id: 'subscription',
  title: 'サブスク',
  icon: 'subscription',
  description: '1時間・1回あたりの料金や、広告で失う時間まで比べる',
  timeRelevant: true,
  initial: { period: '12', a: empty(), b: empty() },
  sample: {
    period: '12',
    a: { ...empty(), label: '動画A', fee: '1500', hours: '20' },
    b: { ...empty(), label: '動画B', fee: '1000', hours: '5' },
  },
  Form,
  describe: (s) =>
    `${s.a.label.trim() || 'A'} ${num(Number(s.a.fee))}円 vs ${s.b.label.trim() || 'B'} ${num(Number(s.b.fee))}円`,
  compute: (s, settings) =>
    SubscriptionComparisonCalculator.compare(toInput(s.a, 'A'), toInput(s.b, 'B'), settings, Number(s.period) || 12),
};
