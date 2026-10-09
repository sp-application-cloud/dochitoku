/** 表示用フォーマッタ（Intl 非依存） */

function withCommas(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 数値を桁区切り＋指定小数桁で表示（末尾の0は省略） */
export function num(value: number, maxDigits = 2): string {
  if (!isFinite(value)) return '—';
  const neg = value < 0;
  const fixed = Math.abs(value).toFixed(maxDigits);
  let [i, d] = fixed.split('.');
  if (d) d = d.replace(/0+$/, '');
  const s = withCommas(i) + (d ? '.' + d : '');
  return (neg ? '-' : '') + s;
}

/** 円表示（小数は2桁まで） */
export function yen(value: number, maxDigits = 2): string {
  return `${num(value, maxDigits)}円`;
}

/** 円表示（整数に丸める） */
export function yenRound(value: number): string {
  return `${num(Math.round(value), 0)}円`;
}

/** 分表示。60分以上は「1時間30分」形式 */
export function minutes(value: number): string {
  if (!isFinite(value)) return '—';
  const m = Math.round(value);
  if (m < 60) return `${m}分`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h}時間` : `${h}時間${r}分`;
}

export function percent(value: number, digits = 1): string {
  if (!isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

/** 小さい差（1%未満）は小数2桁で表示（例：0.28%） */
export function diffPercent(value: number): string {
  if (!isFinite(value)) return '—';
  return value < 1 ? `${value.toFixed(2)}%` : `${value.toFixed(1)}%`;
}

export function score(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '');
}
