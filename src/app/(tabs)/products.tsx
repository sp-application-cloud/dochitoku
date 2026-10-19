import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { ConfirmDialog, PurchaseDialog, SelectDialog } from '../../components/dialogs';
import { ProductRow } from '../../components/rows';
import { toast } from '../../components/toast';
import { Button, Chip, ChipRow, Divider, EmptyState, Fab, Header, HeaderButton, useOnce } from '../../components/ui';
import {
  defaultProductFilter,
  DUE_FILTER_LABEL,
  DueFilter,
  filterProducts,
  ProductFilter,
  ProductView,
  sortedCategories,
  sortedStores,
  STATUS_FILTER_LABEL,
  StatusFilter,
} from '../../data/selectors';
import { todayString } from '../../domain/logic/dates';
import { Id, isOpenProduct, Priority, PRIORITY_LABEL } from '../../domain/types';
import { deleteProduct, purchaseProduct } from '../../domain/usecases/products';
import { commit, useDb } from '../../state/store';

type FilterDialog = 'status' | 'store' | 'category' | 'due' | 'priority' | null;

/** 画面02：購入予定リスト（詳細仕様書 5） */
export default function Products() {
  const today = todayString();
  const [filter, setFilter] = useState<ProductFilter>(defaultProductFilter);
  const [dialog, setDialog] = useState<FilterDialog>(null);
  const [purchaseTarget, setPurchaseTarget] = useState<ProductView | null>(null);
  const [menuTarget, setMenuTarget] = useState<ProductView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductView | null>(null);
  const once = useOnce();

  const { list, stores, categories } = useDb(
    (db) => ({
      list: filterProducts(db, filter, today),
      stores: sortedStores(db),
      categories: sortedCategories(db),
    }),
    [filter, today],
  );

  const isDefault = JSON.stringify(filter) === JSON.stringify(defaultProductFilter);
  const update = (patch: Partial<ProductFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setDialog(null);
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="購入予定" right={<HeaderButton icon="search" label="検索" onPress={() => router.push('/search')} />} />
      <View style={{ backgroundColor: '#fff' }}>
        <ChipRow>
          <Chip label={STATUS_FILTER_LABEL[filter.status]} selected onPress={() => setDialog('status')} />
          <Chip label={stores.find((s) => s.id === filter.storeId)?.name ?? '店舗'} selected={filter.storeId != null} onPress={() => setDialog('store')} />
          <Chip label={categories.find((c) => c.id === filter.categoryId)?.name ?? 'カテゴリ'} selected={filter.categoryId != null} onPress={() => setDialog('category')} />
          <Chip label={filter.due === 'ALL' ? '期限' : DUE_FILTER_LABEL[filter.due]} selected={filter.due !== 'ALL'} onPress={() => setDialog('due')} />
          <Chip label={filter.priority ? `優先度:${PRIORITY_LABEL[filter.priority]}` : '優先度'} selected={!!filter.priority} onPress={() => setDialog('priority')} />
          {!isDefault ? <Button label="クリア" kind="ghost" onPress={() => setFilter(defaultProductFilter)} /> : null}
        </ChipRow>
        <Divider />
      </View>
      <FlatList
        data={list}
        keyExtractor={(v) => String(v.product.id)}
        renderItem={({ item }) => (
          <ProductRow
            view={item}
            today={today}
            onPress={() => router.push(`/product/${item.product.id}`)}
            onCheck={() => setPurchaseTarget(item)}
            onMenu={() => setMenuTarget(item)}
          />
        )}
        ListEmptyComponent={
          <EmptyState message={isDefault ? '購入予定の商品はありません。\n思いついたらすぐ登録しましょう。' : '条件に一致する商品はありません'} />
        }
        contentContainerStyle={{ paddingBottom: 96 }}
      />
      <Fab label="商品を追加" onPress={() => router.push('/product/new')} />

      <PurchaseDialog
        productName={purchaseTarget?.product.name ?? null}
        onCancel={() => setPurchaseTarget(null)}
        onConfirm={(price) =>
          once(() => {
            const id = purchaseTarget!.product.id;
            setPurchaseTarget(null);
            const ok = commit((d, now) => purchaseProduct(d, now, id, price));
            toast(ok ? '購入済みにしました（購入履歴に保存）' : 'この商品は既に購入済みです');
          })
        }
      />
      <SelectDialog<string>
        visible={!!menuTarget}
        title={menuTarget?.product.name ?? ''}
        options={[
          { value: 'edit', label: '編集' },
          ...(menuTarget && isOpenProduct(menuTarget.product.status) ? [{ value: 'errand', label: 'おつかいにする' }] : []),
          { value: 'delete', label: '削除' },
        ]}
        selected={null}
        onClose={() => setMenuTarget(null)}
        onSelect={(v) => {
          const t = menuTarget!;
          setMenuTarget(null);
          if (v === 'edit') router.push(`/product/${t.product.id}`);
          else if (v === 'errand') router.push(`/errand/edit?productId=${t.product.id}`);
          else setDeleteTarget(t);
        }}
      />
      <ConfirmDialog
        visible={!!deleteTarget}
        title="この商品を削除しますか？"
        message={`「${deleteTarget?.product.name ?? ''}」を削除します。購入履歴は削除されません。`}
        confirmLabel="削除"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() =>
          once(() => {
            const id = deleteTarget!.product.id;
            setDeleteTarget(null);
            commit((d, now) => deleteProduct(d, now, id));
            toast('削除しました');
          })
        }
      />

      <SelectDialog<StatusFilter>
        visible={dialog === 'status'}
        title="状態"
        options={(['OPEN', 'PURCHASED', 'ALL'] as StatusFilter[]).map((v) => ({ value: v, label: STATUS_FILTER_LABEL[v] }))}
        selected={filter.status}
        onSelect={(v) => update({ status: v })}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Id | null>
        visible={dialog === 'store'}
        title="店舗で絞り込み"
        options={[{ value: null, label: 'すべて' }, ...stores.map((s) => ({ value: s.id as Id | null, label: s.name, sub: s.address }))]}
        selected={filter.storeId}
        onSelect={(v) => update({ storeId: v })}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Id | null>
        visible={dialog === 'category'}
        title="カテゴリで絞り込み"
        options={[{ value: null, label: 'すべて' }, ...categories.map((c) => ({ value: c.id as Id | null, label: c.name }))]}
        selected={filter.categoryId}
        onSelect={(v) => update({ categoryId: v })}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<DueFilter>
        visible={dialog === 'due'}
        title="期限で絞り込み"
        options={(Object.keys(DUE_FILTER_LABEL) as DueFilter[]).map((v) => ({ value: v, label: DUE_FILTER_LABEL[v] }))}
        selected={filter.due}
        onSelect={(v) => update({ due: v })}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Priority | null>
        visible={dialog === 'priority'}
        title="優先度で絞り込み"
        options={[{ value: null, label: 'すべて' }, ...(['HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((p) => ({ value: p as Priority | null, label: PRIORITY_LABEL[p] }))]}
        selected={filter.priority}
        onSelect={(v) => update({ priority: v })}
        onClose={() => setDialog(null)}
      />
    </View>
  );
}
