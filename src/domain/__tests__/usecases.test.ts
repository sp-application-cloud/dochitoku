import { describe, expect, test } from '@jest/globals';
import { createInitialDb, Db, nextId, values } from '../../data/db';
import { ExternalStore, Id, ProductStatus } from '../types';
import { saveErrand, transitionErrand } from '../usecases/errands';
import { deleteProduct, emptyProductForm, purchaseProduct, saveProduct } from '../usecases/products';
import { abandonShopping, completeShopping, sessionItems, startShopping, toggleShoppingItem } from '../usecases/shopping';
import { deleteStore, importExternalStore, saveStore } from '../usecases/stores';
import { addCategory, deleteCategory, deleteUser } from '../usecases/settings';

const NOW = 1_000_000;

function newDb() {
  return createInitialDb(NOW);
}
function addStore(db: Db, name: string, lat: number | null = null, lng: number | null = null): Id {
  const r = saveStore(db, NOW, { id: null, name, category: 'SUPERMARKET', address: '', phone: '', openingHours: '', memo: '', latitude: lat, longitude: lng });
  if (r.kind !== 'saved') throw new Error();
  return r.storeId;
}
function addProduct(db: Db, name: string, storeId: Id | null = null, quantity = 1): Id {
  const id = nextId(db, 'product');
  db.products[id] = {
    id, name, categoryId: null, quantity, unit: null, storeId, budget: null, priority: 'MEDIUM', status: 'PLANNED',
    dueDate: null, assigneeId: null, memo: null, createdAt: NOW, updatedAt: NOW, purchasedAt: null,
  };
  return id;
}
function addErrand(db: Db, productId: Id, storeId: Id | null = null): Id {
  const r = saveErrand(db, NOW, { id: null, productId, newProductName: '', quantityText: '1', unit: '', requesterId: 1, assigneeId: null, storeId, dueDate: null, memo: '' });
  if (r.kind !== 'saved') throw new Error(JSON.stringify(r));
  return r.errandId;
}
const status = (db: Db, id: Id): ProductStatus => db.products[id].status;

describe('商品', () => {
  test('初期データ（自分・カテゴリ・通知設定）', () => {
    const db = newDb();
    expect(values(db.users).map((u) => u.name)).toEqual(['自分']);
    expect(values(db.categories)).toHaveLength(5);
    expect(db.notificationSettings).toHaveLength(5);
  });

  test('商品名だけで登録できる（US-01）', () => {
    const db = newDb();
    const r = saveProduct(db, NOW, emptyProductForm({ name: '牛乳', quantityText: '' }));
    expect(r.kind).toBe('saved');
    const p = values(db.products)[0];
    expect([p.name, p.quantity, p.status]).toEqual(['牛乳', 1, 'PLANNED']);
  });

  test('空の商品名は保存されない', () => {
    const db = newDb();
    expect(saveProduct(db, NOW, emptyProductForm({ name: ' ' })).kind).toBe('invalid');
    expect(values(db.products)).toHaveLength(0);
  });

  test('重複登録時に警告され、数量を統合・別商品として登録できる', () => {
    const db = newDb();
    const id = addProduct(db, '牛乳', null, 1);
    expect(saveProduct(db, NOW, emptyProductForm({ name: '牛乳', quantityText: '2' })).kind).toBe('duplicate');
    const merged = saveProduct(db, NOW, emptyProductForm({ name: '牛乳', quantityText: '2' }), { kind: 'mergeInto', targetId: id });
    expect(merged).toEqual({ kind: 'saved', productId: id, merged: true });
    expect(db.products[id].quantity).toBe(3);
    expect(saveProduct(db, NOW, emptyProductForm({ name: '牛乳' }), { kind: 'forceNew' }).kind).toBe('saved');
    expect(values(db.products)).toHaveLength(2);
  });

  test('編集で値が更新され、状態・作成日時は保たれる', () => {
    const db = newDb();
    const id = addProduct(db, '卵');
    saveProduct(db, NOW + 5, emptyProductForm({ id, name: '卵 Lサイズ', quantityText: '2', priority: 'HIGH' }));
    const p = db.products[id];
    expect([p.name, p.quantity, p.priority, p.status, p.createdAt, p.updatedAt]).toEqual(['卵 Lサイズ', 2, 'HIGH', 'PLANNED', NOW, NOW + 5]);
  });

  test('購入済みにすると履歴が1件だけ作られる（二重実行防止）', () => {
    const db = newDb();
    const store = addStore(db, 'スーパーA');
    const id = addProduct(db, '卵', store);
    expect(purchaseProduct(db, NOW, id, 298)).toBe(true);
    expect(purchaseProduct(db, NOW, id, 298)).toBe(false);
    expect(status(db, id)).toBe('PURCHASED');
    const h = values(db.history);
    expect(h).toHaveLength(1);
    expect([h[0].productName, h[0].storeName, h[0].price]).toEqual(['卵', 'スーパーA', 298]);
  });

  test('商品削除で未完了おつかいはキャンセル、購入履歴は残る', () => {
    const db = newDb();
    const id = addProduct(db, 'パン');
    const e = addErrand(db, id);
    const bought = addProduct(db, '水');
    purchaseProduct(db, NOW, bought);
    expect(deleteProduct(db, NOW, id)).toBe(true);
    expect(deleteProduct(db, NOW, bought)).toBe(true);
    expect(db.products[id]).toBeUndefined();
    expect(db.errands[e].status).toBe('CANCELLED');
    expect(values(db.history)).toHaveLength(1);
  });
});

