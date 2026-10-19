/**
 * 各カテゴリの計算結果を共通の ComparisonResult に組み立てる。
 */
import { ScoreCalculator } from './ScoreCalculator';
import { ComparisonResult, MetricRow, ScorePair, Weights, Winner } from './types';

export interface BuildInput {
  labels: { a: string; b: string };
  /**
   * おすすめ（主判定）＝実質コストを中心とした実用上の判断。
   * 総合スコアは参考指標であり、総合スコアの勝者をそのまま「おすすめ」とはしない。
   * 両者が異なる場合は注記を付ける（SPEC_NOTES.md 3.）。
   */
  winner: Winner;
  cost: ScorePair;
  time?: ScorePair;
  /** 満足度（1〜10）。未入力なら undefined */
  satisfaction?: { a?: number; b?: number };
  weights: Weights;
  metrics: MetricRow[];
  moneyDiff?: number;
  moneyDiffUnit?: string;
  timeDiffMinutes?: number;
  fasterSide?: Winner;
  savingRate?: number;
  reasons: string[];
  notes?: string[];
  /** 「ほぼ同等」時の見出しを差し替えたい場合 */
  headline?: string;
}

export function sideLabel(labels: { a: string; b: string }, w: Winner): string {
  return w === 'A' ? labels.a : w === 'B' ? labels.b : '';
}

export function buildResult(input: BuildInput): ComparisonResult {
  const sat =
    input.satisfaction &&
    input.satisfaction.a !== undefined &&
    input.satisfaction.b !== undefined
      ? ScoreCalculator.satisfaction(input.satisfaction.a, input.satisfaction.b)
      : undefined;

  const total = ScoreCalculator.total(
    { cost: input.cost, time: input.time, satisfaction: sat },
    input.weights,
  );
  const totalScoreWinner = ScoreCalculator.judgeScores(total);

  const notes = [...(input.notes ?? [])];
  if (
    input.winner !== 'tie' &&
    totalScoreWinner !== 'tie' &&
    totalScoreWinner !== input.winner
  ) {
    const factors = [input.time ? '時間' : '', sat ? '満足度' : ''].filter(Boolean).join('や');
    const W = sideLabel(input.labels, input.winner);
    const T = sideLabel(input.labels, totalScoreWinner);
    notes.push(
      `実質コストでは${W}の方が有利です。総合スコアでは${T}が上回っています。${
        factors ? `${factors}を含めた` : ''
      }総合評価では${T}が有利になる結果です。`,
    );
  }

  const headline =
    input.headline ??
    (input.winner === 'tie' ? 'ほぼ同等です' : `${sideLabel(input.labels, input.winner)}がおすすめ！`);

  return {
    winner: input.winner,
    labels: input.labels,
    scores: { cost: input.cost, time: input.time, satisfaction: sat, total },
    totalScoreWinner,
    metrics: input.metrics,
    moneyDiff: input.moneyDiff,
    moneyDiffUnit: input.moneyDiffUnit,
    timeDiffMinutes: input.timeDiffMinutes,
    fasterSide: input.fasterSide,
    savingRate: input.savingRate,
    headline,
    reasons: input.reasons,
    notes,
  };
}

export function betterOf(a: number, b: number, better: 'lower' | 'higher'): Winner | undefined {
  if (a === b) return 'tie';
  if (better === 'lower') return a < b ? 'A' : 'B';
  return a > b ? 'A' : 'B';
}
