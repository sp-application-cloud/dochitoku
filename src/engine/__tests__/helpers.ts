import { DEFAULT_SETTINGS } from '../settings';
import { UserSettings } from '../types';

/** 金額の許容誤差 ±1円（仕様書 35章） */
export function expectYen(actual: number | undefined, expected: number) {
  expect(actual).toBeDefined();
  expect(Math.abs((actual as number) - expected)).toBeLessThanOrEqual(1);
}

/** 割合・スコアの許容誤差 ±0.1ポイント（仕様書 35章） */
export function expectPt(actual: number | undefined, expected: number) {
  expect(actual).toBeDefined();
  expect(Math.abs((actual as number) - expected)).toBeLessThanOrEqual(0.1 + 1e-9);
}

/** 低いほど良い値の期待スコア */
export function lowerScores(a: number, b: number) {
  return { a: (b / (a + b)) * 100, b: (a / (a + b)) * 100 };
}

export function settings(overrides: Partial<UserSettings> = {}): UserSettings {
  return { ...DEFAULT_SETTINGS, ...overrides };
}
