import { DEFAULT_SETTINGS } from '../../engine/settings';
import {
  MAX_PER_CATEGORY,
  MAX_TOTAL,
  SAVED_CATEGORY_IDS,
  SavedComparison,
  addComparison,
  canSave,
  countByCategory,
  removeComparison,
  sanitize,
} from '../savedLogic';

let seq = 0;
const makeId = () => `id${++seq}`;
const item = (category: SavedComparison['category'], n: number) => ({
  category,
  title: `${category} ${n}`,
  headline: 'Aがおすすめ！',
  winner: 'A' as const,
  input: { n },
  settings: DEFAULT_SETTINGS,
});

function fill(category: SavedComparison['category'], count: number, list: SavedComparison[] = []) {
  for (let i = 0; i < count; i++) {
    const r = addComparison(list, item(category, i), new Date(), makeId);
    if (!r.ok) throw new Error('unexpected');
    list = r.list;
  }
  return list;
}

describe('保存した比較', () => {
  test('上限は各項目10件・全体50件', () => {
    expect(MAX_PER_CATEGORY).toBe(10);
    expect(SAVED_CATEGORY_IDS).toHaveLength(5);
    expect(MAX_TOTAL).toBe(50);
  });

  test('10件までは保存でき、11件目は保存できない', () => {
    const list = fill('product', 10);
    expect(countByCategory(list, 'product')).toBe(10);
    expect(canSave(list, 'product')).toBe(false);
    const r = addComparison(list, item('product', 99), new Date(), makeId);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.reason).toBe('limit');
    expect(r.list).toHaveLength(10);
  });

  test('上限は項目ごと：商品比較が10件でも他の項目は保存できる', () => {
    const list = fill('product', 10);
    expect(canSave(list, 'meal')).toBe(true);
    const r = addComparison(list, item('meal', 0), new Date(), makeId);
    expect(r.ok).toBe(true);
  });

  test('5項目すべて10件で合計50件、どの項目にも追加できない', () => {
    let list: SavedComparison[] = [];
    for (const c of SAVED_CATEGORY_IDS) list = fill(c, 10, list);
    expect(list).toHaveLength(50);
    for (const c of SAVED_CATEGORY_IDS) expect(addComparison(list, item(c, 99), new Date(), makeId).ok).toBe(false);
  });

  test('削除すると再び保存できる', () => {
    let list = fill('transport', 10);
    const target = list[3];
    list = removeComparison(list, target.id);
    expect(list).toHaveLength(9);
    expect(list.find((x) => x.id === target.id)).toBeUndefined();
    expect(addComparison(list, item('transport', 50), new Date(), makeId).ok).toBe(true);
  });

  test('新しいものが先頭に入る', () => {
    const list = fill('meal', 3);
    expect(list[0].title).toBe('meal 2');
  });

  test('同じ入力・同じ設定は重複として保存しない', () => {
    const list = fill('subscription', 1);
    const r = addComparison(list, item('subscription', 0), new Date(), makeId);
    expect(r.ok === false && r.reason).toBe('duplicate');
    // 設定（時間価値）が違えば別の比較として保存できる
    const r2 = addComparison(list, { ...item('subscription', 0), settings: { ...DEFAULT_SETTINGS, hourlyValue: 3000 } }, new Date(), makeId);
    expect(r2.ok).toBe(true);
  });

  test('端末データの読み込み：壊れたデータや上限超過分は除外', () => {
    const list = fill('purchase', 10);
    const raw = [...list, { ...list[0], id: 'extra' }, { foo: 1 }, null, { ...list[0], id: 'bad', category: 'unknown' }];
    const clean = sanitize(raw);
    expect(clean).toHaveLength(10);
    expect(sanitize('broken')).toEqual([]);
  });
});
