/**
 * 重複登録の検知（仕様書 7.1 / 詳細仕様書 6.2）
 * 文字列の正規化による単純な判定（AIによる同義語判定は将来機能）。
 *  - 全角/半角・大文字/小文字・カタカナ/ひらがなの違いを吸収
 *  - 空白・記号を除去
 *  - 一方がもう一方を含む（例：「牛乳」と「牛乳 1L」）
 */

export interface Candidate {
  id: number;
  name: string;
}

/** 無視する記号（NFKC 後なので全角記号の多くは半角になっている） */
const SYMBOL_RE = /[!-/:-@[-`{-~、。・「」『』【】〜～※]/;

export function normalizeName(name: string): string {
  let nfkc = name;
  try {
    // 全角英数→半角など（normalize が使えない環境ではそのまま）
    nfkc = typeof name.normalize === 'function' ? name.normalize('NFKC') : name;
  } catch {
    nfkc = name;
  }
  nfkc = nfkc.toLowerCase();
  let out = '';
  for (const ch of nfkc) {
    const code = ch.charCodeAt(0);
    if (/\s/.test(ch)) continue;
    // カタカナ（ァ〜ヶ）→ ひらがな
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else if (!SYMBOL_RE.test(ch)) {
      out += ch;
    }
  }
  return out;
}

/** 数量・単位表記（例: 1l, 500ml, 2個）を取り除いた中核部分 */
export function coreName(normalized: string): string {
  return normalized.replace(/[0-9.]+(ml|l|kg|g|個|本|袋|箱|枚|ぱっく|かん|缶)?/g, '');
}

export function findDuplicates(newName: string, existing: Candidate[], excludeId?: number): Candidate[] {
  const n = normalizeName(newName);
  if (!n) return [];
  const core = coreName(n) || n;
  return existing.filter((c) => {
    if (c.id === excludeId) return false;
    const e = normalizeName(c.name);
    if (!e) return false;
    const eCore = coreName(e) || e;
    return (
      e === n ||
      eCore === core ||
      (core.length >= 2 && eCore.length >= 2 && (eCore.includes(core) || core.includes(eCore)))
    );
  });
}

/** 検索用：部分一致（正規化して比較） */
export function matchesQuery(query: string, ...texts: (string | null | undefined)[]): boolean {
  const q = normalizeName(query);
  if (!q) return true;
  return texts.some((t) => !!t && normalizeName(t).includes(q));
}
