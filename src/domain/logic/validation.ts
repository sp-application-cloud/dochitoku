/**
 * 入力チェック（詳細仕様書 6.1 / 6.3、MASTER_PROMPT §47）
 * - 商品名：必須。前後空白を除去して1文字以上
 * - 数量：任意（未入力時は1）。0以下不可
 * - 予算：任意。0以上の整数
 */

export interface ProductInput {
  name: string;
  quantityText: string;
  budgetText: string;
}

export interface ProductValidation {
  name: string;
  quantity: number | null;
  budget: number | null;
  nameError: string | null;
  quantityError: string | null;
  budgetError: string | null;
  isValid: boolean;
}

/** 全角数字・記号を半角へ */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/．/g, '.')
    .replace(/，/g, ',')
    .replace(/[－ー]/g, '-');
}

const NUMBER_RE = /^-?\d+(\.\d+)?$/;
const INT_RE = /^-?\d+$/;

export function validateProduct(input: ProductInput): ProductValidation {
  const name = input.name.trim();
  const nameError = name.length === 0 ? '商品名を入力してください' : null;

  let quantity: number | null = null;
  let quantityError: string | null = null;
  const q = normalizeDigits(input.quantityText.trim());
  if (q === '') {
    quantity = 1;
  } else if (!NUMBER_RE.test(q)) {
    quantityError = '数量は数値で入力してください';
  } else if (Number(q) <= 0) {
    quantityError = '数量は0より大きい値を入力してください';
  } else {
    quantity = Number(q);
  }

  let budget: number | null = null;
  let budgetError: string | null = null;
  const b = normalizeDigits(input.budgetText.trim()).replace(/,/g, '');
  if (b !== '') {
    if (!INT_RE.test(b)) budgetError = '予算は整数（円）で入力してください';
    else if (Number(b) < 0) budgetError = '予算は0以上で入力してください';
    else budget = Number(b);
  }

  return {
    name,
    quantity,
    budget,
    nameError,
    quantityError,
    budgetError,
    isValid: !nameError && !quantityError && !budgetError,
  };
}

/** 金額（任意入力） */
export function parsePrice(text: string): { value: number | null; error: string | null } {
  const t = normalizeDigits(text.trim()).replace(/,/g, '');
  if (t === '') return { value: null, error: null };
  if (!INT_RE.test(t)) return { value: null, error: '金額は整数（円）で入力してください' };
  if (Number(t) < 0) return { value: null, error: '金額は0以上で入力してください' };
  return { value: Number(t), error: null };
}
