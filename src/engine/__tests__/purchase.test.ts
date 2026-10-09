import { PurchaseCalculator as P, PurchaseInput } from '../PurchaseCalculator';
import { expectPt, expectYen, settings } from './helpers';

const base: Omit<PurchaseInput, 'price' | 'savedMinutesPerUse' | 'frequency' | 'frequencyUnit'> = { yearsOfUse: 5 };
const d = (p: Partial<PurchaseInput> & Pick<PurchaseInput, 'price' | 'savedMinutesPerUse' | 'frequency' | 'frequencyUnit'>, tv = 1500) =>
  P.detail({ ...base, ...p }, settings({ hourlyValue: tv }));

describe('買う vs 買わない テストケース（仕様書 19章）', () => {
  test('18章の例：価格30,000円・年間便益10,000円 → 3年', () => {
    const x = P.detail({ price: 30000, savedMinutesPerUse: 0, frequency: 0, frequencyUnit: 'year', otherAnnualSavings: 10000, yearsOfUse: 5 }, settings());
    expectPt(x.breakEvenYears, 3);
  });

  test('Case 1：ロボット掃除機 30,000円・1回30分・週3回 → 年156回・78時間・117,000円・約0.26年', () => {
    // SPEC_NOTES.md 1.：「週3回」を正として年間利用回数を156回に修正（年間利用回数 ＝ 週あたり回数 × 52）
    const x = d({ price: 30000, savedMinutesPerUse: 30, frequency: 3, frequencyUnit: 'week' });
    expect(x.usesPerYear).toBe(156);
    expectPt(x.annualSavedHours, 78);
    expectYen(x.annualBenefit, 117000);
    expectPt(x.breakEvenYears, 0.26);
    const r = P.compare({ price: 30000, savedMinutesPerUse: 30, frequency: 3, frequencyUnit: 'week', yearsOfUse: 5 }, settings());
    expect(r.winner).toBe('A');
    expect(r.reasons.join()).toContain('週3回（年156回）');
    expect(r.reasons.join()).toContain('約0.26年で購入価格の元が取れます');
  });

  test('Case 2：50,000円・10分・週2回 → 104回・17.33時間・26,000円・約1.92年', () => {
    const x = d({ price: 50000, savedMinutesPerUse: 10, frequency: 2, frequencyUnit: 'week' });
    expect(x.usesPerYear).toBe(104);
    expectPt(x.annualSavedHours, 17.33);
    expectYen(x.annualBenefit, 26000);
    expectPt(x.breakEvenYears, 1.92);
  });

  test('Case 3：10,000円・5分・週1回 → 4.33時間・6,500円・約1.54年', () => {
    const x = d({ price: 10000, savedMinutesPerUse: 5, frequency: 1, frequencyUnit: 'week' });
    expectPt(x.annualSavedHours, 4.33);
    expectYen(x.annualBenefit, 6500);
    expectPt(x.breakEvenYears, 1.54);
  });

  test('Case 4：100,000円・60分・週5回 → 260時間・390,000円・約0.26年', () => {
    const x = d({ price: 100000, savedMinutesPerUse: 60, frequency: 5, frequencyUnit: 'week' });
    expectPt(x.annualSavedHours, 260);
    expectYen(x.annualBenefit, 390000);
    expectPt(x.breakEvenYears, 0.26);
  });

  test('Case 5：30,000円・5分・週1回 → 約4.62年。使用予定3年なら回収できない可能性が高い', () => {
    const input: PurchaseInput = { price: 30000, savedMinutesPerUse: 5, frequency: 1, frequencyUnit: 'week', yearsOfUse: 3 };
    const r = P.compare(input, settings());
    expectYen(r.detail.annualBenefit, 6500);
    expectPt(r.detail.breakEvenYears, 4.62);
    expect(r.reasons.join()).toContain('購入価格を回収できない可能性が高い');
    expect(r.winner).toBe('B');
  });

  test('Case 6：維持費あり 50,000円・年間便益30,000円・維持費5,000円 → 純25,000円・2年', () => {
    const x = P.detail(
      { price: 50000, savedMinutesPerUse: 0, frequency: 0, frequencyUnit: 'year', otherAnnualSavings: 30000, annualMaintenance: 5000, yearsOfUse: 5 },
      settings(),
    );
    expectYen(x.netAnnualBenefit, 25000);
    expectPt(x.breakEvenYears, 2);
  });

  test('Case 7：20,000円・月1回・30分 → 6時間・9,000円・約2.22年', () => {
    const x = d({ price: 20000, savedMinutesPerUse: 30, frequency: 1, frequencyUnit: 'month' });
    expectPt(x.annualSavedHours, 6);
    expectYen(x.annualBenefit, 9000);
    expectPt(x.breakEvenYears, 2.22);
  });

  // Case 8 / 9：年間節約40時間（例：1回40分×年60回）
  test('Case 8：時間価値500円/h → 年間便益20,000円・1.5年', () => {
    const x = d({ price: 30000, savedMinutesPerUse: 40, frequency: 60, frequencyUnit: 'year' }, 500);
    expectPt(x.annualSavedHours, 40);
    expectYen(x.annualBenefit, 20000);
    expectPt(x.breakEvenYears, 1.5);
  });

  test('Case 9：時間価値3,000円/h → 年間便益120,000円・0.25年', () => {
    const x = d({ price: 30000, savedMinutesPerUse: 40, frequency: 60, frequencyUnit: 'year' }, 3000);
    expectYen(x.annualBenefit, 120000);
    expectPt(x.breakEvenYears, 0.25);
  });

  test('Case 10：100,000円・年10時間・1,000円/h・5年 → 総便益50,000円、買わない方が50,000円有利', () => {
    const r = P.compare(
      { price: 100000, savedMinutesPerUse: 60, frequency: 10, frequencyUnit: 'year', yearsOfUse: 5 },
      settings({ hourlyValue: 1000 }),
    );
    expectYen(r.detail.totalBenefit, 50000);
    expectYen(r.detail.netProfit, -50000);
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 50000);
    expect(r.reasons.join()).toContain('買わない方が50,000円有利');
  });

  test('31章：時間を換算しないモードでは時間便益は0円', () => {
    const x = P.detail({ price: 30000, savedMinutesPerUse: 30, frequency: 78, frequencyUnit: 'year', yearsOfUse: 5 }, settings({ convertTimeToMoney: false }));
    expect(x.annualBenefit).toBe(0);
    expect(x.breakEvenYears).toBe(Infinity);
  });
});
