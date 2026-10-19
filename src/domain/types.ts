/**
 * データモデル（MASTER_PROMPT §8 / 詳細仕様書 19）
 * - 日時（createdAt 等）はエポックミリ秒
 * - 日付（dueDate）は端末のローカル日付 'YYYY-MM-DD'
 */

export type Id = number;

/** 商品の状態（MASTER_PROMPT §9） */
export type ProductStatus = 'PLANNED' | 'SHOPPING' | 'PURCHASED' | 'CANCELLED';
export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  PLANNED: '未購入',
  SHOPPING: '買い物中',
  PURCHASED: '購入済み',
  CANCELLED: 'キャンセル',
};
export const isOpenProduct = (s: ProductStatus) => s === 'PLANNED' || s === 'SHOPPING';

/** 優先度（詳細仕様書 6.1） */
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';
export const PRIORITY_LABEL: Record<Priority, string> = { LOW: '低', MEDIUM: '中', HIGH: '高' };
export const PRIORITY_WEIGHT: Record<Priority, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

/** おつかいの状態（MASTER_PROMPT §10） */
export type ErrandStatus = 'REQUESTED' | 'ACKNOWLEDGED' | 'SHOPPING' | 'COMPLETED' | 'CANCELLED';
export const ERRAND_STATUS_LABEL: Record<ErrandStatus, string> = {
  REQUESTED: '依頼中',
  ACKNOWLEDGED: '確認済み',
  SHOPPING: '買い物中',
  COMPLETED: '購入済み',
  CANCELLED: 'キャンセル',
};
export const OPEN_ERRAND_STATUSES: ErrandStatus[] = ['REQUESTED', 'ACKNOWLEDGED', 'SHOPPING'];
export const isOpenErrand = (s: ErrandStatus) => OPEN_ERRAND_STATUSES.includes(s);

/** 買い物セッション（MASTER_PROMPT §11） */
export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
export type ShoppingItemStatus = 'UNCHECKED' | 'CHECKED';

/** 店舗情報の情報源（MASTER_PROMPT §22） */
export type StoreSource = 'EXTERNAL' | 'USER';
export const STORE_SOURCE_LABEL: Record<StoreSource, string> = { EXTERNAL: 'OpenStreetMap', USER: 'ユーザー登録' };

/** 店舗カテゴリ（仕様書 10.1） */
export type StoreCategory = 'SUPERMARKET' | 'CONVENIENCE' | 'DRUGSTORE' | 'HOME_CENTER' | 'DEPARTMENT' | 'OTHER';
export const STORE_CATEGORIES: StoreCategory[] = ['SUPERMARKET', 'CONVENIENCE', 'DRUGSTORE', 'HOME_CENTER', 'DEPARTMENT', 'OTHER'];
export const STORE_CATEGORY_LABEL: Record<StoreCategory, string> = {
  SUPERMARKET: 'スーパー',
  CONVENIENCE: 'コンビニ',
  DRUGSTORE: 'ドラッグストア',
  HOME_CENTER: 'ホームセンター',
  DEPARTMENT: '百貨店・モール',
  OTHER: 'その他',
};

/** 通知の種類（MASTER_PROMPT §32 / 詳細仕様書 15） */
export type NotificationType = 'MASTER' | 'DUE_SOON' | 'OVERDUE' | 'ERRAND_NEW' | 'ERRAND_DUE';
export const NOTIFICATION_TYPES: NotificationType[] = ['MASTER', 'DUE_SOON', 'OVERDUE', 'ERRAND_NEW', 'ERRAND_DUE'];
export const NOTIFICATION_META: Record<NotificationType, { label: string; hasTiming: boolean }> = {
  MASTER: { label: 'すべての通知', hasTiming: false },
  DUE_SOON: { label: '購入期限が近い商品', hasTiming: true },
  OVERDUE: { label: '購入期限を過ぎた商品', hasTiming: false },
  ERRAND_NEW: { label: '新しいおつかい依頼', hasTiming: false },
  ERRAND_DUE: { label: '期限が近いおつかい', hasTiming: true },
};

/** 端末利用者本人（初回起動時に作成される「自分」） */
export const SELF_USER_ID: Id = 1;

export interface User {
  id: Id;
  name: string;
  email: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: Id;
  name: string;
  sortOrder: number;
  createdAt: number;
}

export interface Store {
  id: Id;
  /** 外部APIの店舗ID（例: osm:node/123） */
  externalId: string | null;
  name: string;
  category: StoreCategory;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  openingHours: string | null;
  isFavorite: boolean;
  memo: string | null;
  source: StoreSource;
  createdAt: number;
  updatedAt: number;
}

export interface Product {
  id: Id;
  name: string;
  categoryId: Id | null;
  quantity: number;
  unit: string | null;
  storeId: Id | null;
  budget: number | null;
  priority: Priority;
  status: ProductStatus;
  dueDate: string | null;
  assigneeId: Id | null;
  memo: string | null;
  createdAt: number;
  updatedAt: number;
  purchasedAt: number | null;
}

export interface Errand {
  id: Id;
  productId: Id | null;
  /** 家族共有（将来機能）用。初期版では常に null */
  groupId: Id | null;
  requesterId: Id | null;
  assigneeId: Id | null;
  status: ErrandStatus;
  storeId: Id | null;
  dueDate: string | null;
  memo: string | null;
  createdAt: number;
  completedAt: number | null;
}

export interface ShoppingSession {
  id: Id;
  userId: Id | null;
  storeId: Id | null;
  status: SessionStatus;
  startedAt: number;
  completedAt: number | null;
}

export interface ShoppingItem {
  sessionId: Id;
  productId: Id;
  status: ShoppingItemStatus;
  checkedAt: number | null;
}

/** 購入履歴（購入時点の名称をスナップショットとして保持） */
export interface PurchaseHistory {
  id: Id;
  productId: Id | null;
  storeId: Id | null;
  sessionId: Id | null;
  productName: string;
  quantity: number;
  unit: string | null;
  storeName: string | null;
  categoryId: Id | null;
  price: number | null;
  memo: string | null;
  purchasedAt: number;
}

export interface NotificationSetting {
  userId: Id;
  type: NotificationType;
  enabled: boolean;
  /** 何時間前に通知するか（DUE_SOON / ERRAND_DUE） */
  timing: number;
}

/** 外部の店舗検索サービスから取得した、まだ登録していない店舗 */
export interface ExternalStore {
  externalId: string;
  name: string;
  category: StoreCategory;
  address: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  openingHours: string | null;
}

/** 住所・地名検索の結果 */
export interface GeoPlace {
  displayName: string;
  latitude: number;
  longitude: number;
}
