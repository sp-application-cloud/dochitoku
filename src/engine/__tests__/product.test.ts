import { ProductComparisonCalculator as P, ProductInput } from '../ProductComparisonCalculator';
import { ValidationError } from '../types';
import { expectPt, expectYen, lowerScores, settings } from './helpers';

const s = settings();
const cmp = (a: ProductInput, b: ProductInput, st = s) => P.compare(a, b, st);

describe('商品比較 テストケース（仕様書 6章）', () => {
  test('5-2 単価：500g・300円 → 0.6円/g', () => {
    expect(P.detail({ price: 300, quantity: 500, unit: 'g' }, true, 1).unitPrice).toBeCloseTo(0.6);
  });

  test('Case 1：ペットボトル 500ml/150円 vs 2L/198円 → Bが67.0%安い', () => {
    const r = cmp({ price: 150, quantity: 500, unit: 'ml' }, { price: 198, quantity: 2, unit: 'L' });
    const a = P.detail({ price: 150, quantity: 500, unit: 'ml' }, true, 1000);
    const b = P.detail({ price: 198, quantity: 2, unit: 'L' }, true, 1000);
    expectYen(a.displayUnitPrice, 300);
    expectYen(b.displayUnitPrice, 99);
    expect(r.winner).toBe('B');
    expectPt(r.savingRate, 67.0);
    const exp = lowerScores(300, 99);
    expectPt(r.scores.cost.a, exp.a);
    expectPt(r.scores.cost.b, exp.b);
  });

  test('Case 2：ティッシュ 5箱/400円 vs 5箱/350円 → Bが50円安い', () => {
    const r = cmp({ price: 400, quantity: 5, unit: '箱' }, { price: 350, quantity: 5, unit: '箱' });
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 50);
  });

  test('Case 3：300g/500円 vs 1kg/1,400円 → 166.67円/100g vs 140円/100g、Bが16.0%安い', () => {
    const r = cmp({ price: 500, quantity: 300, unit: 'g' }, { price: 1400, quantity: 1, unit: 'kg' });
    expectYen(P.detail({ price: 500, quantity: 300, unit: 'g' }, true, 100).displayUnitPrice, 166.67);
    expectYen(P.detail({ price: 1400, quantity: 1, unit: 'kg' }, true, 100).displayUnitPrice, 140);
    expect(r.winner).toBe('B');
    expectPt(r.savingRate, 16.0);
  });

  test('Case 4：10個/1,000円 vs 20個/1,600円 → 100円/個 vs 80円/個でB', () => {
    const r = cmp({ price: 1000, quantity: 10, unit: '個' }, { price: 1600, quantity: 20, unit: '個' });
    expect(r.winner).toBe('B');
    expectPt(r.savingRate, 20);
    expect(r.metrics.find((m) => m.label.startsWith('単価'))).toMatchObject({ a: '100円', b: '80円' });
  });

  test('Case 5：価格同じ 500ml vs 600ml → Bが20%多い', () => {
    const r = cmp({ price: 200, quantity: 500, unit: 'ml' }, { price: 200, quantity: 600, unit: 'ml' });
    expect(r.winner).toBe('B');
    expect(r.reasons.join()).toContain('20.0%多く');
  });

  test('Case 6：高いが大容量 500ml/150円 vs 1L/280円 → 300円/L vs 280円/LでB', () => {
    const r = cmp({ price: 150, quantity: 500, unit: 'ml' }, { price: 280, quantity: 1, unit: 'L' });
    expect(r.winner).toBe('B');
  });

  test('Case 7：小容量の方が安い 100ml/100円 vs 1L/1,200円 → A', () => {
    const r = cmp({ price: 100, quantity: 100, unit: 'ml' }, { price: 1200, quantity: 1, unit: 'L' });
    expect(r.winner).toBe('A');
  });

  test('Case 8：同一価格・同一容量 → 同点', () => {
    const r = cmp({ price: 150, quantity: 500, unit: 'ml' }, { price: 150, quantity: 500, unit: 'ml' });
    expect(r.winner).toBe('tie');
    expect(r.scores.cost).toEqual({ a: 50, b: 50 });
  });

  test('Case 9：1,000円の20%OFF vs 850円 → A実売800円、Aが50円安い', () => {
    const r = cmp(
      { price: 1000, discountPercent: 20, quantity: 1, unit: '個' },
      { price: 850, quantity: 1, unit: '個' },
    );
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 50);
  });

  test('Case 10：10,000円・10%pt vs 9,500円・5%pt → A 9,000円相当 / B 9,025円相当', () => {
    const a = { price: 10000, pointPercent: 10, quantity: 1, unit: '個' as const };
    const b = { price: 9500, pointPercent: 5, quantity: 1, unit: '個' as const };
    expectYen(P.detail(a, true, 1).effectivePrice, 9000);
    expectYen(P.detail(b, true, 1).effectivePrice, 9025);
    const r = cmp(a, b);
    // 25円差は 9,025円に対して0.28%のため「ほぼ同等」判定となる（同点ルール 23章）
    expectYen(r.moneyDiff, 25);
    expect(r.winner).toBe('tie');
    // SPEC_NOTES.md 2.：判定は「ほぼ同等」、理由には「Aの方が25円安い」（金額差と判定基準を分離）
    expect(r.headline).toBe('ほぼ同等です');
    expect(r.reasons.join()).toContain('Aの方が25円安いですが、差は0.28%程度のため、金額差としてはほぼ同等と判断します。');
    expect(r.scores.cost.a).toBeGreaterThan(r.scores.cost.b);
  });

  test('Case 10：ポイントを現金扱いしない設定では実質価格に反映しない', () => {
    const a = { price: 10000, pointPercent: 10, quantity: 1, unit: '個' as const };
    const b = { price: 9500, pointPercent: 5, quantity: 1, unit: '個' as const };
    const r = cmp(a, b, settings({ pointsAsCash: false }));
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 500);
  });

  test('5-3 単位換算：異なる種類の単位はエラー', () => {
    expect(() => cmp({ price: 100, quantity: 1, unit: 'kg' }, { price: 100, quantity: 1, unit: 'L' })).toThrow(ValidationError);
  });
});
