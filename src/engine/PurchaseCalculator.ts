/**
 * 買う vs 買わない（仕様書 16〜19章）
 * 年間節約時間 ＝ 1回あたり節約時間 × 年間使用回数
 * 時間価値     ＝ 年間節約時間 × 時間価値
 * 総便益(年)   ＝ 時間価値 ＋ その他の年間節約額
 * 実質損益     ＝ 総便益 − 購入価格 − 維持費（使用予定年数ぶん）
 * 損益分岐期間 ＝ 初期費用 ÷ 年間便益（維持費がある場合は維持費を差し引いた純年間便益：Case 6）
 */
import { buildResult } from './ResultBuilder';
import { ScoreCalculator } from './ScoreCalculator';
import { TimeValueCalculator } from './TimeValueCalculator';
import { diffPercent, minutes, num, yen } from './format';
import { weightsOf } from './settings';
import { ComparisonResult, MetricRow, UserSettings, ValidationError } from './types';

export type FrequencyUnit = 'week' | 'month' | 'year';

export const FREQUENCY_PER_YEAR: Record<FrequencyUnit, number> = { week: 52, month: 12, year: 1 };
export const FREQUENCY_LABEL: Record<FrequencyUnit, string> = { week: '週', month: '月', year: '年' };

export interface PurchaseInput {
  label?: string;
  price: number;
  /** 1回あたりの節約時間（分） */
  savedMinutesPerUse: number;
  frequency: number;
  frequencyUnit: FrequencyUnit;
  /** その他の年間節約額（円） */
  otherAnnualSavings?: number;
  /** 年間維持費（円） */
  annualMaintenance?: number;
  /** 使用予定年数 */
  yearsOfUse: number;
}

export interface PurchaseDetail {
  usesPerYear: number;
  annualSavedHours: number;
  annualTimeValue: number;
  /** 総便益（年） */
  annualBenefit: number;
  /** 純年間便益（維持費控除後） */
  netAnnualBenefit: number;
  /** 損益分岐期間（年）。回収不能なら Infinity */
  breakEvenYears: number;
  /** 使用予定年数での実質損益 */
  netProfit: number;
  /** 使用予定年数での総便益 */
  totalBenefit: number;
  /** 使用予定年数での総費用（購入価格＋維持費） */
  totalCost: number;
}

export interface PurchaseResult extends ComparisonResult {
  detail: PurchaseDetail;
}

