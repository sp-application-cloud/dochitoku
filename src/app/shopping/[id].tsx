import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog, Dialog } from '../../components/dialogs';
import { Icon } from '../../components/icons';
import { toast } from '../../components/toast';
import { Button, EmptyState, Footer, Header, HeaderButton, Tag, useOnce, goBack } from '../../components/ui';
import { shoppingRows } from '../../data/selectors';
import { formatQuantity } from '../../domain/logic/format';
import { abandonShopping, completeShopping, toggleShoppingItem } from '../../domain/usecases/shopping';
import { commit, useDb } from '../../state/store';
import { colors, font } from '../../theme';

/** 画面04：買い物モード（MASTER_PROMPT §12・§43 / 詳細仕様書 9） */
export default function Shopping() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const once = useOnce();
  const [confirm, setConfirm] = useState(false);
  const [abandon, setAbandon] = useState(false);
  const [menu, setMenu] = useState(false);
  const [result, setResult] = useState<{ purchased: number; remaining: number } | null>(null);

  const { session, storeName, rows } = useDb(
    (db) => {
      const s = db.sessions[sessionId] ?? null;
      return { session: s, storeName: s?.storeId != null ? db.stores[s.storeId]?.name ?? null : null, rows: shoppingRows(db, sessionId) };
    },
    [sessionId],
  );
  const checked = rows.filter((r) => r.item.status === 'CHECKED').length;
  const unchecked = rows.filter((r) => r.item.status === 'UNCHECKED');
  const active = session?.status === 'ACTIVE';

  const finish = (msg: string) => {
    toast(msg);
    goBack();
  };

  if (!session || (!active && !result)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="買い物モード" back />
        <EmptyState message={session ? 'この買い物は既に終了しています。' : '買い物が見つかりません。'} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="買い物モード" subtitle={storeName ?? undefined} back right={active ? <HeaderButton icon="more" label="メニュー" onPress={() => setMenu(true)} /> : null} />
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.product.id)}
        renderItem={({ item }) => {
          const on = item.item.status === 'CHECKED';
          return (
            // 片手で押しやすい大きな行（MASTER_PROMPT §40）
            <Pressable
              onPress={() => {
                if (!commit((d, now) => toggleShoppingItem(d, now, sessionId, item.product.id, !on))) toast('この買い物は既に終了しています');
              }}
              style={({ pressed }) => [st.row, on && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.7 }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={item.product.name}
            >
              <View style={[st.box, on && st.boxOn]}>{on ? <Icon name="check" size={22} color="#fff" weight="bold" /> : null}</View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[st.name, on && st.done]}>{item.product.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={st.qty}>{formatQuantity(item.product.quantity, item.product.unit)}</Text>
                  {item.hasErrand ? <Tag label={`おつかい${item.errandRequesterName ? `（依頼：${item.errandRequesterName}）` : ''}`} color={colors.errand} /> : null}
                  {item.product.priority === 'HIGH' ? <Tag label="優先度:高" color={colors.warn} /> : null}
                </View>
                {item.product.memo ? <Text style={st.memo}>{item.product.memo}</Text> : null}
              </View>
            </Pressable>
          );
        }}
      />
      {active ? (
        <Footer>
          <Text style={st.progress}>
            チェック済み {checked} / {rows.length}
            {rows.length - checked > 0 ? `（未購入 ${rows.length - checked}件）` : '（すべてチェック済み）'}
          </Text>
          <View style={st.bar}>
            <View style={[st.barFill, { width: `${rows.length ? (checked / rows.length) * 100 : 0}%` }]} />
          </View>
          <Button label="購入完了" big onPress={() => setConfirm(true)} testID="complete-shopping" />
        </Footer>
      ) : null}

      {/* 一括購入完了の確認（詳細仕様書 3.2・9.3：未チェック商品を表示） */}
      <ConfirmDialog
        visible={confirm}
        title={checked > 0 ? `チェックした${checked}件を購入済みにしますか？` : 'チェックした商品がありません'}
        message={
          (checked > 0 ? '購入済みにして、購入履歴に保存します。\n' : '') +
          (unchecked.length
            ? `\n未チェックの商品（${unchecked.length}件）は購入予定に残ります：\n${unchecked
                .slice(0, 8)
                .map((r) => r.product.name)
                .join('、')}${unchecked.length > 8 ? ' ほか' : ''}`
            : '') +
          (checked === 0 ? '\nこのまま買い物を終了しますか？' : '')
        }
        confirmLabel={checked > 0 ? '購入完了' : '終了する'}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          once(() => {
            setConfirm(false);
            const r = commit((d, now) => completeShopping(d, now, sessionId));
            if (r.kind === 'completed') setResult({ purchased: r.purchasedCount, remaining: r.remainingCount });
            else toast('この買い物は既に終了しています');
          })
        }
      />
      <Dialog
        visible={menu}
        title="メニュー"
        onRequestClose={() => setMenu(false)}
        actions={<Button label="閉じる" kind="ghost" onPress={() => setMenu(false)} />}
      >
        <Button
          label="買い物を中断する"
          kind="danger"
          onPress={() => {
            setMenu(false);
            setAbandon(true);
          }}
        />
      </Dialog>
      <ConfirmDialog
        visible={abandon}
        title="買い物を中断しますか？"
        message="チェックした内容は破棄され、すべての商品が購入予定に戻ります。"
        confirmLabel="中断する"
        destructive
        onCancel={() => setAbandon(false)}
        onConfirm={() =>
          once(() => {
            setAbandon(false);
            commit((d, now) => abandonShopping(d, now, sessionId));
            finish('買い物を中断しました。商品は購入予定に戻りました。');
          })
        }
      />
      <ConfirmDialog
        visible={!!result}
        title="お買い物おつかれさまでした"
        message={result ? `${result.purchased}件を購入済みにしました（購入履歴に保存）。${result.remaining ? `\n未購入の${result.remaining}件は購入予定に残っています。` : ''}` : ''}
        confirmLabel="OK"
        cancelLabel="購入履歴を見る"
        dismissable={false}
        onConfirm={() => {
          setResult(null);
          goBack();
        }}
        onCancel={() => {
          setResult(null);
          router.replace('/history');
        }}
      />
    </View>
  );
}

const st = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  box: { width: 34, height: 34, borderRadius: 10, borderWidth: 2.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink },
  done: { textDecorationLine: 'line-through', color: colors.faint },
  qty: { fontSize: 16, color: colors.ink },
  memo: { fontSize: font.small, color: colors.sub },
  progress: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, marginVertical: 10, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.primary },
});
