import {
  Category,
  Errand,
  Id,
  NOTIFICATION_META,
  NOTIFICATION_TYPES,
  NotificationSetting,
  Product,
  PurchaseHistory,
  SELF_USER_ID,
  ShoppingItem,
  ShoppingSession,
  Store,
  StoreCategory,
  User,
} from '../domain/types';

/**
 * アプリの全データ（端末内に1つのJSONとして保存）。
 * 更新は「コピーに対して処理 → 成功したら丸ごと差し替え」で行うため、
 * 処理の途中で失敗しても中途半端な状態は保存されない（トランザクション：MASTER_PROMPT §45）。
 */
export interface Db {
  schemaVersion: number;
  seq: { user: number; category: number; store: number; product: number; errand: number; session: number; history: number };
  users: Record<Id, User>;
  categories: Record<Id, Category>;
  stores: Record<Id, Store>;
  products: Record<Id, Product>;
  errands: Record<Id, Errand>;
  sessions: Record<Id, ShoppingSession>;
  /** キー: `${sessionId}:${productId}` */
  items: Record<string, ShoppingItem>;
  history: Record<Id, PurchaseHistory>;
  notificationSettings: NotificationSetting[];
  /** 画面の設定値（地図の検索範囲など） */
  prefs: Prefs;
}

export interface Prefs {
  mapRadius: number;
  mapCategories: StoreCategory[];
  lastCenter: { lat: number; lng: number } | null;
}

export const RADIUS_OPTIONS = [500, 1000, 3000, 5000];
export const defaultPrefs = (): Prefs => ({ mapRadius: 1000, mapCategories: ['SUPERMARKET'], lastCenter: null });

export const SCHEMA_VERSION = 1;
export const DEFAULT_CATEGORIES = ['食品', '飲料', '日用品', '医薬品・衛生用品', 'その他'];

export function createInitialDb(now: number): Db {
  const db: Db = {
    schemaVersion: SCHEMA_VERSION,
    seq: { user: 1, category: 0, store: 0, product: 0, errand: 0, session: 0, history: 0 },
    users: { [SELF_USER_ID]: { id: SELF_USER_ID, name: '自分', email: null, createdAt: now, updatedAt: now } },
    categories: {},
    stores: {},
    products: {},
    errands: {},
    sessions: {},
    items: {},
    history: {},
    notificationSettings: NOTIFICATION_TYPES.map((type) => ({
      userId: SELF_USER_ID,
      type,
      enabled: true,
      timing: NOTIFICATION_META[type].hasTiming ? 24 : 0,
    })),
    prefs: defaultPrefs(),
  };
  DEFAULT_CATEGORIES.forEach((name, i) => {
    const id = nextId(db, 'category');
    db.categories[id] = { id, name, sortOrder: i, createdAt: now };
  });
  return db;
}

export function nextId(db: Db, key: keyof Db['seq']): Id {
  db.seq[key] += 1;
  return db.seq[key];
}

export const itemKey = (sessionId: Id, productId: Id) => `${sessionId}:${productId}`;

export const values = <T>(r: Record<string | number, T>): T[] => Object.values(r);

/** 保存データの読み込み時の互換処理（スキーマ変更時はここに移行処理を追加する） */
export function migrate(raw: unknown, now: number): Db {
  if (!raw || typeof raw !== 'object') return createInitialDb(now);
  const db = raw as Db;
  if (typeof db.schemaVersion !== 'number') return createInitialDb(now);
  // 将来: if (db.schemaVersion < 2) { ... db.schemaVersion = 2 }
  if (!db.prefs) db.prefs = defaultPrefs();
  return db;
}

export function cloneDb(db: Db): Db {
  return JSON.parse(JSON.stringify(db));
}

// ---------- 外部キー相当の処理 ----------

/** 店舗削除：商品・おつかい・セッションの店舗紐付けを解除（SET NULL） */
export function deleteStoreCascade(db: Db, storeId: Id) {
  delete db.stores[storeId];
  values(db.products).forEach((p) => {
    if (p.storeId === storeId) p.storeId = null;
  });
  values(db.errands).forEach((e) => {
    if (e.storeId === storeId) e.storeId = null;
  });
  values(db.sessions).forEach((s) => {
    if (s.storeId === storeId) s.storeId = null;
  });
}

/** 商品削除：買い物セッション内の項目も削除（CASCADE） */
export function deleteProductCascade(db: Db, productId: Id) {
  delete db.products[productId];
  Object.keys(db.items).forEach((k) => {
    if (db.items[k].productId === productId) delete db.items[k];
  });
}

export function deleteCategoryCascade(db: Db, categoryId: Id) {
  delete db.categories[categoryId];
  values(db.products).forEach((p) => {
    if (p.categoryId === categoryId) p.categoryId = null;
  });
}

export function deleteUserCascade(db: Db, userId: Id) {
  delete db.users[userId];
  values(db.products).forEach((p) => {
    if (p.assigneeId === userId) p.assigneeId = null;
  });
  values(db.errands).forEach((e) => {
    if (e.assigneeId === userId) e.assigneeId = null;
    if (e.requesterId === userId) e.requesterId = null;
  });
}