export const PurchaseCalculator = {
  detail(p: PurchaseInput, settings: UserSettings): PurchaseDetail {
    if (!(p.price >= 0)) throw new ValidationError('価格は0以上で入力してください');
    if (!(p.savedMinutesPerUse >= 0)) throw new ValidationError('節約時間は0以上で入力してください');
    if (!(p.frequency >= 0)) throw new ValidationError('使用頻度は0以上で入力してください');
    if (!(p.yearsOfUse > 0)) throw new ValidationError('使用予定年数は0より大きい値で入力してください');

    const usesPerYear = p.frequency * FREQUENCY_PER_YEAR[p.frequencyUnit];
    const annualSavedMinutes = p.savedMinutesPerUse * usesPerYear;
    const annualSavedHours = annualSavedMinutes / 60;
    const annualTimeValue = TimeValueCalculator.timeCost(annualSavedMinutes, settings.hourlyValue, settings.convertTimeToMoney);
    const annualBenefit = annualTimeValue + (p.otherAnnualSavings ?? 0);
    const maintenance = p.annualMaintenance ?? 0;
    const netAnnualBenefit = annualBenefit - maintenance;
    const breakEvenYears = netAnnualBenefit > 0 ? p.price / netAnnualBenefit : Infinity;
    const totalBenefit = annualBenefit * p.yearsOfUse;
    const totalCost = p.price + maintenance * p.yearsOfUse;
    return {
      usesPerYear,
      annualSavedHours,
      annualTimeValue,
      annualBenefit,
      netAnnualBenefit,
      breakEvenYears,
      netProfit: totalBenefit - totalCost,
      totalBenefit,
      totalCost,
    };
  },

  compare(p: PurchaseInput, settings: UserSettings): PurchaseResult {
    const d = PurchaseCalculator.detail(p, settings);
    const item = p.label || 'この商品';
    const labels = { a: '買う', b: '買わない' };

    // 「買う」のコスト＝総費用、「買わない」のコスト＝得られなかった総便益
    const winner = ScoreCalculator.judge(d.totalCost, d.totalBenefit, 'lower');
    const cost = ScoreCalculator.relative(d.totalCost, d.totalBenefit, 'lower');
    const moneyDiff = Math.abs(d.netProfit);
    const savingRate = ScoreCalculator.rate(d.totalCost, d.totalBenefit, 'lower');

    const metrics: MetricRow[] = [
      { label: '購入価格', a: yen(p.price), b: '—' },
      ...((p.annualMaintenance ?? 0) > 0 ? [{ label: '年間維持費', a: yen(p.annualMaintenance!), b: '—' }] : []),
      { label: '年間使用回数', a: `${num(d.usesPerYear)}回`, b: '—' },
      { label: '年間節約時間', a: `${num(d.annualSavedHours)}時間`, b: '—' },
      { label: '年間便益', a: yen(d.annualBenefit), b: '—' },
      { label: '損益分岐', a: isFinite(d.breakEvenYears) ? `約${num(d.breakEvenYears)}年` : '回収できない', b: '—' },
      { label: `${num(p.yearsOfUse)}年間の総費用`, a: yen(d.totalCost), b: '0円' },
      { label: `${num(p.yearsOfUse)}年間の総便益`, a: yen(d.totalBenefit), b: '0円' },
      {
        label: '実質損益',
        a: `${d.netProfit >= 0 ? '+' : ''}${yen(d.netProfit)}`,
        b: '±0円',
        better: d.netProfit > 0 ? 'A' : d.netProfit < 0 ? 'B' : 'tie',
      },
    ];

    const reasons: string[] = [];
    const notes: string[] = [];
    reasons.push(
      `${FREQUENCY_LABEL[p.frequencyUnit]}${num(p.frequency)}回（年${num(d.usesPerYear)}回）× 1回${minutes(
        p.savedMinutesPerUse,
      )}の節約で、年間約${num(d.annualSavedHours)}時間の節約になります。`,
    );
    if (settings.convertTimeToMoney) {
      reasons.push(
        `時間価値${num(settings.hourlyValue)}円/hで換算すると、年間の便益は約${yen(d.annualBenefit, 0)}${
          (p.annualMaintenance ?? 0) > 0 ? `（維持費を引くと${yen(d.netAnnualBenefit, 0)}）` : ''
        }です。`,
      );
    } else {
      reasons.push(`「時間をお金に換算しない」設定のため、年間の便益はその他の節約額${yen(d.annualBenefit, 0)}のみで計算しています。`);
    }
    if (isFinite(d.breakEvenYears)) {
      reasons.push(`約${num(d.breakEvenYears)}年で購入価格の元が取れます。`);
      if (d.breakEvenYears > p.yearsOfUse) {
        reasons.push(`使用予定の${num(p.yearsOfUse)}年では、購入価格を回収できない可能性が高いです。`);
      }
    } else {
      reasons.push('年間の便益が維持費を上回らないため、購入価格を回収できません。');
    }
    if (winner === 'A') {
      reasons.push(`${num(p.yearsOfUse)}年間で見ると、${item}を買う方が${yen(moneyDiff, 0)}有利です。`);
    } else if (winner === 'B') {
      reasons.push(
        `${num(p.yearsOfUse)}年間の総便益${yen(d.totalBenefit, 0)}に対し、費用は${yen(d.totalCost, 0)}。買わない方が${yen(
          moneyDiff,
          0,
        )}有利です。`,
      );
    } else {
      reasons.push(
        `${num(p.yearsOfUse)}年間で見ると${d.netProfit >= 0 ? '買う' : '買わない'}方が${yen(moneyDiff, 0)}有利ですが、差は${diffPercent(
          savingRate,
        )}程度のため、ほぼ同等と判断します。`,
      );
    }

    const base = buildResult({
      labels,
      winner,
      cost,
      weights: weightsOf(settings),
      metrics,
      moneyDiff,
      moneyDiffUnit: `（${num(p.yearsOfUse)}年間）`,
      savingRate,
      reasons,
      notes,
      headline: winner === 'A' ? '買うのがおすすめ！' : winner === 'B' ? '買わない方が得かも' : 'ほぼ同等です',
    });
    return { ...base, detail: d };
  },
};
