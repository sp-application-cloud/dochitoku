/**
 * 「どっち得？」計算エンジン 共通型定義
 * UIから独立した純粋なTypeScriptのみで構成する（仕様書 34章）。
 */

export type Winner = 'A' | 'B' | 'tie';

/** 値の良し悪しの向き */
export type Better = 'lower' | 'higher';

export interface ScorePair {
  a: number;
  b: number;
}

/** 価値観プロファイル（仕様書 25〜28章） */
export type ProfileId = 'balance' | 'saving' | 'time' | 'custom';

export interface Weights {
  /** コスパ比率（%） */
  cost: number;
  /** タイパ比率（%） */
  time: number;
  /** 満足度比率（%） */
  satisfaction: number;
}

/** ユーザー設定 */
export interface UserSettings {
  /** 時間価値（円/時間） */
  hourlyValue: number;
  /** 「時間をお金に換算しない」モードなら false（仕様書 31章） */
  convertTimeToMoney: boolean;
  /** ポイントを現金と同等に扱うか（仕様書 6章 Case 10） */
  pointsAsCash: boolean;
  profile: ProfileId;
  customWeights: Weights;
}

/** 結果画面で A/B を並べて表示する1行 */
export interface MetricRow {
  label: string;
  a: string;
  b: string;
  /** 有利な側（強調表示用） */
  better?: Winner;
}

export interface ComparisonResult {
  winner: Winner;
  labels: { a: string; b: string };
  scores: {
    cost: ScorePair;
    time?: ScorePair;
    satisfaction?: ScorePair;
    total: ScorePair;
  };
  /** 総合スコアでの勝者（参考） */
  totalScoreWinner: Winner;
  /** 実数値の一覧（スコアだけで判断させないため必ず表示する） */
  metrics: MetricRow[];
  /** 判定に用いた実質金額の差（絶対値, 円） */
  moneyDiff?: number;
  /** 差額の単位補足（例：「/時間」「（12か月）」） */
  moneyDiffUnit?: string;
  /** 所要時間の差（絶対値, 分） */
  timeDiffMinutes?: number;
  /** 時間が短い側 */
  fasterSide?: Winner;
  /** お得率（%） */
  savingRate?: number;
  /** 見出し（例：「Bがおすすめ！」） */
  headline: string;
  /** 判定理由（金額・時間・差額・差分時間を用いて説明する） */
  reasons: string[];
  /** 補足・注意 */
  notes: string[];
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
