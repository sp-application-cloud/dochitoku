import { Db, deleteStoreCascade, nextId, values } from '../../data/db';
import { normalizeName } from '../logic/duplicate';
import { boundingBox } from '../logic/geo';
import { ExternalStore, Id, isOpenProduct, Store, StoreCategory } from '../types';
import { getActiveSession } from './shopping';

export type ImportStoreResult =
  | { kind: 'ready'; storeId: Id }
  /** 同一店舗の可能性がある登録済み店舗がある → ユーザーに選ばせる（ERR-07） */
  | { kind: 'needsChoice'; external: ExternalStore; candidates: Store[] };

export const MATCH_RADIUS_M = 80;

/**
 * 外部検索結果の店舗をアプリの店舗として取り込む（詳細仕様書 10.4 / 13）
 * 1. 外部IDが一致する登録済み店舗 → それを使う（外部情報は最新に更新、メモ・お気に入りは保持）
 * 2. 名前が近く位置も近い（約80m以内）店舗 → 候補として返す
 * 3. なければ source=EXTERNAL で新規登録
 */
export function importExternalStore(db: Db, now: number, ext: ExternalStore, forceCreate = false): ImportStoreResult {
  const existing = values(db.stores).find((s) => s.externalId === ext.externalId);
  if (existing) {
    if (existing.source === 'EXTERNAL') {
      Object.assign(existing, {
        name: ext.name,
        category: ext.category,
        address: ext.address ?? existing.address,
        latitude: ext.latitude,
        longitude: ext.longitude,
        phone: ext.phone ?? existing.phone,
        openingHours: ext.openingHours ?? existing.openingHours,
        updatedAt: now,
      });
    }
    return { kind: 'ready', storeId: existing.id };
  }
  if (!forceCreate) {
    const box = boundingBox(ext.latitude, ext.longitude, MATCH_RADIUS_M);
    const n = normalizeName(ext.name);
    const candidates = values(db.stores).filter((s) => {
      if (s.latitude == null || s.longitude == null) return false;
      if (s.latitude < box.minLat || s.latitude > box.maxLat || s.longitude < box.minLng || s.longitude > box.maxLng) return false;
      const sn = normalizeName(s.name);
      return sn === n || (sn.length >= 2 && n.length >= 2 && (sn.includes(n) || n.includes(sn)));
    });
    if (candidates.length) return { kind: 'needsChoice', external: ext, candidates };
  }
  const id = nextId(db, 'store');
  db.stores[id] = {
    id,
    externalId: ext.externalId,
    name: ext.name,
    category: ext.category,
    address: ext.address,
    latitude: ext.latitude,
    longitude: ext.longitude,
    phone: ext.phone,
    openingHours: ext.openingHours,
    isFavorite: false,
    memo: null,
    source: 'EXTERNAL',
    createdAt: now,
    updatedAt: now,
  };
  return { kind: 'ready', storeId: id };
}

/** ユーザーによる店舗の手動登録・編集フォーム */
export interface StoreForm {
  id: Id | null;
  name: string;
  category: StoreCategory;
  address: string;
  phone: string;
  openingHours: string;
  memo: string;
  latitude: number | null;
  longitude: number | null;
}

export type SaveStoreResult = { kind: 'saved'; storeId: Id } | { kind: 'invalid'; nameError: string };

/**
 * 店舗の保存。
 * 外部情報（EXTERNAL）の店舗は外部由来の項目を変更せず、メモのみ更新する
 * （外部情報とユーザー情報を混同しない：仕様書 23）。
 */
export function saveStore(db: Db, now: number, form: StoreForm): SaveStoreResult {
  const memo = form.memo.trim() || null;
  const existing = form.id != null ? db.stores[form.id] : undefined;
  if (existing && existing.source === 'EXTERNAL') {
    existing.memo = memo;
    existing.updatedAt = now;
    return { kind: 'saved', storeId: existing.id };
  }
  const name = form.name.trim();
  if (!name) return { kind: 'invalid', nameError: '店舗名を入力してください' };
  const fields = {
    name,
    category: form.category,
    address: form.address.trim() || null,
    phone: form.phone.trim() || null,
    openingHours: form.openingHours.trim() || null,
    memo,
    latitude: form.latitude,
    longitude: form.longitude,
  };
  if (existing) {
    Object.assign(existing, fields, { updatedAt: now });
    return { kind: 'saved', storeId: existing.id };
  }
  const id = nextId(db, 'store');
  db.stores[id] = { id, externalId: null, isFavorite: false, source: 'USER', createdAt: now, updatedAt: now, ...fields };
  return { kind: 'saved', storeId: id };
}

export function setFavorite(db: Db, now: number, storeId: Id, favorite: boolean) {
  const s = db.stores[storeId];
  if (s) {
    s.isFavorite = favorite;
    s.updatedAt = now;
  }
}

export const linkedOpenProductCount = (db: Db, storeId: Id) =>
  values(db.products).filter((p) => p.storeId === storeId && isOpenProduct(p.status)).length;

export type DeleteStoreResult = { kind: 'deleted' } | { kind: 'blocked'; message: string };

/** 店舗の削除（詳細仕様書 23：商品との紐付けを解除してから削除） */
export function deleteStore(db: Db, storeId: Id): DeleteStoreResult {
  if (!db.stores[storeId]) return { kind: 'deleted' };
  const active = getActiveSession(db);
  if (active && active.storeId === storeId) {
    return { kind: 'blocked', message: 'この店舗で買い物中のため削除できません。先に買い物を終了してください。' };
  }
  deleteStoreCascade(db, storeId);
  return { kind: 'deleted' };
}
