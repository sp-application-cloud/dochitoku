import { classifyDue, DueClass } from '../domain/logic/dates';
import { matchesQuery } from '../domain/logic/duplicate';
import {
  Errand,
  Id,
  isOpenErrand,
  isOpenProduct,
  Priority,
  PRIORITY_WEIGHT,
  Product,
  ShoppingItem,
} from '../domain/types';
import { Db, values } from './db';

/** 一覧・詳細表示用：商品＋関連名称 */
export interface ProductView {
  product: Product;
  storeName: string | null;
  categoryName: string | null;
  assigneeName: string | null;
}

export const productView = (db: Db, p: Product): ProductView => ({
  product: p,
  storeName: p.storeId != null ? db.stores[p.storeId]?.name ?? null : null,
  categoryName: p.categoryId != null ? db.categories[p.categoryId]?.name ?? null : null,
  assigneeName: p.assigneeId != null ? db.users[p.assigneeId]?.name ?? null : null,
});

export interface ErrandView {
  errand: Errand;
  productName: string | null;
  quantity: number | null;
  unit: string | null;
  storeName: string | null;
  requesterName: string | null;
  assigneeName: string | null;
}

export const errandView = (db: Db, e: Errand): ErrandView => {
  const p = e.productId != null ? db.products[e.productId] : undefined;
  return {
    errand: e,
    productName: p?.name ?? null,
    quantity: p?.quantity ?? null,
    unit: p?.unit ?? null,
    storeName: e.storeId != null ? db.stores[e.storeId]?.name ?? null : null,
    requesterName: e.requesterId != null ? db.users[e.requesterId]?.name ?? null : null,
    assigneeName: e.assigneeId != null ? db.users[e.assigneeId]?.name ?? null : null,
  };
};

/** 店舗ごとの未購入件数 */
export function openCountByStore(db: Db): Record<Id, number> {
  const r: Record<Id, number> = {};
  values(db.products).forEach((p) => {
    if (p.storeId != null && isOpenProduct(p.status)) r[p.storeId] = (r[p.storeId] ?? 0) + 1;
  });
  return r;
}

/** 店舗ごとの未完了おつかい件数 */
export function errandCountByStore(db: Db): Record<Id, number> {
  const r: Record<Id, number> = {};
  values(db.errands).forEach((e) => {
    if (e.storeId != null && isOpenErrand(e.status)) r[e.storeId] = (r[e.storeId] ?? 0) + 1;
  });
  return r;
}

export const sortedStores = (db: Db) =>
  values(db.stores).sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name, 'ja'));

export const sortedCategories = (db: Db) => values(db.categories).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

export const sortedUsers = (db: Db) => values(db.users).sort((a, b) => a.id - b.id);

// ---------- 購入予定リストの絞り込み（詳細仕様書 5.1） ----------

export type StatusFilter = 'OPEN' | 'PURCHASED' | 'ALL';
export const STATUS_FILTER_LABEL: Record<StatusFilter, string> = { OPEN: '未購入', PURCHASED: '購入済み', ALL: 'すべて' };
export type DueFilter = 'ALL' | 'OVERDUE' | 'TODAY' | 'SOON' | 'NONE';
export const DUE_FILTER_LABEL: Record<DueFilter, string> = {
  ALL: 'すべて',
  OVERDUE: '期限切れ',
  TODAY: '今日まで',
  SOON: '3日以内',
  NONE: '期限なし',
};

export interface ProductFilter {
  status: StatusFilter;
  storeId: Id | null;
  categoryId: Id | null;
  due: DueFilter;
  priority: Priority | null;
  query: string;
}

export const defaultProductFilter: ProductFilter = { status: 'OPEN', storeId: null, categoryId: null, due: 'ALL', priority: null, query: '' };

function dueMatches(f: DueFilter, d: DueClass) {
  switch (f) {
    case 'ALL':
      return true;
    case 'OVERDUE':
      return d === 'OVERDUE';
    case 'TODAY':
      return d === 'TODAY' || d === 'OVERDUE';
    case 'SOON':
      return d === 'TODAY' || d === 'SOON' || d === 'OVERDUE';
    case 'NONE':
      return d === 'NONE';
  }
}

export function filterProducts(db: Db, f: ProductFilter, today: string): ProductView[] {
  return values(db.products)
    .filter((p) =>
      f.status === 'OPEN' ? isOpenProduct(p.status) : f.status === 'PURCHASED' ? p.status === 'PURCHASED' : true,
    )
    .filter((p) => f.storeId == null || p.storeId === f.storeId)
    .filter((p) => f.categoryId == null || p.categoryId === f.categoryId)
    .filter((p) => f.priority == null || p.priority === f.priority)
    .filter((p) => dueMatches(f.due, classifyDue(p.dueDate, today)))
    .map((p) => productView(db, p))
    .filter((v) => matchesQuery(f.query, v.product.name, v.product.memo, v.categoryName, v.storeName))
    .sort(
      (a, b) =>
        Number(!isOpenProduct(a.product.status)) - Number(!isOpenProduct(b.product.status)) ||
        (a.product.dueDate ?? '9999').localeCompare(b.product.dueDate ?? '9999') ||
        PRIORITY_WEIGHT[b.product.priority] - PRIORITY_WEIGHT[a.product.priority] ||
        (b.product.purchasedAt ?? b.product.createdAt) - (a.product.purchasedAt ?? a.product.createdAt),
    );
}

/** 店舗詳細：その店舗の未購入商品 */
export function openProductsByStore(db: Db, storeId: Id): ProductView[] {
  return values(db.products)
    .filter((p) => p.storeId === storeId && isOpenProduct(p.status))
    .sort(
      (a, b) =>
        PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
        a.createdAt - b.createdAt,
    )
    .map((p) => productView(db, p));
}

export function openErrandsByStore(db: Db, storeId: Id): ErrandView[] {
  return values(db.errands)
    .filter((e) => e.storeId === storeId && isOpenErrand(e.status))
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.createdAt - b.createdAt)
    .map((e) => errandView(db, e));
}

/** 買い物モードの表示行 */
export interface ShoppingRow {
  item: ShoppingItem;
  product: Product;
  errandRequesterName: string | null;
  hasErrand: boolean;
}

export function shoppingRows(db: Db, sessionId: Id): ShoppingRow[] {
  return values(db.items)
    .filter((i) => i.sessionId === sessionId && db.products[i.productId])
    .map((i) => {
      const product = db.products[i.productId];
      const errand = values(db.errands)
        .filter((e) => e.productId === i.productId && isOpenErrand(e.status))
        .sort((a, b) => a.createdAt - b.createdAt)[0];
      return {
        item: i,
        product,
        hasErrand: !!errand,
        errandRequesterName: errand?.requesterId != null ? db.users[errand.requesterId]?.name ?? null : null,
      };
    })
    .sort(
      (a, b) =>
        Number(b.product.priority === 'HIGH') - Number(a.product.priority === 'HIGH') ||
        a.product.name.localeCompare(b.product.name, 'ja'),
    );
}
