import { CANCEL_SUGGESTION, SubscriptionComparisonCalculator as S, SubscriptionInput } from '../SubscriptionComparisonCalculator';
import { expectPt, expectYen, lowerScores, settings } from './helpers';

const st = settings();
const run = (a: SubscriptionInput, b: SubscriptionInput, months = 12) => S.compare(a, b, st, months);

describe('サブスク比較 テストケース（仕様書 13章）', () => {
  test('12-1 年間料金 ＝ 月額×12＋年間追加料金', () => {
    expect(S.annualCost({ fee: 1000, annualExtra: 500 })).toBe(12500);
  });

  test('Case 1：1,500円/20h vs 1,000円/5h → 75円/h vs 200円/h、A', () => {
    const a = { fee: 1500, monthlyHours: 20 };
    const b = { fee: 1000, monthlyHours: 5 };
    expectYen(S.detail(a, st, 12).perHour, 75);
    expectYen(S.detail(b, st, 12).perHour, 200);
    const r = run(a, b);
    expect(r.winner).toBe('A');
    const e = lowerScores(75, 200);
    expectPt(r.scores.cost.a, e.a);
  });

  test('Case 2：500円/2h vs 1,000円/10h → 250円/h vs 100円/h、B', () => {
    const r = run({ fee: 500, monthlyHours: 2 }, { fee: 1000, monthlyHours: 10 });
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 150);
  });

  test('Case 3：1,000円/10回 vs 1,500円/30回 → 100円/回 vs 50円/回、B', () => {
    const r = run({ fee: 1000, monthlyUses: 10 }, { fee: 1500, monthlyUses: 30 });
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 50);
  });

  test('Case 4：同額 10h vs 20h → Bが2倍の利用時間', () => {
    const r = run({ fee: 1000, monthlyHours: 10 }, { fee: 1000, monthlyHours: 20 });
    expect(r.winner).toBe('B');
    expect(r.reasons.join()).toContain('Bは2倍の時間');
  });

  test('Case 5：1,500円/15h vs 900円/3h → 100円/h vs 300円/h、A', () => {
    const r = run({ fee: 1500, monthlyHours: 15 }, { fee: 900, monthlyHours: 3 });
    expect(r.winner).toBe('A');
  });

  test('Case 6：12,000円/年 vs 15,000円/年（利用時間同じ）→ A', () => {
    const r = run({ fee: 12000, billing: 'yearly', monthlyHours: 10 }, { fee: 15000, billing: 'yearly', monthlyHours: 10 });
    expect(r.winner).toBe('A');
    const r2 = run({ fee: 12000, billing: 'yearly' }, { fee: 15000, billing: 'yearly' });
    expect(r2.winner).toBe('A');
    expectYen(r2.moneyDiff, 3000);
  });

  test('Case 7：月額1,000円 vs 月額700円＋初期費用5,000円（1年）→ 12,000円 vs 13,400円、A', () => {
    expect(S.periodCost({ fee: 1000 }, 12)).toBe(12000);
    expect(S.periodCost({ fee: 700, initialFee: 5000 }, 12)).toBe(13400);
    const r = run({ fee: 1000 }, { fee: 700, initialFee: 5000 });
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 1400);
  });

  test('Case 8：月額1,000円（広告30分/月）vs 月額1,500円（広告なし）→ 削減750円 > 追加500円でB', () => {
    const r = run({ fee: 1000, overheadMinutesPerMonth: 30 }, { fee: 1500, overheadMinutesPerMonth: 0 });
    expect(r.winner).toBe('B');
    // 12か月：A 12,000＋9,000＝21,000円 / B 18,000円
    expectYen(r.moneyDiff, 3000);
    expect(r.reasons.join()).toContain('750円相当');
  });

  test('Case 9：無料/5h vs 1,000円/20h → 追加1,000円で15時間の利用価値として評価', () => {
    const r = run({ fee: 0, monthlyHours: 5 }, { fee: 1000, monthlyHours: 20 });
    expect(r.notes.join()).toContain('月1,000円多く払う代わりに、月15時間多く利用');
    expect(r.notes.join()).toContain('追加1時間あたり66.67円');
  });

  test('Case 10：利用しないサブスク（1,500円/0h）→ コスパ非常に低い・解約検討の提案（断定しない）', () => {
    const unused = { fee: 1500, monthlyHours: 0 };
    expect(S.usageWarning(unused)).toBe(CANCEL_SUGGESTION);
    expect(CANCEL_SUGGESTION).not.toContain('解約すべき');
    const r = run(unused, { fee: 1000, monthlyHours: 10 });
    expect(r.winner).toBe('B');
    expect(r.scores.cost.a).toBe(0);
    expect(r.notes.join()).toContain(CANCEL_SUGGESTION);
  });
});
