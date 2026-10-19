import { describe, expect, test } from '@jest/globals';
import { addDays, classifyDue, dueLabel } from '../logic/dates';
import { findDuplicates, matchesQuery } from '../logic/duplicate';
import { availableActions, canTransition } from '../logic/errandMachine';
import { formatQuantity } from '../logic/format';
import { boundingBox, distanceMeters, formatDistance } from '../logic/geo';
import { addressOf, buildOverpassQuery, categoryOf, nameOf, parseOverpass } from '../logic/osm';
import { parsePrice, validateProduct } from '../logic/validation';
import { OPEN_ERRAND_STATUSES } from '../types';

const v = (name: string, q = '', b = '') => validateProduct({ name, quantityText: q, budgetText: b });

describe('入力チェック', () => {
  test('商品名が空なら登録不可（ERR-01）', () => {
    expect(v('').nameError).not.toBeNull();
    expect(v('   ').isValid).toBe(false);
  });
  test('商品名の前後空白を除去する', () => {
    expect(v('  牛乳  ').name).toBe('牛乳');
  });
  test('数量0以下・数値以外は登録不可（ERR-02）', () => {
    expect(v('牛乳', '0').quantityError).not.toBeNull();
    expect(v('牛乳', '-1').quantityError).not.toBeNull();
    expect(v('牛乳', 'abc').quantityError).not.toBeNull();
  });
  test('数量未入力は1、全角数字・小数も可', () => {
    expect(v('牛乳', '').quantity).toBe(1);
    expect(v('牛乳', '２').quantity).toBe(2);
    expect(v('牛肉', '1.5').quantity).toBe(1.5);
  });
  test('予算は0以上の整数', () => {
    expect(v('牛乳', '', '').budget).toBeNull();
    expect(v('牛乳', '', '1,000').budget).toBe(1000);
    expect(v('牛乳', '', '-5').budgetError).not.toBeNull();
    expect(v('牛乳', '', '1.5').budgetError).not.toBeNull();
  });
  test('金額のパース', () => {
    expect(parsePrice('298')).toEqual({ value: 298, error: null });
    expect(parsePrice('')).toEqual({ value: null, error: null });
    expect(parsePrice('-1').error).not.toBeNull();
  });
});

describe('重複検知', () => {
  const existing = [
    { id: 1, name: '牛乳 1L' },
    { id: 2, name: '卵' },
    { id: 3, name: 'トイレットペーパー' },
  ];
  test('同一または類似の商品を検出する', () => {
    expect(findDuplicates('牛乳', existing).map((c) => c.id)).toEqual([1]);
    expect(findDuplicates('卵', existing).map((c) => c.id)).toEqual([2]);
    expect(findDuplicates('といれっとぺーぱー', existing).map((c) => c.id)).toEqual([3]);
  });
  test('全角半角・大文字小文字を吸収する', () => {
    expect(findDuplicates('abc洗剤', [{ id: 1, name: 'ＡＢＣ洗剤' }])).toHaveLength(1);
  });
  test('無関係な商品は検出しない', () => {
    expect(findDuplicates('キャベツ', existing)).toHaveLength(0);
    expect(findDuplicates('', existing)).toHaveLength(0);
  });
  test('自分自身は除外する', () => {
    expect(findDuplicates('卵', existing, 2)).toHaveLength(0);
  });
  test('検索の部分一致', () => {
    expect(matchesQuery('ぎゅう', 'ギュウニュウ')).toBe(true);
    expect(matchesQuery('', 'x')).toBe(true);
    expect(matchesQuery('パン', '牛乳', null)).toBe(false);
  });
});

describe('おつかいの状態遷移', () => {
  test('定義どおりの遷移', () => {
    expect(canTransition('REQUESTED', 'ACKNOWLEDGED')).toBe(true);
    expect(canTransition('ACKNOWLEDGED', 'SHOPPING')).toBe(true);
    expect(canTransition('SHOPPING', 'COMPLETED')).toBe(true);
    expect(canTransition('REQUESTED', 'COMPLETED')).toBe(false);
    expect(canTransition('REQUESTED', 'SHOPPING')).toBe(false);
  });
  test('未完了ならキャンセル可、完了後は不可', () => {
    OPEN_ERRAND_STATUSES.forEach((s) => expect(canTransition(s, 'CANCELLED')).toBe(true));
    expect(canTransition('COMPLETED', 'CANCELLED')).toBe(false);
    expect(canTransition('CANCELLED', 'CANCELLED')).toBe(false);
  });
  test('状態ごとのボタン', () => {
    expect(availableActions('REQUESTED')).toEqual(['ACKNOWLEDGE', 'CANCEL']);
    expect(availableActions('COMPLETED')).toEqual([]);
  });
});

