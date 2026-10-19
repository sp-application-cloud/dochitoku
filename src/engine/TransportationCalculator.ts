/**
 * 移動比較（仕様書 14〜15章）
 * 総費用 ＝ 基本料金 ＋ ガソリン代 ＋ 駐車料金 ＋ その他費用（高速代など）
 * 実質コスト ＝ 総費用 ＋ 所要時間 × 時間価値
 */
import { compareMoneyTime } from './MoneyTimeComparator';
import { yen } from './format';
import { ComparisonResult, UserSettings } from './types';

export interface TransportInput {
  label?: string;
  /** 運賃・基本料金 */
  fare?: number;
  fuel?: number;
  parking?: number;
  /** 高速料金など */
  other?: number;
  minutes: number;
  satisfaction?: number;
}

export const TransportationCalculator = {
  totalCost(t: TransportInput): number {
    return (t.fare ?? 0) + (t.fuel ?? 0) + (t.parking ?? 0) + (t.other ?? 0);
  },

  compare(a: TransportInput, b: TransportInput, settings: UserSettings): ComparisonResult {
    const totalA = TransportationCalculator.totalCost(a);
    const totalB = TransportationCalculator.totalCost(b);
    const items: [keyof TransportInput, string][] = [
      ['fare', '運賃'],
      ['fuel', 'ガソリン代'],
      ['parking', '駐車料金'],
      ['other', 'その他'],
    ];
    const used = items.filter(([k]) => [a, b].some((t) => ((t[k] as number | undefined) ?? 0) > 0));
    const multi = used.length > 1;
    return compareMoneyTime({
      labels: { a: a.label || 'A', b: b.label || 'B' },
      a: { money: totalA, minutes: a.minutes, satisfaction: a.satisfaction },
      b: { money: totalB, minutes: b.minutes, satisfaction: b.satisfaction },
      settings,
      moneyLabel: '総費用',
      breakdown: multi
        ? used.map(([k, label]) => ({ label, a: yen((a[k] as number | undefined) ?? 0), b: yen((b[k] as number | undefined) ?? 0) }))
        : undefined,
    });
  },
};
