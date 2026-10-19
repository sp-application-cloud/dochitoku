import { router } from 'expo-router';
import { toast } from '../components/toast';
import { Id } from '../domain/types';
import { startShopping } from '../domain/usecases/shopping';
import { commit, getDb } from './store';

/** 店舗で買い物を開始し、買い物モードへ移動する（複数画面から使う共通処理） */
export function startShoppingAt(storeId: Id) {
  const r = commit((d, now) => startShopping(d, now, storeId));
  switch (r.kind) {
    case 'started':
    case 'resume':
      router.push(`/shopping/${r.sessionId}`);
      break;
    case 'otherActive': {
      const name = r.storeId != null ? getDb().stores[r.storeId]?.name : null;
      toast(`${name ?? '別の店舗'}で買い物中です。先にその買い物を終了してください。`);
      router.push(`/shopping/${r.sessionId}`);
      break;
    }
    case 'nothingToBuy':
      toast('この店舗に登録された購入予定はありません');
      break;
  }
}

/** 地図で店舗を選んだ結果を、呼び出し元（商品登録画面）へ渡す */
let pickHandler: ((storeId: Id) => void) | null = null;
export function setStorePickHandler(h: ((storeId: Id) => void) | null) {
  pickHandler = h;
}
export function deliverPickedStore(storeId: Id) {
  pickHandler?.(storeId);
}
