import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog } from '../../components/dialogs';
import { toast } from '../../components/toast';
import { Button, EmptyState, HeaderButton, Screen, Tag, useOnce } from '../../components/ui';
import { errandView } from '../../data/selectors';
import { formatDate, formatDateTime } from '../../domain/logic/dates';
import { availableActions, ERRAND_ACTION_META, ErrandAction } from '../../domain/logic/errandMachine';
import { formatQuantity } from '../../domain/logic/format';
import { ERRAND_STATUS_LABEL, isOpenErrand } from '../../domain/types';
import { transitionErrand } from '../../domain/usecases/errands';
import { startShoppingAt } from '../../state/actions';
import { commit, useDb } from '../../state/store';
import { colors, font } from '../../theme';

/** おつかい詳細：状態遷移ボタン（詳細仕様書 8.3） */
export default function ErrandDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const errandId = Number(id);
  const once = useOnce();
  const [confirm, setConfirm] = useState<ErrandAction | null>(null);
  const v = useDb((db) => (db.errands[errandId] ? errandView(db, db.errands[errandId]) : null), [errandId]);

  if (!v) {
    return (
      <Screen title="おつかい詳細" back>
        <EmptyState message="おつかいが見つかりません" />
      </Screen>
    );
  }
  const e = v.errand;
  const actions = availableActions(e.status);

  // 二重タップしても状態遷移のルール（errandMachine）で2回目は実行されない
  const perform = (a: ErrandAction) => {
    {
      const r = commit((d, now) => transitionErrand(d, now, errandId, a));
      if (r.kind === 'notAllowed') toast(r.message);
      else
        toast(
          r.newStatus === 'COMPLETED'
            ? '購入完了にしました（購入履歴に保存）'
            : r.newStatus === 'CANCELLED'
              ? 'おつかいをキャンセルしました'
              : `「${ERRAND_STATUS_LABEL[r.newStatus]}」にしました`,
        );
    }
  };

  return (
    <Screen
      title="おつかい詳細"
      back
      right={isOpenErrand(e.status) ? <HeaderButton icon="edit" label="編集" onPress={() => router.push(`/errand/edit?id=${e.id}`)} /> : null}
      contentStyle={{ padding: 16 }}
    >
      <Tag label={ERRAND_STATUS_LABEL[e.status]} color={e.status === 'CANCELLED' ? colors.faint : colors.errand} />
      <Text style={st.title}>
        {v.productName ?? '（削除された商品）'}
        {v.quantity != null ? `  ${formatQuantity(v.quantity, v.unit)}` : ''}
      </Text>
      <View style={st.table}>
        <Line label="依頼者" value={v.requesterName ?? '-'} />
        <Line label="担当者" value={v.assigneeName ?? '未定'} />
        <Line label="店舗" value={v.storeName ?? '未設定'} />
        <Line label="期限" value={e.dueDate ? formatDate(e.dueDate) : 'なし'} />
        {e.memo ? <Line label="メモ" value={e.memo} /> : null}
        <Line label="依頼日時" value={formatDateTime(e.createdAt)} />
        {e.completedAt ? <Line label={e.status === 'COMPLETED' ? '完了日時' : '終了日時'} value={formatDateTime(e.completedAt)} /> : null}
      </View>

      <View style={{ gap: 10, marginTop: 20 }}>
        {actions
          .filter((a) => a !== 'CANCEL')
          .map((a) => (
            <Button key={a} label={ERRAND_ACTION_META[a].label} big onPress={() => (a === 'COMPLETE' ? setConfirm(a) : perform(a))} />
          ))}
        {/* 仕様書 21-18：おつかい → 買い物モード → 購入済み */}
        {e.status === 'SHOPPING' && e.storeId != null ? (
          <Button label="この店舗の買い物モードを開く" kind="outline" icon="cart" onPress={() => once(() => startShoppingAt(e.storeId!))} />
        ) : null}
        {actions.includes('CANCEL') ? <Button label="キャンセル" kind="danger" onPress={() => setConfirm('CANCEL')} /> : null}
      </View>

      <ConfirmDialog
        visible={!!confirm}
        title={confirm === 'CANCEL' ? 'このおつかいをキャンセルしますか？' : '購入完了にしますか？'}
        message={confirm === 'CANCEL' ? '商品は購入予定に残ります。' : '商品を購入済みにして、購入履歴に保存します。'}
        confirmLabel={confirm === 'CANCEL' ? 'キャンセルする' : '購入完了'}
        cancelLabel="戻る"
        destructive={confirm === 'CANCEL'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const a = confirm!;
          setConfirm(null);
          perform(a);
        }}
      />
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.line}>
      <Text style={st.label}>{label}</Text>
      <Text style={st.value}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 8, marginBottom: 12 },
  table: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  line: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  label: { width: 90, fontSize: font.small, color: colors.sub, fontWeight: '700' },
  value: { flex: 1, fontSize: font.body, color: colors.ink },
});
