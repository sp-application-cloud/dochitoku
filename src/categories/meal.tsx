import React from 'react';
import { MealComparisonCalculator, num } from '../engine';
import { NumberField, SatisfactionPicker, SideCard } from '../components/ui';
import { colors } from '../theme';
import { opt, req } from './parse';
import { CategoryDef, FormProps } from './types';

interface State {
  eatPrice: string;
  eatMinutes: string;
  eatSat?: number;
  ingredient: string;
  cookMin: string;
  shopMin: string;
  dishMin: string;
  cookSat?: number;
}

function Form({ state, setState }: FormProps<State>) {
  const set = (p: Partial<State>) => setState((prev) => ({ ...prev, ...p }));
  return (
    <>
      <SideCard side="A" title="外食">
        <NumberField label="外食費" value={state.eatPrice} onChange={(t) => set({ eatPrice: t })} suffix="円" accent={colors.a} />
        <NumberField label="かかる時間（移動・待ち時間込み）" value={state.eatMinutes} onChange={(t) => set({ eatMinutes: t })} suffix="分" accent={colors.a} quick={[10, 20, 30, 45, 60]} />
        <SatisfactionPicker value={state.eatSat} onChange={(n) => set({ eatSat: n })} accent={colors.a} />
      </SideCard>
      <SideCard side="B" title="自炊">
        <NumberField label="食材費" value={state.ingredient} onChange={(t) => set({ ingredient: t })} suffix="円" accent={colors.b} />
        <NumberField label="調理時間" value={state.cookMin} onChange={(t) => set({ cookMin: t })} suffix="分" accent={colors.b} quick={[10, 20, 30, 45, 60]} />
        <NumberField label="買い物時間" value={state.shopMin} onChange={(t) => set({ shopMin: t })} suffix="分" optional accent={colors.b} quick={[10, 15, 20, 30]} />
        <NumberField label="洗い物時間" value={state.dishMin} onChange={(t) => set({ dishMin: t })} suffix="分" optional accent={colors.b} quick={[5, 10, 15]} />
        <SatisfactionPicker value={state.cookSat} onChange={(n) => set({ cookSat: n })} accent={colors.b} />
      </SideCard>
    </>
  );
}

export const mealCategory: CategoryDef<State> = {
  id: 'meal',
  title: '外食 vs 自炊',
  icon: 'meal',
  description: '食費に、調理・買い物・洗い物の時間も足して比べる',
  timeRelevant: true,
  initial: { eatPrice: '', eatMinutes: '', ingredient: '', cookMin: '', shopMin: '', dishMin: '' },
  sample: { eatPrice: '1000', eatMinutes: '30', ingredient: '500', cookMin: '40', shopMin: '10', dishMin: '10' },
  Form,
  describe: (s) => `外食${num(Number(s.eatPrice))}円 vs 自炊${num(Number(s.ingredient))}円`,
  compute: (s, settings) =>
    MealComparisonCalculator.compare(
      { price: req(s.eatPrice, '外食費'), minutes: req(s.eatMinutes, '外食の時間'), satisfaction: s.eatSat },
      {
        ingredientCost: req(s.ingredient, '食材費'),
        cookMinutes: req(s.cookMin, '調理時間'),
        shoppingMinutes: opt(s.shopMin),
        dishMinutes: opt(s.dishMin),
        satisfaction: s.cookSat,
      },
      settings,
    ),
};
