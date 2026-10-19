import { Db, nextId } from '../../data/db';
import { canTransition, ERRAND_ACTION_META, ErrandAction } from '../logic/errandMachine';
import { validateProduct } from '../logic/validation';
import { ERRAND_STATUS_LABEL, ErrandStatus, Id, isOpenErrand, isOpenProduct } from '../types';
import { purchaseProduct } from './products';

/** おつかい作成・編集フォーム（詳細仕様書 8.1） */
export interface ErrandForm {
  id: Id | null;
  /** 購入予定から選ぶ場合 */
  productId: Id | null;
  /** 新しく追加する場合 */
  newProductName: string;
  quantityText: string;
  unit: string;
  requesterId: Id | null;
  assigneeId: Id | null;
  storeId: Id | null;
  dueDate: string | null;
  memo: string;
}

export type SaveErrandResult =
  | { kind: 'saved'; errandId: Id; isNew: boolean }
  | { kind: 'invalid'; productError: string | null; quantityError: string | null }
  | { kind: 'notEditable'; message: string };

export function saveErrand(db: Db, now: number, form: ErrandForm): SaveErrandResult {
  const memo = form.memo.trim() || null;
  if (form.id != null) {
    const e = db.errands[form.id];
    if (!e) return { kind: 'notEditable', message: 'おつかいが見つかりません' };
    if (!isOpenErrand(e.status)) return { kind: 'notEditable', message: '完了・キャンセル済みのおつかいは編集できません' };
    Object.assign(e, {
      requesterId: form.requesterId,
      assigneeId: form.assigneeId,
      storeId: form.storeId,
      dueDate: form.dueDate,
      memo,
    });
    return { kind: 'saved', errandId: e.id, isNew: false };
  }

  let productId: Id;
  if (form.productId == null) {
    const v = validateProduct({ name: form.newProductName, quantityText: form.quantityText, budgetText: '' });
    if (!v.isValid) return { kind: 'invalid', productError: v.nameError, quantityError: v.quantityError };
    productId = nextId(db, 'product');
    db.products[productId] = {
      id: productId,
      name: v.name,
      categoryId: null,
      quantity: v.quantity ?? 1,
      unit: form.unit.trim() || null,
      storeId: form.storeId,
      budget: null,
      priority: 'MEDIUM',
      status: 'PLANNED',
      dueDate: form.dueDate,
      assigneeId: form.assigneeId,
      memo: null,
      createdAt: now,
      updatedAt: now,
      purchasedAt: null,
    };
  } else {
    const p = db.products[form.productId];
    if (!p || !isOpenProduct(p.status)) return { kind: 'invalid', productError: '未購入の商品を選択してください', quantityError: null };
    productId = p.id;
  }
  const id = nextId(db, 'errand');
  db.errands[id] = {
    id,
    productId,
    groupId: null,
    requesterId: form.requesterId,
    assigneeId: form.assigneeId,
    status: 'REQUESTED',
    storeId: form.storeId,
    dueDate: form.dueDate,
    memo,
    createdAt: now,
    completedAt: null,
  };
  return { kind: 'saved', errandId: id, isNew: true };
}

export type ErrandTransitionResult = { kind: 'done'; newStatus: ErrandStatus } | { kind: 'notAllowed'; message: string };

/**
 * おつかいのボタン動作（詳細仕様書 8.3）
 * 購入完了：COMPLETED ＋ 商品の購入処理（PURCHASED・購入履歴作成）
 */
export function transitionErrand(db: Db, now: number, errandId: Id, action: ErrandAction): ErrandTransitionResult {
  const e = db.errands[errandId];
  if (!e) return { kind: 'notAllowed', message: 'おつかいが見つかりません' };
  const to = ERRAND_ACTION_META[action].to;
  if (!canTransition(e.status, to)) {
    // 二重タップ等で既に遷移済みの場合もここに来る
    return { kind: 'notAllowed', message: `この操作は現在の状態（${ERRAND_STATUS_LABEL[e.status]}）では行えません` };
  }
  if (action === 'COMPLETE') {
    if (e.productId != null) purchaseProduct(db, now, e.productId, null, null);
    e.status = 'COMPLETED';
    e.completedAt = e.completedAt ?? now;
  } else {
    e.status = to;
    if (to === 'CANCELLED') e.completedAt = now;
  }
  return { kind: 'done', newStatus: to };
}
