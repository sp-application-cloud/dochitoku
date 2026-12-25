import React from 'react';
import { View } from 'react-native';
import { FrequencyUnit, PurchaseCalculator, num } from '../engine';
import { Card, Chips, NumberField, TextField } from '../components/ui';
import { colors } from '../theme';
import { opt, req } from './parse';
import { CategoryDef, FormProps } from './types';

interface State {
  label: string;
  price: string;
  savedMinutes: string;
  frequency: string;
  frequencyUnit: FrequencyUnit;
  other: string;
  maintenance: string;
  years: string;
}

function Form({ state, setState }: FormProps<State>) {
  const set = (p: Partial<State>) => setState((prev) => ({ ...prev, ...p }));
  return (
    <Card>
      <TextField label="商品名" value={state.label} onChange={(t) => set({ label: t })} placeholder="例：ロボット掃除機" />
      <NumberField label="購入価格" value={state.price} onChange={(t) => set({ price: t })} suffix="円" accent={colors.b} />
      <NumberField label="1回あたりの節約時間" value={state.savedMinutes} onChange={(t) => set({ savedMinutes: t })} suffix="分" accent={colors.b} quick={[5, 10, 15, 30, 60]} />
      <NumberField label="使用頻度" value={state.frequency} onChange={(t) => set({ frequency: t })} suffix="回" accent={colors.b} quick={[1, 2, 3, 5, 7]} />
      <View style={{ marginTop: 8 }}>
        <Chips
          small
          options={[
            { value: 'week', label: '週に' },
            { value: 'month', label: '月に' },
            { value: 'year', label: '年に' },
          ]}
          value={state.frequencyUnit}
          onChange={(u) => set({ frequencyUnit: u as FrequencyUnit })}
          accent={colors.b}
        />
      </View>
      <NumberField label="使用予定年数" value={state.years} onChange={(t) => set({ years: t })} suffix="年" accent={colors.b} quick={[1, 3, 5, 7, 10]} />
      <NumberField label="その他の年間節約額（電気代・外注費など）" value={state.other} onChange={(t) => set({ other: t })} suffix="円" optional accent={colors.b} />
      <NumberField label="年間維持費" value={state.maintenance} onChange={(t) => set({ maintenance: t })} suffix="円" optional accent={colors.b} />
    </Card>
  );
}

export const purchaseCategory: CategoryDef<State> = {
  id: 'purchase',
  title: '買う vs 買わない',
  icon: 'purchase',
  description: '時短家電などが何年で元を取れるかを計算する',
  timeRelevant: true,
  initial: { label: '', price: '', savedMinutes: '', frequency: '', frequencyUnit: 'week', other: '', maintenance: '', years: '5' },
  sample: { label: 'ロボット掃除機', price: '30000', savedMinutes: '30', frequency: '3', frequencyUnit: 'week', other: '', maintenance: '', years: '5' },
  Form,
  describe: (s) => `${s.label.trim() || '商品'}（${num(Number(s.price))}円）`,
  compute: (s, settings) =>
    PurchaseCalculator.compare(
      {
        label: s.label.trim() || undefined,
        price: req(s.price, '購入価格'),
        savedMinutesPerUse: req(s.savedMinutes, '節約時間'),
        frequency: req(s.frequency, '使用頻度'),
        frequencyUnit: s.frequencyUnit,
        otherAnnualSavings: opt(s.other),
        annualMaintenance: opt(s.maintenance),
        yearsOfUse: req(s.years, '使用予定年数'),
      },
      settings,
    ),
};
