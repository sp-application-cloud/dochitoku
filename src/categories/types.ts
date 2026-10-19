import React from 'react';
import { IconName } from '../components/icons';
import { ComparisonResult, UserSettings } from '../engine';

export type CategoryId = 'product' | 'meal' | 'subscription' | 'transport' | 'purchase';

export interface FormProps<S> {
  state: S;
  setState: (updater: (prev: S) => S) => void;
}

export interface CategoryDef<S> {
  id: CategoryId;
  title: string;
  icon: IconName;
  description: string;
  /** 時間価値が結果に関係するか */
  timeRelevant: boolean;
  initial: S;
  sample: S;
  Form: React.ComponentType<FormProps<S>>;
  compute: (state: S, settings: UserSettings) => ComparisonResult;
  /** 保存一覧に出すタイトル。省略時は「Aのラベル vs Bのラベル」 */
  describe?: (state: S, result: ComparisonResult) => string;
}

export function titleOf<S>(def: CategoryDef<S>, state: S, result: ComparisonResult): string {
  return def.describe ? def.describe(state, result) : `${result.labels.a} vs ${result.labels.b}`;
}

/** side ごとの state を部分更新するヘルパー */
export function patchSide<S extends { a: T; b: T }, T>(setState: FormProps<S>['setState'], side: 'a' | 'b') {
  return (patch: Partial<T>) => setState((prev) => ({ ...prev, [side]: { ...prev[side], ...patch } }));
}
