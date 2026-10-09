/**
 * サブスク比較（仕様書 12〜13章）
 * 年間料金        ＝ 月額料金 × 12 ＋ 年間追加料金
 * 1時間あたり料金 ＝ 月額料金 ÷ 月間利用時間
 * 1回あたり料金   ＝ 月額料金 ÷ 月間利用回数
 *
 * 実装上の補足:
 * - 初期費用・年額プランは「利用期間（既定12か月）」で月あたりに按分してから上記の式に当てはめる。
 *   初期費用0・月額プランの場合は仕様書の式と完全に一致する。
 * - 広告視聴など「余計にかかる時間」は時間価値で金額換算して実質コストに加える（Case 8）。
 */
import { buildResult, betterOf, sideLabel } from './ResultBuilder';
import { ScoreCalculator } from './ScoreCalculator';
import { TimeValueCalculator } from './TimeValueCalculator';
import { diffPercent, minutes, num, percent, yen } from './format';
import { weightsOf } from './settings';
import { ComparisonResult, MetricRow, UserSettings, ValidationError } from './types';

export interface SubscriptionInput {
  label?: string;
  /** 料金（billing が yearly なら年額） */
  fee: number;
  billing?: 'monthly' | 'yearly';
  initialFee?: number;
  annualExtra?: number;
  /** 月間利用時間（時間） */
  monthlyHours?: number;
  /** 月間利用回数 */
  monthlyUses?: number;
  /** 広告視聴など、余計にかかる時間（分/月） */
  overheadMinutesPerMonth?: number;
  satisfaction?: number;
}

export type SubscriptionBasis = 'hour' | 'use' | 'total';

export interface SubscriptionDetail {
  monthlyFee: number;
  annualCost: number;
  periodCost: number;
  overheadCostPerMonth: number;
  /** 期間合計の実質コスト（金額＋余計な時間のコスト） */
  realPeriodCost: number;
  /** 月あたり実質コスト */
  realMonthly: number;
  perHour?: number;
  perUse?: number;
}

export const CANCEL_SUGGESTION = '現在の利用状況では解約を検討する価値があります。';

