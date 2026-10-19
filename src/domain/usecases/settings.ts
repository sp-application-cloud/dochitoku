import { Db, deleteCategoryCascade, deleteUserCascade, nextId, values } from '../../data/db';
import { Id, NotificationType, SELF_USER_ID } from '../types';

/** @returns エラーメッセージ（成功時 null） */
export function addCategory(db: Db, now: number, name: string): string | null {
  const n = name.trim();
  if (!n) return 'カテゴリ名を入力してください';
  if (values(db.categories).some((c) => c.name === n)) return '同じ名前のカテゴリがあります';
  const id = nextId(db, 'category');
  const max = Math.max(0, ...values(db.categories).map((c) => c.sortOrder));
  db.categories[id] = { id, name: n, sortOrder: max + 1, createdAt: now };
  return null;
}

export function renameCategory(db: Db, id: Id, name: string): string | null {
  const n = name.trim();
  if (!n) return 'カテゴリ名を入力してください';
  if (values(db.categories).some((c) => c.name === n && c.id !== id)) return '同じ名前のカテゴリがあります';
  if (db.categories[id]) db.categories[id].name = n;
  return null;
}

/** 削除すると、そのカテゴリの商品はカテゴリ未設定になる */
export function deleteCategory(db: Db, id: Id): string | null {
  deleteCategoryCascade(db, id);
  return null;
}

export type AddUserResult = { kind: 'ok'; userId: Id } | { kind: 'error'; message: string };

/** 同名のメンバーがいればそのIDを返す */
export function addOrGetUser(db: Db, now: number, name: string): AddUserResult {
  const n = name.trim();
  if (!n) return { kind: 'error', message: '名前を入力してください' };
  const found = values(db.users).find((u) => u.name === n);
  if (found) return { kind: 'ok', userId: found.id };
  const id = nextId(db, 'user');
  db.users[id] = { id, name: n, email: null, createdAt: now, updatedAt: now };
  return { kind: 'ok', userId: id };
}

export function renameUser(db: Db, now: number, id: Id, name: string): string | null {
  const n = name.trim();
  if (!n) return '名前を入力してください';
  const u = db.users[id];
  if (u) {
    u.name = n;
    u.updatedAt = now;
  }
  return null;
}

export function deleteUser(db: Db, id: Id): string | null {
  if (id === SELF_USER_ID) return '「自分」は削除できません';
  deleteUserCascade(db, id);
  return null;
}

export function setNotification(db: Db, type: NotificationType, enabled: boolean, timing: number) {
  const s = db.notificationSettings.find((x) => x.type === type);
  if (s) {
    s.enabled = enabled;
    s.timing = timing;
  } else {
    db.notificationSettings.push({ userId: SELF_USER_ID, type, enabled, timing });
  }
}

/** 一括停止（MASTER）を考慮して、その種類の通知を出してよいか */
export function isNotificationEnabled(db: Db, type: NotificationType): boolean {
  const master = db.notificationSettings.find((s) => s.type === 'MASTER')?.enabled ?? true;
  return master && (db.notificationSettings.find((s) => s.type === type)?.enabled ?? true);
}
