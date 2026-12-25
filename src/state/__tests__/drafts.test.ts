jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));

import { isPristine, mergeDraft } from '../drafts';

const initial = {
  period: '12',
  a: { label: '', fee: '', billing: 'monthly', satisfaction: undefined as number | undefined },
  b: { label: '', fee: '', billing: 'monthly', satisfaction: undefined as number | undefined },
};

describe('前回の入力（下書き）の復元', () => {
  test('保存した値を復元する', () => {
    const d = mergeDraft(initial, { period: '24', a: { label: '動画A', fee: '1500', billing: 'yearly' }, b: { fee: '1000' } });
    expect(d.period).toBe('24');
    expect(d.a).toMatchObject({ label: '動画A', fee: '1500', billing: 'yearly' });
    expect(d.b).toMatchObject({ label: '', fee: '1000', billing: 'monthly' });
  });

  test('今の入力欄にない項目や型の違う値は捨てる', () => {
    const d = mergeDraft(initial, { period: 24, unknown: 'x', a: { fee: '500', removedField: '1' } }) as Record<string, unknown>;
    expect(d.period).toBe('12');
    expect(d.unknown).toBeUndefined();
    expect((d.a as Record<string, unknown>).removedField).toBeUndefined();
    expect((d.a as Record<string, unknown>).fee).toBe('500');
  });

  test('満足度（初期値なし）は数値のときだけ復元する', () => {
    const d = mergeDraft(initial, { a: { satisfaction: 8 }, b: { satisfaction: 'x' } });
    expect(d.a.satisfaction).toBe(8);
    expect(d.b.satisfaction).toBeUndefined();
  });

  test('壊れたデータでは初期状態のまま', () => {
    expect(mergeDraft(initial, null)).toEqual(initial);
    expect(mergeDraft(initial, 'broken')).toEqual(initial);
    expect(mergeDraft(initial, [1, 2])).toEqual(initial);
  });

  test('何も入力していない状態の判定', () => {
    expect(isPristine(initial, { ...initial, a: { ...initial.a } })).toBe(true);
    expect(isPristine(initial, { ...initial, a: { ...initial.a, fee: '1' } })).toBe(false);
  });
});
