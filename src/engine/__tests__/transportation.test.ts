import { TransportationCalculator as T, TransportInput } from '../TransportationCalculator';
import { expectPt, expectYen, lowerScores, settings } from './helpers';

const run = (a: TransportInput, b: TransportInput, tv = 1500) => T.compare(a, b, settings({ hourlyValue: tv }));
const real = (r: ReturnType<typeof run>) => r.metrics.find((m) => m.label === '実質コスト')!;

describe('移動比較 テストケース（仕様書 15章）', () => {
  test('Case 1：電車500円/60分 vs 車300円/30分 → 2,000円 vs 1,050円で車', () => {
    const r = run({ label: '電車', fare: 500, minutes: 60 }, { label: '車', fuel: 300, minutes: 30 });
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 950);
    const e = lowerScores(2000, 1050);
    expectPt(r.scores.cost.a, e.a);
  });

  test('Case 2：電車500円/30分 vs 車1,000円/15分 → 1,250円 vs 1,375円で電車', () => {
    const r = run({ fare: 500, minutes: 30 }, { fuel: 1000, minutes: 15 });
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 125);
  });

  test('Case 3：徒歩0円/60分 vs 自転車0円/20分 → 金額同等・タイパは自転車', () => {
    const r = run({ label: '徒歩', minutes: 60 }, { label: '自転車', minutes: 20 });
    expect(r.winner).toBe('B');
    expect(r.fasterSide).toBe('B');
    expectPt(r.scores.time!.b, 75);
    // 時間を換算しない場合、金額は同等
    const r2 = T.compare({ label: '徒歩', minutes: 60 }, { label: '自転車', minutes: 20 }, settings({ convertTimeToMoney: false }));
    expect(r2.winner).toBe('tie');
    expect(r2.reasons.join()).toContain('タイパは自転車');
  });

  test('Case 4：バス300円/40分 vs 徒歩0円/60分（1,000円/h）→ 966.67円 vs 1,000円、バスが約33円有利', () => {
    const r = run({ fare: 300, minutes: 40 }, { minutes: 60 }, 1000);
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 33.33);
    expect(real(r).a).toBe('966.67円');
  });

  test('Case 5：タクシー2,000円/15分 vs 電車500円/60分（2,000円/h）→ 同等', () => {
    const r = run({ fare: 2000, minutes: 15 }, { fare: 500, minutes: 60 }, 2000);
    expect(r.winner).toBe('tie');
    expectYen(r.moneyDiff, 0);
  });

  test('Case 6：車500円/40分 vs 電車800円/30分（1,000円/h）→ 1,166.67円 vs 1,300円で車', () => {
    const r = run({ fuel: 500, minutes: 40 }, { fare: 800, minutes: 30 }, 1000);
    expect(r.winner).toBe('A');
    expect(real(r).a).toBe('1,166.67円');
  });

  test('Case 7：車1,500円/30分 vs 電車500円/60分（3,000円/h）→ 3,000円 vs 3,500円で車', () => {
    const r = run({ fuel: 1500, minutes: 30 }, { fare: 500, minutes: 60 }, 3000);
    expect(r.winner).toBe('A');
    expectYen(r.moneyDiff, 500);
  });

  test('Case 8：同条件で時間価値500円/h → 1,750円 vs 1,000円で電車', () => {
    const r = run({ fuel: 1500, minutes: 30 }, { fare: 500, minutes: 60 }, 500);
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 750);
  });

  test('Case 9：駐車料金あり 車(300+800)/30分 vs 電車500円/45分 → 1,850円 vs 1,625円で電車', () => {
    const r = run({ fuel: 300, parking: 800, minutes: 30 }, { fare: 500, minutes: 45 });
    expect(T.totalCost({ fuel: 300, parking: 800, minutes: 30 })).toBe(1100);
    expect(r.winner).toBe('B');
    expectYen(r.moneyDiff, 225);
  });

  test('Case 10：高速(1,000+1,500)/60分 vs 一般道500円/120分（2,000円/h）→ 4,500円で同等', () => {
    const r = run({ fuel: 1000, other: 1500, minutes: 60 }, { fuel: 500, minutes: 120 }, 2000);
    expect(r.winner).toBe('tie');
    expectYen(r.moneyDiff, 0);
  });
});
