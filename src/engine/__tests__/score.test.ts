import { ScoreCalculator, PROFILES } from '../ScoreCalculator';
import { TimeValueCalculator, DEFAULT_HOURLY_VALUE, HOURLY_VALUE_PRESETS } from '../TimeValueCalculator';
import { ValidationError } from '../types';
import { expectPt, expectYen } from './helpers';

describe('TimeValueCalculator（仕様書 3章・31章）', () => {
  test('初期値は1,500円/h、選択肢は6種', () => {
    expect(DEFAULT_HOURLY_VALUE).toBe(1500);
    expect([...HOURLY_VALUE_PRESETS]).toEqual([500, 1000, 1500, 2000, 3000, 5000]);
  });
  test('30分・1,500円/h → 750円', () => {
    expectYen(TimeValueCalculator.timeCost(30, 1500), 750);
  });
  test('時間を換算しないモードでは0円', () => {
    expect(TimeValueCalculator.timeCost(30, 1500, false)).toBe(0);
  });
});

describe('ScoreCalculator（仕様書 21〜30章）', () => {
  test('22章の例：1,000円 vs 2,000円 → 66.7点 / 33.3点', () => {
    const s = ScoreCalculator.relative(1000, 2000, 'lower');
    expectPt(s.a, 66.7);
    expectPt(s.b, 33.3);
  });
  test('高いほど良い値', () => {
    const s = ScoreCalculator.relative(600, 400, 'higher');
    expectPt(s.a, 60);
    expectPt(s.b, 40);
  });
  test('両方0なら50点ずつ', () => {
    expect(ScoreCalculator.relative(0, 0, 'lower')).toEqual({ a: 50, b: 50 });
  });
  test('差が3%未満は「ほぼ同等」（23章）', () => {
    expect(ScoreCalculator.judge(1000, 1029, 'lower')).toBe('tie');
    expect(ScoreCalculator.judge(1000, 1040, 'lower')).toBe('A');
  });
  test('満足度 8 / 6 → 80点 / 60点（29章）', () => {
    expect(ScoreCalculator.satisfaction(8, 6)).toEqual({ a: 80, b: 60 });
    expect(() => ScoreCalculator.satisfaction(0, 5)).toThrow(ValidationError);
  });
  test('プロファイル比率（25〜27章）', () => {
    expect(PROFILES.balance).toEqual({ cost: 40, time: 40, satisfaction: 20 });
    expect(PROFILES.saving).toEqual({ cost: 70, time: 20, satisfaction: 10 });
    expect(PROFILES.time).toEqual({ cost: 20, time: 70, satisfaction: 10 });
  });
  test('総合スコア：コスパ×0.4＋タイパ×0.4＋満足度×0.2', () => {
    const t = ScoreCalculator.total(
      { cost: { a: 72, b: 91 }, time: { a: 64, b: 86 }, satisfaction: { a: 80, b: 60 } },
      PROFILES.balance,
    );
    expectPt(t.a, 72 * 0.4 + 64 * 0.4 + 80 * 0.2);
    expectPt(t.b, 91 * 0.4 + 86 * 0.4 + 60 * 0.2);
  });
  test('満足度なしは除外して按分し直す（30章：コスパ50%・タイパ50%）', () => {
    const t = ScoreCalculator.total({ cost: { a: 70, b: 30 }, time: { a: 40, b: 60 } }, PROFILES.balance);
    expectPt(t.a, 55);
    expectPt(t.b, 45);
  });
  test('カスタム比率の合計が100%でなければエラー（28章）', () => {
    expect(() => ScoreCalculator.validateWeights({ cost: 50, time: 30, satisfaction: 10 })).toThrow(ValidationError);
    expect(() => ScoreCalculator.validateWeights({ cost: 50, time: 30, satisfaction: 20 })).not.toThrow();
  });
});