export const SubscriptionComparisonCalculator = {
  monthlyFee(s: SubscriptionInput): number {
    return s.billing === 'yearly' ? s.fee / 12 : s.fee;
  },

  /** 年間料金 ＝ 月額料金 × 12 ＋ 年間追加料金 */
  annualCost(s: SubscriptionInput): number {
    return SubscriptionComparisonCalculator.monthlyFee(s) * 12 + (s.annualExtra ?? 0);
  },

  /** 利用期間の総額（初期費用込み） */
  periodCost(s: SubscriptionInput, periodMonths: number): number {
    return (
      SubscriptionComparisonCalculator.monthlyFee(s) * periodMonths +
      (s.initialFee ?? 0) +
      ((s.annualExtra ?? 0) * periodMonths) / 12
    );
  },

  detail(s: SubscriptionInput, settings: UserSettings, periodMonths: number): SubscriptionDetail {
    if (!(s.fee >= 0)) throw new ValidationError('料金は0以上で入力してください');
    if (!(periodMonths > 0)) throw new ValidationError('利用期間は1か月以上で入力してください');
    for (const v of [s.monthlyHours, s.monthlyUses, s.overheadMinutesPerMonth, s.initialFee, s.annualExtra]) {
      if (v !== undefined && !(v >= 0)) throw new ValidationError('数値は0以上で入力してください');
    }
    const monthlyFee = SubscriptionComparisonCalculator.monthlyFee(s);
    const periodCost = SubscriptionComparisonCalculator.periodCost(s, periodMonths);
    const overheadCostPerMonth = TimeValueCalculator.timeCost(
      s.overheadMinutesPerMonth ?? 0,
      settings.hourlyValue,
      settings.convertTimeToMoney,
    );
    const realPeriodCost = periodCost + overheadCostPerMonth * periodMonths;
    const realMonthly = realPeriodCost / periodMonths;
    const per = (q?: number) => (q === undefined ? undefined : q === 0 ? (realMonthly === 0 ? 0 : Infinity) : realMonthly / q);
    return {
      monthlyFee,
      annualCost: SubscriptionComparisonCalculator.annualCost(s),
      periodCost,
      overheadCostPerMonth,
      realPeriodCost,
      realMonthly,
      perHour: per(s.monthlyHours),
      perUse: per(s.monthlyUses),
    };
  },

  /** 利用していないサブスクへの提案（断定はしない：仕様書 Case 10） */
  usageWarning(s: SubscriptionInput): string | undefined {
    const unused =
      (s.monthlyHours !== undefined || s.monthlyUses !== undefined) &&
      (s.monthlyHours ?? 0) === 0 &&
      (s.monthlyUses ?? 0) === 0;
    return unused && s.fee > 0 ? CANCEL_SUGGESTION : undefined;
  },

  basis(a: SubscriptionInput, b: SubscriptionInput): SubscriptionBasis {
    if (a.monthlyHours !== undefined && b.monthlyHours !== undefined) return 'hour';
    if (a.monthlyUses !== undefined && b.monthlyUses !== undefined) return 'use';
    return 'total';
  },

  compare(
    a: SubscriptionInput,
    b: SubscriptionInput,
    settings: UserSettings,
    periodMonths = 12,
  ): ComparisonResult {
    const labels = { a: a.label || 'A', b: b.label || 'B' };
    const dA = SubscriptionComparisonCalculator.detail(a, settings, periodMonths);
    const dB = SubscriptionComparisonCalculator.detail(b, settings, periodMonths);
    const basis = SubscriptionComparisonCalculator.basis(a, b);

    const metricOf = (d: SubscriptionDetail) =>
      basis === 'hour' ? d.perHour! : basis === 'use' ? d.perUse! : d.realPeriodCost;
    const mA = metricOf(dA);
    const mB = metricOf(dB);
    const unit = basis === 'hour' ? '円/時間' : basis === 'use' ? '円/回' : `円（${periodMonths}か月）`;
    const fmt = (v: number) => (isFinite(v) ? `${num(v)}${unit}` : '利用なし');

    const winner = ScoreCalculator.judge(mA, mB, 'lower');
    const cost = ScoreCalculator.relative(mA, mB, 'lower');
    const hasOverhead = a.overheadMinutesPerMonth !== undefined || b.overheadMinutesPerMonth !== undefined;
    const oA = a.overheadMinutesPerMonth ?? 0;
    const oB = b.overheadMinutesPerMonth ?? 0;
    const time = hasOverhead ? ScoreCalculator.relative(oA, oB, 'lower') : undefined;
    const bothFinite = isFinite(mA) && isFinite(mB);
    const savingRate = bothFinite ? ScoreCalculator.rate(mA, mB, 'lower') : undefined;
    const moneyDiff = bothFinite ? Math.abs(mA - mB) : undefined;

    const hasInitial = (a.initialFee ?? 0) > 0 || (b.initialFee ?? 0) > 0;
    const hasExtra = (a.annualExtra ?? 0) > 0 || (b.annualExtra ?? 0) > 0;
    const metrics: MetricRow[] = [
      { label: '月額（換算）', a: yen(dA.monthlyFee), b: yen(dB.monthlyFee), better: betterOf(dA.monthlyFee, dB.monthlyFee, 'lower') },
      ...(hasInitial ? [{ label: '初期費用', a: yen(a.initialFee ?? 0), b: yen(b.initialFee ?? 0) }] : []),
      ...(hasExtra ? [{ label: '年間追加料金', a: yen(a.annualExtra ?? 0), b: yen(b.annualExtra ?? 0) }] : []),
      { label: '年間料金', a: yen(dA.annualCost), b: yen(dB.annualCost), better: betterOf(dA.annualCost, dB.annualCost, 'lower') },
      {
        label: `${periodMonths}か月の総額`,
        a: yen(dA.periodCost),
        b: yen(dB.periodCost),
        better: betterOf(dA.periodCost, dB.periodCost, 'lower'),
      },
      ...(hasOverhead
        ? [
            { label: '余計な時間（月）', a: minutes(oA), b: minutes(oB), better: betterOf(oA, oB, 'lower') },
            {
              label: '実質コスト（月）',
              a: yen(dA.realMonthly),
              b: yen(dB.realMonthly),
              better: betterOf(dA.realMonthly, dB.realMonthly, 'lower'),
            },
          ]
        : []),
      ...(a.monthlyHours !== undefined || b.monthlyHours !== undefined
        ? [{ label: '月間利用時間', a: a.monthlyHours !== undefined ? `${num(a.monthlyHours)}時間` : '—', b: b.monthlyHours !== undefined ? `${num(b.monthlyHours)}時間` : '—' }]
        : []),
      ...(dA.perHour !== undefined && dB.perHour !== undefined
        ? [{ label: '1時間あたり', a: isFinite(dA.perHour) ? yen(dA.perHour) : '利用なし', b: isFinite(dB.perHour) ? yen(dB.perHour) : '利用なし', better: betterOf(dA.perHour, dB.perHour, 'lower') }]
        : []),
      ...(a.monthlyUses !== undefined || b.monthlyUses !== undefined
        ? [{ label: '月間利用回数', a: a.monthlyUses !== undefined ? `${num(a.monthlyUses)}回` : '—', b: b.monthlyUses !== undefined ? `${num(b.monthlyUses)}回` : '—' }]
        : []),
      ...(dA.perUse !== undefined && dB.perUse !== undefined
        ? [{ label: '1回あたり', a: isFinite(dA.perUse) ? yen(dA.perUse) : '利用なし', b: isFinite(dB.perUse) ? yen(dB.perUse) : '利用なし', better: betterOf(dA.perUse, dB.perUse, 'lower') }]
        : []),
    ];

    const reasons: string[] = [];
    const notes: string[] = [];
    const basisLabel = basis === 'hour' ? '1時間あたりの料金' : basis === 'use' ? '1回あたりの料金' : `${periodMonths}か月の実質総額`;
    reasons.push(`${basisLabel}は、${labels.a}が${fmt(mA)}、${labels.b}が${fmt(mB)}です。`);

    if (winner === 'tie') {
      if (moneyDiff) {
        const cheaper = mA < mB ? labels.a : labels.b;
        reasons.push(`${cheaper}の方が${yen(moneyDiff)}安いですが、差は${diffPercent(savingRate!)}程度のため、ほぼ同等と判断します。`);
      } else {
        reasons.push('同じ金額のため、ほぼ同等と判断します。');
      }
    } else {
      const W = sideLabel(labels, winner);
      const L = winner === 'A' ? labels.b : labels.a;
      reasons.push(
        moneyDiff !== undefined
          ? `${W}の方が${basisLabel}が${yen(moneyDiff)}（${percent(savingRate!)}）安く、コスパが高いです。`
          : `${L}は利用がないため、${W}の方がコスパが高いです。`,
      );
    }

    // 同額で利用量が違う（Case 4）
    if (basis === 'hour' && dA.monthlyFee === dB.monthlyFee && a.monthlyHours! > 0 && b.monthlyHours! > 0 && a.monthlyHours !== b.monthlyHours) {
      const more = a.monthlyHours! > b.monthlyHours! ? 'A' : 'B';
      const ratio = Math.max(a.monthlyHours!, b.monthlyHours!) / Math.min(a.monthlyHours!, b.monthlyHours!);
      reasons.push(`料金は同じで、${sideLabel(labels, more)}は${num(ratio)}倍の時間利用しています。`);
    }

    // 追加料金で得られる利用時間（Case 9）
    if (basis === 'hour' && a.monthlyHours !== b.monthlyHours && dA.realMonthly !== dB.realMonthly) {
      const moreSide = a.monthlyHours! > b.monthlyHours! ? 'A' : 'B';
      const dMore = moreSide === 'A' ? dA : dB;
      const dLess = moreSide === 'A' ? dB : dA;
      if (dMore.realMonthly > dLess.realMonthly) {
        const extraFee = dMore.realMonthly - dLess.realMonthly;
        const extraHours = Math.abs(a.monthlyHours! - b.monthlyHours!);
        notes.push(
          `${sideLabel(labels, moreSide)}は月${yen(extraFee)}多く払う代わりに、月${num(extraHours)}時間多く利用しています（追加1時間あたり${yen(
            extraFee / extraHours,
          )}）。`,
        );
      }
    }

    // 広告なし等で時間を節約できる（Case 8）
    if (hasOverhead && oA !== oB && settings.convertTimeToMoney) {
      const lessSide = oA < oB ? 'A' : 'B';
      const saved = Math.abs(oA - oB);
      const savedValue = TimeValueCalculator.timeCost(saved, settings.hourlyValue);
      const feeDiff = (lessSide === 'A' ? dA.monthlyFee - dB.monthlyFee : dB.monthlyFee - dA.monthlyFee);
      if (feeDiff > 0) {
        reasons.push(
          `${sideLabel(labels, lessSide)}は月${yen(feeDiff)}高いですが、月${minutes(saved)}（${yen(savedValue)}相当）の時間を節約できます。`,
        );
      }
    }

    for (const [s, l] of [[a, labels.a], [b, labels.b]] as const) {
      const w = SubscriptionComparisonCalculator.usageWarning(s);
      if (w) notes.push(`${l}：${w}`);
    }

    return buildResult({
      labels,
      winner,
      cost,
      time,
      satisfaction:
        a.satisfaction !== undefined && b.satisfaction !== undefined
          ? { a: a.satisfaction, b: b.satisfaction }
          : undefined,
      weights: weightsOf(settings),
      metrics,
      moneyDiff,
      moneyDiffUnit: basis === 'hour' ? '/時間' : basis === 'use' ? '/回' : `（${periodMonths}か月）`,
      savingRate,
      reasons,
      notes,
    });
  },
};
