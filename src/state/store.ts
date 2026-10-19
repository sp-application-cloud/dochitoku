import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo, useSyncExternalStore } from 'react';
import { cloneDb, createInitialDb, Db, migrate } from '../data/db';

/**
 * アプリ全体のデータストア。
 * - 画面は useDb(selector) で読み取り、更新は commit(fn) だけで行う。
 * - commit はデータのコピーに対して処理し、例外が出なければ丸ごと差し替えて保存する
 *   （途中で失敗したら何も変わらない＝トランザクション）。
 * - 端末内（Web では localStorage）に保存するため、オフラインでも動作する。
 */

const STORAGE_KEY = 'purchase-list/db/v1';

let db: Db = createInitialDb(Date.now());
let loaded = false;
let saveError = false;
const listeners = new Set<() => void>();
const statusListeners = new Set<() => void>();
let writeChain: Promise<void> = Promise.resolve();

function emit() {
  listeners.forEach((l) => l());
}
function emitStatus() {
  statusListeners.forEach((l) => l());
}

export async function loadStore(): Promise<void> {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    db = raw ? migrate(JSON.parse(raw), Date.now()) : createInitialDb(Date.now());
  } catch {
    // 読み込めない環境（プライベートブラウズ等）では、この起動中だけ使える空のデータで動かす
    db = createInitialDb(Date.now());
  }
  loaded = true;
  emit();
  emitStatus();
}

function persist(snapshot: Db) {
  const json = JSON.stringify(snapshot);
  writeChain = writeChain
    .then(() => AsyncStorage.setItem(STORAGE_KEY, json))
    .then(() => {
      if (saveError) {
        saveError = false;
        emitStatus();
      }
    })
    .catch(() => {
      saveError = true;
      emitStatus();
    });
}

/** データを更新する（1トランザクション） */
export function commit<R>(fn: (draft: Db, now: number) => R): R {
  const draft = cloneDb(db);
  const result = fn(draft, Date.now());
  db = draft;
  emit();
  persist(draft);
  return result;
}

export function getDb(): Db {
  return db;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * データを読み取る（データが変わると再描画）。
 * selector が画面の状態（絞り込み条件など）を使う場合は deps に渡す。
 */
export function useDb<T>(selector: (db: Db) => T, deps: unknown[] = []): T {
  const snapshot = useSyncExternalStore(subscribe, () => db, () => db);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => selector(snapshot), [snapshot, ...deps]);
}

function subscribeStatus(l: () => void) {
  statusListeners.add(l);
  return () => statusListeners.delete(l);
}

export function useStoreStatus() {
  const isLoaded = useSyncExternalStore(subscribeStatus, () => loaded, () => loaded);
  const hasSaveError = useSyncExternalStore(subscribeStatus, () => saveError, () => saveError);
  return { loaded: isLoaded, saveError: hasSaveError };
}

/** テスト・デモ用：全データを初期化 */
export function resetStore() {
  db = createInitialDb(Date.now());
  emit();
  persist(db);
}