describe('距離・日付・表示', () => {
  test('距離計算（東京駅→新宿駅 約6.1km）', () => {
    const d = distanceMeters(35.681236, 139.767125, 35.690921, 139.700258);
    expect(d).toBeGreaterThan(5900);
    expect(d).toBeLessThan(6400);
  });
  test('バウンディングボックスと距離表示', () => {
    const b = boundingBox(35, 139, 1000);
    expect(b.minLat < 35 && b.maxLat > 35 && b.minLng < 139 && b.maxLng > 139).toBe(true);
    expect(formatDistance(500)).toBe('500m');
    expect(formatDistance(1500)).toBe('1.5km');
  });
  test('数量の表示', () => {
    expect(formatQuantity(2, '個')).toBe('2個');
    expect(formatQuantity(1.5, 'kg')).toBe('1.5kg');
    expect(formatQuantity(3, null)).toBe('3');
  });
  test('期限の分類', () => {
    const today = '2026-10-10';
    expect(classifyDue('2026-10-09', today)).toBe('OVERDUE');
    expect(classifyDue(today, today)).toBe('TODAY');
    expect(classifyDue('2026-10-13', today)).toBe('SOON');
    expect(classifyDue('2026-10-14', today)).toBe('LATER');
    expect(classifyDue(null, today)).toBe('NONE');
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(dueLabel('2026-10-11', today)).toBe('明日まで');
  });
});

describe('OpenStreetMap', () => {
  test('カテゴリの対応', () => {
    expect(categoryOf({ shop: 'supermarket' })).toBe('SUPERMARKET');
    expect(categoryOf({ shop: 'convenience' })).toBe('CONVENIENCE');
    expect(categoryOf({ amenity: 'pharmacy' })).toBe('DRUGSTORE');
    expect(categoryOf({ shop: 'doityourself' })).toBe('HOME_CENTER');
    expect(categoryOf({ shop: 'books' })).toBe('OTHER');
  });
  test('店舗名と住所', () => {
    const tags = {
      name: 'Super A', 'name:ja': 'スーパーA', branch: '駅前店',
      'addr:province': '東京都', 'addr:city': '千代田区', 'addr:quarter': '丸の内', 'addr:block_number': '1',
    };
    expect(nameOf(tags)).toBe('スーパーA 駅前店');
    expect(addressOf(tags)).toBe('東京都千代田区丸の内1');
    expect(nameOf({ shop: 'supermarket' })).toBeNull();
  });
  test('Overpass クエリ', () => {
    const q = buildOverpassQuery(35, 139, 1000, ['SUPERMARKET', 'DRUGSTORE']);
    expect(q).toContain('around:1000,35.000000,139.000000');
    expect(q).toContain('supermarket');
    expect(q).toContain('pharmacy');
    expect(q).not.toContain('convenience');
  });
  test('Overpass 応答の変換（名前なし・重複は除外）', () => {
    const r = parseOverpass({
      elements: [
        { type: 'node', id: 1, lat: 35, lon: 139, tags: { shop: 'supermarket', name: 'A' } },
        { type: 'way', id: 2, center: { lat: 35.1, lon: 139.1 }, tags: { shop: 'convenience', name: 'B', opening_hours: '24/7' } },
        { type: 'node', id: 3, lat: 35, lon: 139, tags: { shop: 'supermarket' } },
        { type: 'node', id: 1, lat: 35, lon: 139, tags: { shop: 'supermarket', name: 'A' } },
      ],
    });
    expect(r.map((s) => s.externalId)).toEqual(['osm:node/1', 'osm:way/2']);
    expect(r[1].openingHours).toBe('24/7');
  });
});
