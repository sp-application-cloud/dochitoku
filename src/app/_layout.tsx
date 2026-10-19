import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ConfirmDialog } from '../components/dialogs';
import { ToastHost } from '../components/toast';
import { Loading } from '../components/ui';
import { ShoppingSession } from '../domain/types';
import { abandonShopping, getActiveSession } from '../domain/usecases/shopping';
import { rescheduleReminders } from '../services/notifications';
import { commit, getDb, loadStore, useDb, useStoreStatus } from '../state/store';
import { colors } from '../theme';

export default function RootLayout() {
  const { loaded, saveError } = useStoreStatus();
  const [pending, setPending] = useState<ShoppingSession | null>(null);
  const checked = useRef(false);

  useEffect(() => {
    loadStore();
  }, []);

  // 起動時に「買い物中のセッション」が残っていれば再開を確認する（MASTER_PROMPT §14 / ERR-10）
  useEffect(() => {
    if (!loaded || checked.current) return;
    checked.current = true;
    setPending(getActiveSession(getDb()));
  }, [loaded]);

  // データが変わったら通知の予約を更新（iOS / Android のみ）
  const db = useDb((d) => d);
  useEffect(() => {
    if (loaded) rescheduleReminders(db);
  }, [db, loaded]);

  const storeName = pending?.storeId != null ? db.stores[pending.storeId]?.name : null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {loaded ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <Loading />
        </View>
      )}
      {saveError ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.warn, padding: 6 }} pointerEvents="none">
          <Text style={{ color: '#fff', textAlign: 'center', fontSize: 12 }}>データを保存できませんでした。この端末の空き容量やブラウザの設定を確認してください。</Text>
        </View>
      ) : null}
      <ConfirmDialog
        visible={!!pending}
        title="買い物中のセッションがあります"
        message={`${storeName ? `「${storeName}」での` : ''}買い物が途中で終了しています。再開しますか？\n「終了」を選ぶと、チェックした内容は破棄され、商品は購入予定に戻ります。`}
        confirmLabel="再開"
        cancelLabel="終了"
        dismissable={false}
        onConfirm={() => {
          const id = pending!.id;
          setPending(null);
          router.push(`/shopping/${id}`);
        }}
        onCancel={() => {
          const id = pending!.id;
          setPending(null);
          commit((d, now) => abandonShopping(d, now, id));
        }}
      />
      <ToastHost />
    </SafeAreaProvider>
  );
}
