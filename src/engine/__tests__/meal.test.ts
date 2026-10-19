import { MealComparisonCalculator as M } from '../MealComparisonCalculator';
import { expectPt, expectYen, lowerScores, settings } from './helpers';

/** [外食費, 外食時間, 食材費, 自炊時間, 時間価値, 外食実質, 自炊実質, 勝者, 差額] */
const cases: [string, number, number, number, number, number, number, number, 'A' | 'B', number][] = [
  ['Case 1', 1000, 20, 500, 60, 1500, 1500, 2000, 'A', 500],
  ['Case 2', 1500, 30, 500, 30, 1500, 2250, 1250, 'B', 1000],
  ['Case 3', 800, 60, 600, 30, 1500, 2300, 1350, 'B', 950],
  ['Case 4', 1000, 15, 400, 45, 1500, 1375, 1525, 'A', 150],
  ['Case 5', 2000, 20, 800, 60, 1500, 2500, 2300, 'B', 200],
  ['Case 6', 1200, 30, 300, 90, 1500, 1950, 2550, 'A', 600],
  ['Case 7', 700, 20, 500, 25, 1500, 1200, 1125, 'B', 75],
  ['Case 8', 1000, 10, 300, 40, 1500, 1250, 1300, 'A', 50],
  ['Case 9（時間価値500円/h）', 1000, 30, 500, 60, 500, 1250, 1000, 'B', 250],
  ['Case 10（時間価値3,000円/h）', 1000, 30, 500, 60, 3000, 2500, 3500, 'A', 1000],
];

describe('外食 vs 自炊 テストケース（仕様書 10章）', () => {
  test.each(cases)('%s', (_n, eat, eatMin, ing, cookMin, tv, expEat, expCook, win, diff) => {
    const r = M.compare({ price: eat, minutes: eatMin }, { ingredientCost: ing, cookMinutes: cookMin }, settings({ hourlyValue: tv }));
    expect(r.labels).toEqual({ a: '外食', b: '自炊' });
    expect(r.winner).toBe(win);
    expectYen(r.moneyDiff, diff);
    const real = r.metrics.find((m) => m.label === '実質コスト')!;
    expect(real.a.replace(/[,円]/g, '')).toBe(String(expEat));
    expect(real.b.replace(/[,円]/g, '')).toBe(String(expCook));
    const exp = lowerScores(expEat, expCook);
    expectPt(r.scores.cost.a, exp.a);
    expectPt(r.scores.cost.b, exp.b);
    const expT = lowerScores(eatMin, cookMin);
    expectPt(r.scores.time!.a, expT.a);
  });

  test('11章：時間価値を変えると勝者が変わる（Case 9 / Case 10）', () => {
    const eat = { price: 1000, minutes: 30 };
    const cook = { ingredientCost: 500, cookMinutes: 60 };
    expect(M.compare(eat, cook, settings({ hourlyValue: 500 })).winner).toBe('B');
    expect(M.compare(eat, cook, settings({ hourlyValue: 3000 })).winner).toBe('A');
  });

  test('SPEC_NOTES 3.：おすすめは実質コスト、総合スコアは参考指標。食い違うときは注記', () => {
    const r = M.compare({ price: 1000, minutes: 30 }, { ingredientCost: 500, cookMinutes: 60 }, settings({ hourlyValue: 500 }));
    expect(r.winner).toBe('B'); // 実質コスト：外食1,250円 / 自炊1,000円
    expect(r.headline).toBe('自炊がおすすめ！');
    expect(r.totalScoreWinner).toBe('A'); // 総合スコアは外食が上回る
    expect(r.notes).toContain(
      '実質コストでは自炊の方が有利です。総合スコアでは外食が上回っています。時間を含めた総合評価では外食が有利になる結果です。',
    );
    // 満足度を入れた場合は「時間や満足度」
    const r2 = M.compare({ price: 1000, minutes: 30, satisfaction: 8 }, { ingredientCost: 500, cookMinutes: 60, satisfaction: 6 }, settings({ hourlyValue: 500 }));
    expect(r2.winner).toBe('B');
    expect(r2.notes.join()).toContain('時間や満足度を含めた総合評価では外食が有利になる結果です。');
  });

  test('SPEC_NOTES 3.：おすすめと総合スコアが一致する場合は注記なし', () => {
    const r = M.compare({ price: 1000, minutes: 20 }, { ingredientCost: 500, cookMinutes: 60 }, settings());
    expect(r.winner).toBe('A');
    expect(r.totalScoreWinner).toBe('A');
    expect(r.notes.join()).not.toContain('総合スコアでは');
  });

  test('9章：自炊は調理＋買い物＋洗い物の時間を合算する', () => {
    const r = M.compare(
      { price: 1000, minutes: 20 },
      { ingredientCost: 500, cookMinutes: 30, shoppingMinutes: 20, dishMinutes: 10 },
      settings(),
    );
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 500);
  });

  test('31章：時間を換算しないモードでは金額のみで比較し、タイパは別途計算', () => {
    const r = M.compare({ price: 1000, minutes: 20 }, { ingredientCost: 500, cookMinutes: 60 }, settings({ convertTimeToMoney: false }));
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 500);
    expectPt(r.scores.time!.a, 75);
  });

  test('勝者が入れ替わる時間価値を提示する', () => {
    const r = M.compare({ price: 1000, minutes: 30 }, { ingredientCost: 500, cookMinutes: 60 }, settings());
    expect(r.notes.join()).toContain('約1,000円/h');
  });
});
