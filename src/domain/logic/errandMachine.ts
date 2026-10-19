import { ErrandStatus, isOpenErrand } from '../types';

/**
 * おつかいの状態遷移（詳細仕様書 8.2 / 8.3 / 20.2）
 * REQUESTED → ACKNOWLEDGED → SHOPPING → COMPLETED
 * REQUESTED / ACKNOWLEDGED / SHOPPING → CANCELLED
 */
export type ErrandAction = 'ACKNOWLEDGE' | 'START_SHOPPING' | 'COMPLETE' | 'CANCEL';

export const ERRAND_ACTIONS: ErrandAction[] = ['ACKNOWLEDGE', 'START_SHOPPING', 'COMPLETE', 'CANCEL'];

export const ERRAND_ACTION_META: Record<ErrandAction, { label: string; to: ErrandStatus }> = {
  ACKNOWLEDGE: { label: '確認する', to: 'ACKNOWLEDGED' },
  START_SHOPPING: { label: '買い物開始', to: 'SHOPPING' },
  COMPLETE: { label: '購入完了', to: 'COMPLETED' },
  CANCEL: { label: 'キャンセル', to: 'CANCELLED' },
};

export function canTransition(from: ErrandStatus, to: ErrandStatus): boolean {
  switch (to) {
    case 'ACKNOWLEDGED':
      return from === 'REQUESTED';
    case 'SHOPPING':
      return from === 'ACKNOWLEDGED';
    case 'COMPLETED':
      return from === 'SHOPPING';
    case 'CANCELLED':
      return isOpenErrand(from);
    default:
      return false;
  }
}

/** 現在の状態で表示するボタン */
export function availableActions(status: ErrandStatus): ErrandAction[] {
  return ERRAND_ACTIONS.filter((a) => canTransition(status, ERRAND_ACTION_META[a].to));
}
