/**
 * 「金額 ＋ 時間 × 時間価値」で比較するカテゴリ（外食vs自炊、移動）の共通処理。
 * 実質コスト ＝ 金額 ＋ 所要時間 ÷ 60 × 時間価値
 */
import { buildResult, betterOf, sideLabel } from './ResultBuilder';
import { ScoreCalculator } from './ScoreCalculator';
import { TimeValueCalculator } from './TimeValueCalculator';
import { diffPercent, minutes, num, percent, yen } from './format';
import { weightsOf } from './settings';
import { ComparisonResult, MetricRow, UserSettings, ValidationError, Winner } from './types';

export interface MoneyTimeSide {
  money: number;
  minutes: number;
  satisfaction?: number;
}

export interface MoneyTimeDetail {
  money: number;
  minutes: number;
  timeCost: number;
  realCost: number;
}

export function moneyTimeDetail(s: MoneyTimeSide, settings: UserSettings): MoneyTimeDetail {
  if (!(s.money >= 0)) throw new ValidationError('金額は0以上で入力してください');
  if (!(s.minutes >= 0)) throw new ValidationError('時間は0以上で入力してください');
  const timeCost = TimeValueCalculator.timeCost(s.minutes, settings.hourlyValue, settings.convertTimeToMoney);
  return { money: s.money, minutes: s.minutes, timeCost, realCost: s.money + timeCost };
}

/**
 * 勝者が入れ替わる時間価値（円/h）。
 * 「安いが時間がかかる側」と「高いが早い側」がある場合のみ存在する。
 */
export function switchingHourlyValue(a: MoneyTimeSide, b: MoneyTimeSide): number | undefined {
  const dMoney = b.money - a.money;
  const dMin = a.minutes - b.minutes;
  if (dMin === 0 || dMoney === 0) return undefined;
  const v = dMoney / (dMin / 60);
  return v > 0 ? v : undefined;
}

export function compareMoneyTime(params: {
  labels: { a: string; b: string };
  a: MoneyTimeSide;
  b: MoneyTimeSide;
  settings: UserSettings;
  /** 実数値テーブルの先頭に入れる内訳行 */
  breakdown?: MetricRow[];
  moneyLabel?: string;
  notes?: string[];
}): ComparisonResult {
  const { labels, a, b, settings } = params;
  const dA = moneyTimeDetail(a, settings);
  const dB = moneyTimeDetail(b, settings);

  const winner = ScoreCalculator.judge(dA.realCost, dB.realCost, 'lower');
  const cost = ScoreCalculator.relative(dA.realCost, dB.realCost, 'lower');
  const time = ScoreCalculator.relative(dA.minutes, dB.minutes, 'lower');
  const moneyDiff = Math.abs(dA.realCost - dB.realCost);
  const timeDiffMinutes = Math.abs(dA.minutes - dB.minutes);
  const fasterSide: Winner = dA.minutes === dB.minutes ? 'tie' : dA.minutes < dB.minutes ? 'A' : 'B';
  const savingRate = ScoreCalculator.rate(dA.realCost, dB.realCost, 'lower');

  const moneyLabel = params.moneyLabel ?? '金額';
  const metrics: MetricRow[] = [
    ...(params.breakdown ?? []),
    { label: moneyLabel, a: yen(dA.money), b: yen(dB.money), better: betterOf(dA.money, dB.money, 'lower') },
    { label: '時間', a: minutes(dA.minutes), b: minutes(dB.minutes), better: betterOf(dA.minutes, dB.minutes, 'lower') },
    ...(settings.convertTimeToMoney
      ? [{ label: '時間コスト', a: yen(dA.timeCost), b: yen(dB.timeCost) }]
      : []),
    {
      label: '実質コスト',
      a: yen(dA.realCost),
      b: yen(dB.realCost),
      better: betterOf(dA.realCost, dB.realCost, 'lower'),
    },
  ];

  const reasons: string[] = [];
  const notes: string[] = [...(params.notes ?? [])];
  const describe = (label: string, d: MoneyTimeDetail) =>
    settings.convertTimeToMoney
      ? `${label}は${yen(d.money)}＋${minutes(d.minutes)}（${yen(d.timeCost)}相当）＝実質${yen(d.realCost)}`
      : `${label}は${yen(d.money)}・${minutes(d.minutes)}`;

  reasons.push(`${describe(labels.a, dA)}、${describe(labels.b, dB)}です。`);

  if (winner === 'tie') {
    if (dA.realCost === dB.realCost) {
      reasons.push(settings.convertTimeToMoney ? '実質コストは同じです。' : '金額は同じです。');
    } else {
      const cheaper = dA.realCost < dB.realCost ? labels.a : labels.b;
      reasons.push(
        `${cheaper}の方が実質${yen(moneyDiff)}安いですが、差は${diffPercent(savingRate)}程度のため、ほぼ同等と判断します。`,
      );
    }
    if (fasterSide !== 'tie') {
      reasons.push(
        `時間は${sideLabel(labels, fasterSide)}の方が${minutes(timeDiffMinutes)}短く、タイパは${sideLabel(
          labels,
          fasterSide,
        )}が優れています。`,
      );
    }
  } else {
    const W = sideLabel(labels, winner);
    const L = winner === 'A' ? labels.b : labels.a;
    const wD = winner === 'A' ? dA : dB;
    const lD = winner === 'A' ? dB : dA;
    if (wD.money <= lD.money && wD.minutes <= lD.minutes) {
      reasons.push(`${W}は${L}より金額が${wD.money < lD.money ? '安く' : '同じで'}、時間も${
        wD.minutes < lD.minutes ? `${minutes(timeDiffMinutes)}短い` : '同じ'
      }ため、コスパ・タイパともに優れています。`);
    } else if (wD.money > lD.money) {
      reasons.push(
        `支払う金額は${W}の方が${yen(wD.money - lD.money)}高いですが、${minutes(
          timeDiffMinutes,
        )}短く済むため、時間価値${num(settings.hourlyValue)}円/hで換算すると${W}が実質${yen(moneyDiff)}有利です。`,
      );
    } else {
      reasons.push(
        `${W}は${minutes(wD.minutes - lD.minutes)}長くかかりますが、金額が${yen(
          lD.money - wD.money,
        )}安いため、時間価値${num(settings.hourlyValue)}円/hで換算しても${W}が実質${yen(moneyDiff)}有利です。`,
      );
    }
  }

  if (settings.convertTimeToMoney) {
    const sv = switchingHourlyValue(a, b);
    if (sv !== undefined) {
      // 時間価値が sv を超えると、速い側が有利になる
      const fast = sideLabel(labels, fasterSide);
      const slow = fasterSide === 'A' ? labels.b : labels.a;
      notes.push(
        `時間価値が約${num(Math.round(sv), 0)}円/hより高い人は${fast}、低い人は${slow}が有利になります（現在の設定：${num(
          settings.hourlyValue,
        )}円/h）。`,
      );
    }
  } else {
    notes.push('「時間をお金に換算しない」設定のため、時間コストは0円として計算しています。タイパは別途スコアに反映しています。');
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
    timeDiffMinutes,
    fasterSide,
    savingRate,
    reasons,
    notes,
  });
}
