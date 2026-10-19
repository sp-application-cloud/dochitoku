import { Db, deleteProductCascade, nextId, values } from '../../data/db';
import { Candidate, findDuplicates } from '../logic/duplicate';
import { ProductValidation, validateProduct } from '../logic/validation';
import { Id, isOpenProduct, Priority } from '../types';

/*
 * 業務処理（UseCase）。すべて「Db のコピー」を直接変更する純粋な処理として書き、
 * 呼び出し側（store.commit）が成功時にだけ保存する＝1トランザクション。
 */

/** 商品入力フォームの値 */
export interface ProductForm {
  id: Id | null;
  name: string;
  quantityText: string;
  unit: string;
  categoryId: Id | null;
  storeId: Id | null;
  budgetText: string;
  priority: Priority;
  dueDate: string | null;
  assigneeId: Id | null;
  memo: string;
}

export const emptyProductForm = (overrides: Partial<ProductForm> = {}): ProductForm => ({
  id: null,
  name: '',
  quantityText: '1',
  unit: '',
  categoryId: null,
  storeId: null,
  budgetText: '',
  priority: 'MEDIUM',
  dueDate: null,
  assigneeId: null,
  memo: '',
  ...overrides,
});

export type DuplicateMode = { kind: 'check' } | { kind: 'forceNew' } | { kind: 'mergeInto'; targetId: Id };

export type SaveProductResult =
  | { kind: 'saved'; productId: Id; merged: boolean }
  | { kind: 'duplicate'; candidates: Candidate[] }
  | { kind: 'invalid'; validation: ProductValidation }
  | { kind: 'notFound' };

/**
 * 商品の保存（詳細仕様書 6.2）
 * バリデーション → 類似商品の検索 → 重複確認 → 作成 or 既存数量の更新
 */
export function saveProduct(db: Db, now: number, form: ProductForm, mode: DuplicateMode = { kind: 'check' }): SaveProductResult {
  const v = validateProduct({ name: form.name, quantityText: form.quantityText, budgetText: form.budgetText });
  if (!v.isValid) return { kind: 'invalid', validation: v };
  const quantity = v.quantity ?? 1;
  const unit = form.unit.trim() || null;
  const memo = form.memo.trim() || null;

  if (form.id == null) {
    if (mode.kind === 'check') {
      const open = values(db.products).filter((p) => isOpenProduct(p.status)).map((p) => ({ id: p.id, name: p.name }));
      const dups = findDuplicates(v.name, open);
      if (dups.length) return { kind: 'duplicate', candidates: dups };
    } else if (mode.kind === 'mergeInto') {
      const target = db.products[mode.targetId];
      if (target && isOpenProduct(target.status)) {
        target.quantity += quantity;
        target.updatedAt = now;
        return { kind: 'saved', productId: target.id, merged: true };
      }
      // 対象が購入済み等なら新規作成にフォールバック
    }
    const id = nextId(db, 'product');
    db.products[id] = {
      id,
      name: v.name,
      categoryId: form.categoryId,
      quantity,
      unit,
      storeId: form.storeId,
      budget: v.budget,
      priority: form.priority,
      status: 'PLANNED',
      dueDate: form.dueDate,
      assigneeId: form.assigneeId,
      memo,
      createdAt: now,
      updatedAt: now,
      purchasedAt: null,
    };
    return { kind: 'saved', productId: id, merged: false };
  }

  const existing = db.products[form.id];
  if (!existing) return { kind: 'notFound' };
  Object.assign(existing, {
    name: v.name,
    categoryId: form.categoryId,
    quantity,
    unit,
    storeId: form.storeId,
    budget: v.budget,
    priority: form.priority,
    dueDate: form.dueDate,
    assigneeId: form.assigneeId,
    memo,
    updatedAt: now,
  });
  return { kind: 'saved', productId: existing.id, merged: false };
}

/**
 * 商品の購入確定（詳細仕様書 5.3 / MASTER_PROMPT §44・§45）
 * Product=PURCHASED と購入履歴の作成をまとめて行う。
 * 既に購入済み・履歴ありの場合は何もしない（二重実行防止）。
 * @returns 今回購入済みにした場合 true
 */
export function purchaseProduct(db: Db, now: number, productId: Id, price: number | null = null, sessionId: Id | null = null): boolean {
  const p = db.products[productId];
  if (!p || !isOpenProduct(p.status)) return false;
  if (values(db.history).some((h) => h.productId === productId)) return false;
  p.status = 'PURCHASED';
  p.purchasedAt = now;
  p.updatedAt = now;
  const hid = nextId(db, 'history');
  db.history[hid] = {
    id: hid,
    productId: p.id,
    storeId: p.storeId,
    sessionId,
    productName: p.name,
    quantity: p.quantity,
    unit: p.unit,
    storeName: p.storeId != null ? db.stores[p.storeId]?.name ?? null : null,
    categoryId: p.categoryId,
    price,
    memo: p.memo,
    purchasedAt: now,
  };
  // この商品のおつかいがあれば完了にする（担当者の購入を依頼者側へ反映：仕様書 6）
  values(db.errands).forEach((e) => {
    if (e.productId === productId && (e.status === 'REQUESTED' || e.status === 'ACKNOWLEDGED' || e.status === 'SHOPPING')) {
      e.status = 'COMPLETED';
      e.completedAt = now;
    }
  });
  return true;
}

/**
 * 商品の削除（詳細仕様書 23）
 * 未完了のおつかいはキャンセル扱いにし、完了済みおつかい・購入履歴は残す。
 */
export function deleteProduct(db: Db, now: number, productId: Id): boolean {
  if (!db.products[productId]) return false;
  values(db.errands).forEach((e) => {
    if (e.productId === productId && (e.status === 'REQUESTED' || e.status === 'ACKNOWLEDGED' || e.status === 'SHOPPING')) {
      e.status = 'CANCELLED';
      e.completedAt = now;
    }
  });
  deleteProductCascade(db, productId);
  return true;
}
