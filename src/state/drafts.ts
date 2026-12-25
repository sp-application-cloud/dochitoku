/**
 * 入力途中・前回の入力（下書き）をカテゴリごとに端末へ残す。
 * 次にそのカテゴリを開いたとき、同じ内容から再開できる。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'dotchitoku.draft.v1.';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * 保存されていた下書きを、現在の入力欄の形（initial）に合わせて取り込む。
 * - initial にない項目は捨てる（アプリ更新で欄が減った場合など）
 * - 型が違う値は捨てて初期値を使う
 * - A/B のような入れ子は1段だけ同じように取り込む
 */
export function mergeDraft<S>(initial: S, draft: unknown): S {
  if (!isPlainObject(initial) || !isPlainObject(draft)) return initial;
  const out: Record<string, unknown> = { ...initial };
  for (const k of Object.keys(initial)) {
    const base = (initial as Record<string, unknown>)[k];
    const v = draft[k];
    if (v === undefined) continue;
    if (isPlainObject(base)) {
      out[k] = mergeDraft(base, v);
    } else if (base === undefined) {
      // 満足度など初期値が未入力の項目：数値だけ受け付ける
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    } else if (typeof v === typeof base) {
      out[k] = v;
    }
  }
  // initial に無いが、初期値 undefined の任意項目（満足度）は initial のキーに現れないため個別に拾う
  for (const k of Object.keys(draft)) {
    if (!(k in out) && /sat/i.test(k) && typeof draft[k] === 'number') out[k] = draft[k];
  }
  return out as S;
}

/** 入力が初期状態と同じ（＝何も入力していない）か */
export function isPristine<S>(initial: S, state: S): boolean {
  return JSON.stringify(normalize(initial)) === JSON.stringify(normalize(state));
}

function normalize(v: unknown): unknown {
  if (!isPlainObject(v)) return v;
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(v).sort()) if (v[k] !== undefined) o[k] = normalize(v[k]);
  return o;
}

export async function loadDraft(category: string): Promise<unknown | undefined> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + category);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function saveDraft(category: string, state: unknown): void {
  AsyncStorage.setItem(PREFIX + category, JSON.stringify(state)).catch(() => {});
}

export function clearDraft(category: string): void {
  AsyncStorage.removeItem(PREFIX + category).catch(() => {});
}
