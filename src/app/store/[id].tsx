import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog, PromptDialog } from '../../components/dialogs';
import { Icon } from '../../components/icons';
import { ErrandRow, ProductRow } from '../../components/rows';
import { toast } from '../../components/toast';
import { Button, EmptyState, HeaderButton, Screen, SectionTitle, Tag, useOnce, goBack } from '../../components/ui';
import { openErrandsByStore, openProductsByStore } from '../../data/selectors';
import { todayString } from '../../domain/logic/dates';
import { STORE_CATEGORY_LABEL, STORE_SOURCE_LABEL, Store } from '../../domain/types';
import { shoppingTargets } from '../../domain/usecases/shopping';
import { deleteStore, linkedOpenProductCount, setFavorite } from '../../domain/usecases/stores';
import { startShoppingAt } from '../../state/actions';
import { commit, getDb, useDb } from '../../state/store';
import { colors, font, radius } from '../../theme';

/** 画面06：店舗詳細（詳細仕様書 11） */
export default function StoreDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const storeId = Number(id);
  const today = todayString();
  const once = useOnce();
  const [memoOpen, setMemoOpen] = useState(false);
  const [deleteCount, setDeleteCount] = useState<number | null>(null);

  const data = useDb(
    (db) => ({
      store: db.stores[storeId] ?? null,
      products: openProductsByStore(db, storeId),
      errands: openErrandsByStore(db, storeId),
      targets: db.stores[storeId] ? shoppingTargets(db, storeId).length : 0,
    }),
    [storeId],
  );
  const store = data.store;
  if (!store) {
    return (
      <Screen title="店舗詳細" back>
        <EmptyState message="店舗が見つかりません。削除された可能性があります。" />
      </Screen>
    );
  }

  return (
    <Screen
      title={store.name}
      back
      right={
        <>
          <HeaderButton
            icon="heart"
            label={store.isFavorite ? 'お気に入り解除' : 'お気に入り登録'}
            color={store.isFavorite ? colors.favorite : colors.ink}
            onPress={() => commit((d, now) => setFavorite(d, now, store.id, !store.isFavorite))}
          />
          <HeaderButton icon="edit" label="編集" onPress={() => router.push(`/store/edit?id=${store.id}`)} />
          <HeaderButton icon="trash" label="削除" onPress={() => setDeleteCount(linkedOpenProductCount(getDb(), store.id))} />
        </>
      }
      footer={
        <Button
          label={`買い物を開始（${data.targets}件）`}
          icon="cart"
          big
          disabled={data.targets === 0}
          onPress={() => once(() => startShoppingAt(store.id))}
        />
      }
    >
      <View style={st.info}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Tag label={STORE_CATEGORY_LABEL[store.category]} />
          <Tag label={`情報源：${STORE_SOURCE_LABEL[store.source]}`} color={colors.faint} />
          {store.isFavorite ? <Tag label="お気に入り" color={colors.favorite} /> : null}
        </View>
        {store.address ? <Text style={st.text}>{store.address}</Text> : null}
        {store.openingHours ? <Text style={st.text}>営業時間：{store.openingHours}</Text> : null}
        {store.phone ? (
          <Pressable onPress={() => Linking.openURL(`tel:${store.phone!.replace(/[^\d+]/g, '')}`)} style={st.inline} accessibilityRole="link">
            <Icon name="phone" size={18} color={colors.primary} />
            <Text style={[st.text, { color: colors.primary }]}>{store.phone}</Text>
          </Pressable>
        ) : null}
        {store.source === 'EXTERNAL' ? <Text style={st.attr}>店舗情報 © OpenStreetMap contributors</Text> : null}
        <Pressable onPress={() => setMemoOpen(true)} style={({ pressed }) => [st.memo, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="店舗メモを編集">
          <Text style={{ color: store.memo ? colors.ink : colors.sub, fontSize: font.body }}>{store.memo ? `メモ：${store.memo}` : 'メモを追加（タップして編集）'}</Text>
        </Pressable>
        {store.latitude != null || store.address ? (
          <Button label="経路案内（地図アプリ）" kind="outline" icon="route" onPress={() => openRoute(store)} style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </View>

      <SectionTitle
        title={`購入予定（${data.products.length}件）`}
        right={<Button label="商品を追加" kind="ghost" icon="plus" onPress={() => router.push(`/product/new?storeId=${store.id}`)} />}
      />
      {data.products.length === 0 && data.errands.length === 0 ? (
        <EmptyState
          message="この店舗に登録された購入予定はありません"
          action={<Button label="商品を追加" kind="outline" icon="plus" onPress={() => router.push(`/product/new?storeId=${store.id}`)} />}
        />
      ) : null}
      {data.products.map((v) => (
        <ProductRow key={v.product.id} view={v} today={today} onPress={() => router.push(`/product/${v.product.id}`)} />
      ))}
      {data.errands.length ? (
        <>
          <SectionTitle title={`おつかい（${data.errands.length}件）`} />
          {data.errands.map((v) => (
            <ErrandRow key={v.errand.id} view={v} today={today} onPress={() => router.push(`/errand/${v.errand.id}`)} />
          ))}
        </>
      ) : null}

      <PromptDialog
        visible={memoOpen}
        title="店舗メモ"
        label="メモ"
        initial={store.memo ?? ''}
        multiline
        onCancel={() => setMemoOpen(false)}
        onConfirm={(t) => {
          setMemoOpen(false);
          commit((d, now) => {
            const s = d.stores[store.id];
            if (s) {
              s.memo = t.trim() || null;
              s.updatedAt = now;
            }
          });
          toast('メモを保存しました');
        }}
      />
      <ConfirmDialog
        visible={deleteCount != null}
        title="この店舗を削除しますか？"
        message={
          deleteCount
            ? `この店舗に紐付いた未購入の商品${deleteCount}件は「店舗未設定」になります（商品とこの店舗の紐付けを解除します）。`
            : '店舗を削除します。'
        }
        confirmLabel="削除"
        destructive
        onCancel={() => setDeleteCount(null)}
        onConfirm={() =>
          once(() => {
            setDeleteCount(null);
            const r = commit((d) => deleteStore(d, store.id));
            if (r.kind === 'blocked') toast(r.message);
            else {
              toast('店舗を削除しました');
              goBack();
            }
          })
        }
      />
    </Screen>
  );
}

function openRoute(store: Store) {
  const label = encodeURIComponent(store.name);
  const hasLoc = store.latitude != null && store.longitude != null;
  const url =
    Platform.OS === 'web'
      ? hasLoc
        ? `https://www.openstreetmap.org/directions?to=${store.latitude},${store.longitude}`
        : `https://www.openstreetmap.org/search?query=${encodeURIComponent(store.address ?? store.name)}`
      : Platform.OS === 'ios'
        ? hasLoc
          ? `maps:0,0?q=${label}&ll=${store.latitude},${store.longitude}`
          : `maps:0,0?q=${encodeURIComponent(store.address ?? store.name)}`
        : hasLoc
          ? `geo:${store.latitude},${store.longitude}?q=${store.latitude},${store.longitude}(${label})`
          : `geo:0,0?q=${encodeURIComponent(store.address ?? store.name)}`;
  Linking.openURL(url).catch(() => toast('地図アプリを開けませんでした'));
}

const st = StyleSheet.create({
  info: { backgroundColor: colors.card, padding: 16, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  text: { fontSize: font.body, color: colors.ink },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  attr: { fontSize: font.tiny, color: colors.sub },
  memo: { backgroundColor: colors.bg, borderRadius: radius.m, padding: 12 },
});
