/**
 * 保存した比較の管理ロジック（UI・端末ストレージから独立）
 * - 各カテゴリ最大10件（5カテゴリで最大50件）
 * - 上限に達したカテゴリには追加できない（古いものを自動で消すことはしない）
 */
import { UserSettings } from '../engine/types';

export const MAX_PER_CATEGORY = 10;
export const SAVED_CATEGORY_IDS = ['product', 'meal', 'subscription', 'transport', 'purchase'] as const;
export type SavedCategoryId = (typeof SAVED_CATEGORY_IDS)[number];
export const MAX_TOTAL = MAX_PER_CATEGORY * SAVED_CATEGORY_IDS.length;

export interface SavedComparison {
  id: string;
  category: SavedCategoryId;
  /** 保存日時（ISO 8601） */
  createdAt: string;
  /** 一覧に出すタイトル（例：「500ml vs 2L」） */
  title: string;
  /** 保存時の判定（例：「2Lがおすすめ！」） */
  headline: string;
  winner: 'A' | 'B' | 'tie';
  /** 入力内容（各カテゴリのフォーム状態） */
  input: unknown;
  /** 保存時の設定（時間価値・価値観など）。結果を保存時と同じ条件で再表示するために使う */
  settings: UserSettings;
}

export type AddResult =
  | { ok: true; list: SavedComparison[]; item: SavedComparison }
  | { ok: false; reason: 'limit' | 'duplicate'; list: SavedComparison[] };

export function countByCategory(list: SavedComparison[], category: SavedCategoryId): number {
  return list.filter((x) => x.category === category).length;
}

export function canSave(list: SavedComparison[], category: SavedCategoryId): boolean {
  return countByCategory(list, category) < MAX_PER_CATEGORY;
}

/** 入力内容と設定が同じものがすでに保存されているか */
export function findDuplicate(
  list: SavedComparison[],
  category: SavedCategoryId,
  input: unknown,
  settings: UserSettings,
): SavedComparison | undefined {
  const key = stableStringify({ input, settings });
  return list.find((x) => x.category === category && stableStringify({ input: x.input, settings: x.settings }) === key);
}

export function addComparison(
  list: SavedComparison[],
  item: Omit<SavedComparison, 'id' | 'createdAt'>,
  now: Date = new Date(),
  makeId: () => string = defaultId,
): AddResult {
  if (findDuplicate(list, item.category, item.input, item.settings)) return { ok: false, reason: 'duplicate', list };
  if (!canSave(list, item.category)) return { ok: false, reason: 'limit', list };
  const saved: SavedComparison = { ...item, id: makeId(), createdAt: now.toISOString() };
  // 新しいものを先頭に
  return { ok: true, list: [saved, ...list], item: saved };
}

export function removeComparison(list: SavedComparison[], id: string): SavedComparison[] {
  return list.filter((x) => x.id !== id);
}

/** 端末から読み込んだデータを検証（壊れた要素や上限超過分は捨てる） */
export function sanitize(raw: unknown): SavedComparison[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedComparison[] = [];
  for (const x of raw) {
    if (
      x &&
      typeof x === 'object' &&
      typeof x.id === 'string' &&
      (SAVED_CATEGORY_IDS as readonly string[]).includes(x.category) &&
      typeof x.title === 'string' &&
      x.settings &&
      countByCategory(out, x.category) < MAX_PER_CATEGORY
    ) {
      out.push(x as SavedComparison);
    }
  }
  return out;
}

export function formatSavedAt(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function defaultId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** キー順に依存しない JSON 化（重複判定用） */
function stableStringify(v: unknown): string {
  if (v === undefined) return 'null';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
    .join(',')}}`;
}
