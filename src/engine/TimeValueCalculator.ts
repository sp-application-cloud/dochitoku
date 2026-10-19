/**
 * 時間価値の計算（仕様書 3章 / 31章）
 */

export const DEFAULT_HOURLY_VALUE = 1500;
export const HOURLY_VALUE_PRESETS = [500, 1000, 1500, 2000, 3000, 5000] as const;

export const TimeValueCalculator = {
  /**
   * 時間コスト ＝ 所要時間(分) ÷ 60 × 時間価値
   * 「時間をお金に換算しない」モードでは 0 円。
   */
  timeCost(minutes: number, hourlyValue: number, convertTimeToMoney = true): number {
    if (!convertTimeToMoney) return 0;
    return (minutes / 60) * hourlyValue;
  },

  minutesToHours(minutes: number): number {
    return minutes / 60;
  },
};
