/**
 * スコア計算（仕様書 4章 / 20〜30章）
 */
import { Better, ProfileId, ScorePair, ValidationError, Weights, Winner } from './types';

/** 差がこの割合未満なら「ほぼ同等」（仕様書 23章） */
export const TIE_THRESHOLD = 0.03;

export const PROFILES: Record<Exclude<ProfileId, 'custom'>, Weights> = {
  balance: { cost: 40, time: 40, satisfaction: 20 },
  saving: { cost: 70, time: 20, satisfaction: 10 },
  time: { cost: 20, time: 70, satisfaction: 10 },
};

export const PROFILE_LABELS: Record<ProfileId, string> = {
  balance: 'バランス型',
  saving: '節約重視',
  time: '時間重視',
  custom: 'カスタム',
};

export const ScoreCalculator = {
  /**
   * 0〜100点の相対スコア（仕様書 21章）
   * 低いほど良い: Aスコア = B ÷ (A + B) × 100
   * 高いほど良い: Aスコア = A ÷ (A + B) × 100
   *
   * 実装上の補足（仕様書に記載のない境界値）:
   * - A + B = 0 のときは 50 / 50
   * - 片方が Infinity（例: 利用0時間のサブスクの1時間あたり料金）のときは 0 / 100
   * - 負の値は 0 として扱う
   */
  relative(a: number, b: number, better: Better): ScorePair {
    const aInf = !isFinite(a);
    const bInf = !isFinite(b);
    if (aInf || bInf) {
      if (aInf && bInf) return { a: 50, b: 50 };
      const aIsWorse = better === 'lower' ? aInf : !aInf;
      // higher-better で Infinity は通常ありえないが対称に扱う
      return aIsWorse ? { a: 0, b: 100 } : { a: 100, b: 0 };
    }
    const A = Math.max(0, a);
    const B = Math.max(0, b);
    const sum = A + B;
    if (sum === 0) return { a: 50, b: 50 };
    if (better === 'lower') return { a: (B / sum) * 100, b: (A / sum) * 100 };
    return { a: (A / sum) * 100, b: (B / sum) * 100 };
  },

  /**
   * 勝者判定。差が大きい方の値に対して3%未満なら「ほぼ同等」。
   * 例: 1,250円 vs 1,300円 → 50/1,300 = 3.8% → 差あり
   */
  judge(a: number, b: number, better: Better, threshold = TIE_THRESHOLD): Winner {
    if (a === b) return 'tie';
    if (!isFinite(a) && !isFinite(b)) return 'tie';
    if (isFinite(a) && isFinite(b)) {
      const base = Math.max(Math.abs(a), Math.abs(b));
      if (base === 0 || Math.abs(a - b) / base < threshold) return 'tie';
    }
    const aBetter = better === 'lower' ? a < b : a > b;
    return aBetter ? 'A' : 'B';
  },

  /** スコアの勝者 */
  judgeScores(s: ScorePair, threshold = TIE_THRESHOLD): Winner {
    return ScoreCalculator.judge(s.a, s.b, 'higher', threshold);
  },

  /**
   * お得率（仕様書 4-2章）
   * 低いほど良い値: 差額 ÷ 高い方の値 × 100（例: 300円/L vs 99円/L → 67.0%）
   * 高いほど良い値: 差 ÷ 少ない方の値 × 100（例: 500ml vs 600ml → 20%多い）
   */
  rate(a: number, b: number, better: Better): number {
    const diff = Math.abs(a - b);
    const base = better === 'lower' ? Math.max(a, b) : Math.min(a, b);
    if (base === 0) return 0;
    return (diff / base) * 100;
  },

  /** 満足度（1〜10）→ 10〜100点（仕様書 29章） */
  satisfaction(a: number, b: number): ScorePair {
    for (const v of [a, b]) {
      if (!Number.isFinite(v) || v < 1 || v > 10) {
        throw new ValidationError('満足度は1〜10で入力してください');
      }
    }
    return { a: a * 10, b: b * 10 };
  },

  resolveWeights(profile: ProfileId, custom: Weights): Weights {
    if (profile === 'custom') {
      ScoreCalculator.validateWeights(custom);
      return custom;
    }
    return PROFILES[profile];
  },

  /** 合計が100%でない場合はエラー（仕様書 28章） */
  validateWeights(w: Weights): void {
    const values = [w.cost, w.time, w.satisfaction];
    if (values.some((v) => !Number.isFinite(v) || v < 0)) {
      throw new ValidationError('比率は0以上の数値で入力してください');
    }
    const sum = values.reduce((x, y) => x + y, 0);
    if (Math.abs(sum - 100) > 1e-9) {
      throw new ValidationError(`比率の合計が100%になっていません（現在 ${sum}%）`);
    }
  },

  /**
   * 総合スコア（仕様書 25〜30章）
   * 値がない軸（満足度未入力・タイパなし等）は除外し、残りの比率で按分し直す。
   * 例: バランス型で満足度なし → コスパ50% / タイパ50%
   * 未入力を0点として扱ってはいけない（仕様書 30章）。
   */
  total(
    parts: { cost: ScorePair; time?: ScorePair; satisfaction?: ScorePair },
    weights: Weights,
  ): ScorePair {
    const axes: { s: ScorePair; w: number }[] = [{ s: parts.cost, w: weights.cost }];
    if (parts.time) axes.push({ s: parts.time, w: weights.time });
    if (parts.satisfaction) axes.push({ s: parts.satisfaction, w: weights.satisfaction });
    let wSum = axes.reduce((x, y) => x + y.w, 0);
    // 有効な軸の比率がすべて0の場合は均等に扱う
    const list = wSum === 0 ? axes.map((x) => ({ ...x, w: 1 })) : axes;
    if (wSum === 0) wSum = list.length;
    return {
      a: list.reduce((acc, x) => acc + x.s.a * x.w, 0) / wSum,
      b: list.reduce((acc, x) => acc + x.s.b * x.w, 0) / wSum,
    };
  },
};
