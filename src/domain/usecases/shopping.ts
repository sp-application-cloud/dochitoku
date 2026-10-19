import { Db, itemKey, nextId, values } from '../../data/db';
import { Id, isOpenErrand, SELF_USER_ID } from '../types';
import { purchaseProduct } from './products';

export type StartShoppingResult =
  | { kind: 'started'; sessionId: Id }
  /** 同じ店舗で買い物中 → 再開 */
  | { kind: 'resume'; sessionId: Id }
  /** 別の店舗で買い物中 */
  | { kind: 'otherActive'; sessionId: Id; storeId: Id | null }
  | { kind: 'nothingToBuy' };

export const getActiveSession = (db: Db) =>
  values(db.sessions)
    .filter((s) => s.status === 'ACTIVE')
    .sort((a, b) => b.startedAt - a.startedAt)[0] ?? null;

/** 店舗で買い物する対象：その店舗の未購入商品＋その店舗のおつかい商品 */
export function shoppingTargets(db: Db, storeId: Id): Id[] {
  const planned = values(db.products).filter((p) => p.status === 'PLANNED' && p.storeId === storeId).map((p) => p.id);
  const errandProducts = values(db.errands)
    .filter((e) => e.storeId === storeId && isOpenErrand(e.status) && e.productId != null)
    .map((e) => e.productId as Id)
    .filter((pid) => db.products[pid]?.status === 'PLANNED');
  return Array.from(new Set([...planned, ...errandProducts]));
}

/**
 * 買い物モード開始（詳細仕様書 9.1 / MASTER_PROMPT §12）
 * 対象商品で ShoppingSession を作り、商品を SHOPPING にする。
 */
export function startShopping(db: Db, now: number, storeId: Id): StartShoppingResult {
  const active = getActiveSession(db);
  if (active) {
    return active.storeId === storeId
      ? { kind: 'resume', sessionId: active.id }
      : { kind: 'otherActive', sessionId: active.id, storeId: active.storeId };
  }
  const targets = shoppingTargets(db, storeId);
  if (!targets.length) return { kind: 'nothingToBuy' };
  const sessionId = nextId(db, 'session');
  db.sessions[sessionId] = { id: sessionId, userId: SELF_USER_ID, storeId, status: 'ACTIVE', startedAt: now, completedAt: null };
  targets.forEach((pid) => {
    db.items[itemKey(sessionId, pid)] = { sessionId, productId: pid, status: 'UNCHECKED', checkedAt: null };
    const p = db.products[pid];
    p.status = 'SHOPPING';
    p.updatedAt = now;
  });
  return { kind: 'started', sessionId };
}

/**
 * 商品チェック（詳細仕様書 9.2）
 * ShoppingItem だけを更新し、商品の購入確定は「購入完了」まで保留する。
 */
export function toggleShoppingItem(db: Db, now: number, sessionId: Id, productId: Id, checked: boolean): boolean {
  const s = db.sessions[sessionId];
  const item = db.items[itemKey(sessionId, productId)];
  if (!s || s.status !== 'ACTIVE' || !item) return false;
  item.status = checked ? 'CHECKED' : 'UNCHECKED';
  item.checkedAt = checked ? now : null;
  return true;
}

export type CompleteShoppingResult =
  | { kind: 'completed'; purchasedCount: number; remainingCount: number }
  /** 既に完了/中断済み（連続タップ等） */
  | { kind: 'alreadyFinished' };

export const sessionItems = (db: Db, sessionId: Id) => values(db.items).filter((i) => i.sessionId === sessionId);

/**
 * 購入確定（詳細仕様書 9.3 / MASTER_PROMPT §12・§44）
 * - チェック済み → PURCHASED ＋ 購入履歴
 * - 未チェック → PLANNED に戻して購入予定に残す
 * - セッション → COMPLETED
 */
export function completeShopping(db: Db, now: number, sessionId: Id): CompleteShoppingResult {
  const s = db.sessions[sessionId];
  if (!s || s.status !== 'ACTIVE') return { kind: 'alreadyFinished' };
  const items = sessionItems(db, sessionId);
  let purchased = 0;
  let remaining = 0;
  items.forEach((i) => {
    if (i.status === 'CHECKED') {
      if (purchaseProduct(db, now, i.productId, null, sessionId)) purchased++;
    } else {
      const p = db.products[i.productId];
      if (p && p.status === 'SHOPPING') {
        p.status = 'PLANNED';
        p.updatedAt = now;
        remaining++;
      }
    }
  });
  s.status = 'COMPLETED';
  s.completedAt = now;
  return { kind: 'completed', purchasedCount: purchased, remainingCount: remaining };
}

/**
 * 買い物の中断（詳細仕様書 20.3）
 * ABANDONED にし、未確定の商品はすべて購入予定（PLANNED）へ戻す。
 */
export function abandonShopping(db: Db, now: number, sessionId: Id): boolean {
  const s = db.sessions[sessionId];
  if (!s || s.status !== 'ACTIVE') return false;
  sessionItems(db, sessionId).forEach((i) => {
    const p = db.products[i.productId];
    if (p && p.status === 'SHOPPING') {
      p.status = 'PLANNED';
      p.updatedAt = now;
    }
  });
  s.status = 'ABANDONED';
  s.completedAt = now;
  return true;
}
