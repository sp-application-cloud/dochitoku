/** 日付は端末のローカル日付 'YYYY-MM-DD' で扱う */

const pad = (n: number) => String(n).padStart(2, '0');
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayString(now: number = Date.now()): string {
  return toDateString(new Date(now));
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, days: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

/** b - a（日数） */
export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000);
}

export function formatDate(s: string, short = false): string {
  const d = parseDate(s);
  const md = `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`;
  return short ? md : `${d.getFullYear()}/${md}`;
}

export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 期限の表示用ラベル */
export function dueLabel(due: string, today: string): string {
  const diff = diffDays(today, due);
  if (diff === 0) return '今日まで';
  if (diff === 1) return '明日まで';
  if (diff < 0) return `期限切れ(${formatDate(due, true)})`;
  return `${formatDate(due, true)}まで`;
}

/** 期限による分類（ホーム画面・絞り込み） */
export type DueClass = 'OVERDUE' | 'TODAY' | 'SOON' | 'LATER' | 'NONE';
/** 期限間近とみなす日数（明日〜N日後） */
export const SOON_DAYS = 3;

export function classifyDue(due: string | null, today: string): DueClass {
  if (!due) return 'NONE';
  if (due < today) return 'OVERDUE';
  if (due === today) return 'TODAY';
  if (due <= addDays(today, SOON_DAYS)) return 'SOON';
  return 'LATER';
}
