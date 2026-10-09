import { ValidationError } from '../engine';

/** 必須の数値入力 */
export function req(v: string, name: string): number {
  if (v.trim() === '') throw new ValidationError(`${name}を入力してください`);
  const n = Number(v);
  if (!Number.isFinite(n)) throw new ValidationError(`${name}は数値で入力してください`);
  return n;
}

/** 任意の数値入力（空なら undefined） */
export function opt(v: string): number | undefined {
  if (v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new ValidationError('数値で入力してください');
  return n;
}