describe('買い物モード', () => {
  function setup() {
    const db = newDb();
    const store = addStore(db, 'スーパーA');
    const ids = ['牛乳', '卵', 'パン'].map((n) => addProduct(db, n, store));
    addProduct(db, '洗剤', addStore(db, 'ドラッグB'));
    return { db, store, ids };
  }
  const start = (db: Db, store: Id) => {
    const r = startShopping(db, NOW, store);
    if (r.kind !== 'started') throw new Error(r.kind);
    return r.sessionId;
  };

  test('店舗の購入予定だけで買い物を開始する（付録A-3）', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    expect(sessionItems(db, sid)).toHaveLength(3);
    ids.forEach((id) => expect(status(db, id)).toBe('SHOPPING'));
    expect(db.sessions[sid].status).toBe('ACTIVE');
  });

  test('チェックだけでは購入済みにならない', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    expect(toggleShoppingItem(db, NOW, sid, ids[0], true)).toBe(true);
    expect(status(db, ids[0])).toBe('SHOPPING');
    expect(values(db.history)).toHaveLength(0);
  });

  test('購入完了でチェック済みのみ購入済み、未チェックは購入予定に残る', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    toggleShoppingItem(db, NOW, sid, ids[0], true);
    toggleShoppingItem(db, NOW, sid, ids[1], true);
    expect(completeShopping(db, NOW, sid)).toEqual({ kind: 'completed', purchasedCount: 2, remainingCount: 1 });
    expect(ids.map((id) => status(db, id))).toEqual(['PURCHASED', 'PURCHASED', 'PLANNED']);
    expect(values(db.history)).toHaveLength(2);
    expect(db.sessions[sid].status).toBe('COMPLETED');
    // データ整合性：PURCHASED ⇔ 履歴あり（MASTER_PROMPT §45）
    values(db.products).forEach((p) => {
      expect(p.status === 'PURCHASED').toBe(values(db.history).some((h) => h.productId === p.id));
    });
  });

  test('購入完了を連続タップしても履歴は重複しない', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    toggleShoppingItem(db, NOW, sid, ids[0], true);
    completeShopping(db, NOW, sid);
    expect(completeShopping(db, NOW, sid)).toEqual({ kind: 'alreadyFinished' });
    expect(values(db.history)).toHaveLength(1);
    expect(toggleShoppingItem(db, NOW, sid, ids[1], true)).toBe(false);
  });

  test('中断すると商品は購入予定に戻る', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    toggleShoppingItem(db, NOW, sid, ids[0], true);
    expect(abandonShopping(db, NOW, sid)).toBe(true);
    ids.forEach((id) => expect(status(db, id)).toBe('PLANNED'));
    expect(db.sessions[sid].status).toBe('ABANDONED');
    expect(values(db.history)).toHaveLength(0);
  });

  test('買い物中は同じ店舗なら再開、別店舗なら案内', () => {
    const { db, store } = setup();
    const sid = start(db, store);
    expect(startShopping(db, NOW, store)).toEqual({ kind: 'resume', sessionId: sid });
    const other = addStore(db, 'コンビニC');
    addProduct(db, '水', other);
    expect(startShopping(db, NOW, other).kind).toBe('otherActive');
  });

  test('購入予定がなければ開始しない', () => {
    const db = newDb();
    expect(startShopping(db, NOW, addStore(db, '空の店'))).toEqual({ kind: 'nothingToBuy' });
  });

  test('おつかい商品も同じ買い物に含まれ、購入でおつかい完了', () => {
    const db = newDb();
    const store = addStore(db, 'スーパーA');
    const pid = addProduct(db, 'キャベツ'); // 商品自体は店舗未設定
    const e = addErrand(db, pid, store);
    const sid = start(db, store);
    expect(sessionItems(db, sid)).toHaveLength(1);
    toggleShoppingItem(db, NOW, sid, pid, true);
    completeShopping(db, NOW, sid);
    expect(db.errands[e].status).toBe('COMPLETED');
    expect(db.errands[e].completedAt).not.toBeNull();
  });

  test('買い物中の店舗は削除できない／店舗削除で紐付け解除', () => {
    const { db, store, ids } = setup();
    const sid = start(db, store);
    expect(deleteStore(db, store).kind).toBe('blocked');
    abandonShopping(db, NOW, sid);
    expect(deleteStore(db, store)).toEqual({ kind: 'deleted' });
    ids.forEach((id) => expect(db.products[id].storeId).toBeNull());
  });
});

describe('おつかい', () => {
  test('新規商品でおつかいを依頼できる', () => {
    const db = newDb();
    const r = saveErrand(db, NOW, { id: null, productId: null, newProductName: '牛乳', quantityText: '2', unit: '本', requesterId: 1, assigneeId: null, storeId: null, dueDate: null, memo: '' });
    expect(r.kind === 'saved' && r.isNew).toBe(true);
    const e = values(db.errands)[0];
    expect(e.status).toBe('REQUESTED');
    expect([db.products[e.productId!].name, db.products[e.productId!].quantity]).toEqual(['牛乳', 2]);
  });

  test('商品名なしは依頼できない', () => {
    const db = newDb();
    const r = saveErrand(db, NOW, { id: null, productId: null, newProductName: '', quantityText: '1', unit: '', requesterId: 1, assigneeId: null, storeId: null, dueDate: null, memo: '' });
    expect(r.kind).toBe('invalid');
    expect(values(db.errands)).toHaveLength(0);
  });

  test('状態遷移が定義どおり動き、購入完了で商品も購入済み', () => {
    const db = newDb();
    const pid = addProduct(db, '牛乳');
    const id = addErrand(db, pid);
    expect(transitionErrand(db, NOW, id, 'COMPLETE').kind).toBe('notAllowed');
    transitionErrand(db, NOW, id, 'ACKNOWLEDGE');
    transitionErrand(db, NOW, id, 'START_SHOPPING');
    expect(db.errands[id].status).toBe('SHOPPING');
    expect(transitionErrand(db, NOW, id, 'COMPLETE')).toEqual({ kind: 'done', newStatus: 'COMPLETED' });
    expect(status(db, pid)).toBe('PURCHASED');
    expect(values(db.history)).toHaveLength(1);
    expect(transitionErrand(db, NOW, id, 'COMPLETE').kind).toBe('notAllowed');
    expect(values(db.history)).toHaveLength(1);
  });

  test('キャンセルしても商品は購入予定に残る', () => {
    const db = newDb();
    const pid = addProduct(db, '牛乳');
    const id = addErrand(db, pid);
    transitionErrand(db, NOW, id, 'CANCEL');
    expect(db.errands[id].status).toBe('CANCELLED');
    expect(status(db, pid)).toBe('PLANNED');
  });
});

describe('店舗', () => {
  const ext: ExternalStore = {
    externalId: 'osm:node/1', name: 'スーパーA 駅前店', category: 'SUPERMARKET',
    address: '東京都千代田区', latitude: 35, longitude: 139, phone: null, openingHours: '09:00-22:00',
  };

  test('外部店舗を取り込み、再検索時は重複登録しない', () => {
    const db = newDb();
    const first = importExternalStore(db, NOW, ext);
    if (first.kind !== 'ready') throw new Error();
    expect(db.stores[first.storeId].source).toBe('EXTERNAL');
    const second = importExternalStore(db, NOW, { ...ext, openingHours: '10:00-21:00' });
    expect(second).toEqual(first);
    expect(values(db.stores)).toHaveLength(1);
    expect(db.stores[first.storeId].openingHours).toBe('10:00-21:00');
  });

  test('近くの同名店舗があれば候補を出す（ERR-07）', () => {
    const db = newDb();
    addStore(db, 'スーパーA', 35.0002, 139.0002);
    const r = importExternalStore(db, NOW, ext);
    expect(r.kind === 'needsChoice' && r.candidates.length).toBe(1);
    expect(importExternalStore(db, NOW, ext, true).kind).toBe('ready');
    expect(values(db.stores)).toHaveLength(2);
  });

  test('外部店舗はメモ以外を変更しない', () => {
    const db = newDb();
    const r = importExternalStore(db, NOW, ext);
    if (r.kind !== 'ready') throw new Error();
    saveStore(db, NOW, { id: r.storeId, name: '別名', category: 'OTHER', address: 'x', phone: '', openingHours: '', memo: '駐車場あり', latitude: 0, longitude: 0 });
    const s = db.stores[r.storeId];
    expect([s.name, s.category, s.memo]).toEqual(['スーパーA 駅前店', 'SUPERMARKET', '駐車場あり']);
  });

  test('店舗名なしは登録できない', () => {
    const db = newDb();
    expect(saveStore(db, NOW, { id: null, name: ' ', category: 'OTHER', address: '', phone: '', openingHours: '', memo: '', latitude: null, longitude: null }).kind).toBe('invalid');
  });
});

describe('設定', () => {
  test('カテゴリ削除で商品は未設定になる・同名は不可', () => {
    const db = newDb();
    expect(addCategory(db, NOW, '食品')).not.toBeNull();
    expect(addCategory(db, NOW, 'ペット用品')).toBeNull();
    const pid = addProduct(db, '牛乳');
    db.products[pid].categoryId = 1;
    deleteCategory(db, 1);
    expect(db.products[pid].categoryId).toBeNull();
  });
  test('「自分」は削除できない', () => {
    expect(deleteUser(newDb(), 1)).not.toBeNull();
  });
});
