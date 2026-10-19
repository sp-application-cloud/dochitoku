import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SelectDialog } from '../components/dialogs';
import { ErrandRow, ProductRow, StoreRow } from '../components/rows';
import { Chip, ChipRow, EmptyState, Header } from '../components/ui';
import { values } from '../data/db';
import {
  DUE_FILTER_LABEL,
  DueFilter,
  errandCountByStore,
  errandView,
  filterProducts,
  openCountByStore,
  sortedCategories,
  sortedStores,
} from '../data/selectors';
import { todayString } from '../domain/logic/dates';
import { matchesQuery } from '../domain/logic/duplicate';
import { Id, isOpenErrand, STORE_CATEGORY_LABEL } from '../domain/types';
import { useDb } from '../state/store';
import { colors, font, radius } from '../theme';

type Tab = 'product' | 'store' | 'errand';

/** 画面10：検索（詳細仕様書 16 / MASTER_PROMPT §27） */
export default function Search() {
  const today = todayString();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('product');
  const [includeDone, setIncludeDone] = useState(false);
  const [storeId, setStoreId] = useState<Id | null>(null);
  const [categoryId, setCategoryId] = useState<Id | null>(null);
  const [due, setDue] = useState<DueFilter>('ALL');
  const [dialog, setDialog] = useState<'store' | 'category' | 'due' | null>(null);

  const r = useDb(
    (db) => {
      const counts = openCountByStore(db);
      const ec = errandCountByStore(db);
      return {
        products: filterProducts(db, { status: includeDone ? 'ALL' : 'OPEN', storeId, categoryId, due, priority: null, query: q }, today),
        stores: sortedStores(db)
          .filter((s) => matchesQuery(q, s.name, s.address, STORE_CATEGORY_LABEL[s.category], s.memo))
          .map((s) => ({ s, open: counts[s.id] ?? 0, errands: ec[s.id] ?? 0 })),
        errands: values(db.errands)
          .filter((e) => includeDone || isOpenErrand(e.status))
          .map((e) => errandView(db, e))
          .filter((v) => matchesQuery(q, v.productName, v.errand.memo, v.assigneeName, v.requesterName, v.storeName))
          .sort((a, b) => b.errand.createdAt - a.errand.createdAt),
        allStores: sortedStores(db),
        categories: sortedCategories(db),
      };
    },
    [q, includeDone, storeId, categoryId, due, today],
  );

  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: 'product', label: '商品', n: r.products.length },
    { key: 'store', label: '店舗', n: r.stores.length },
    { key: 'errand', label: 'おつかい', n: r.errands.length },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="検索" back />
      <View style={{ backgroundColor: colors.card }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="商品名・店舗名・メモ・カテゴリ"
          placeholderTextColor={colors.faint}
          accessibilityLabel="検索キーワード"
          autoFocus
          style={st.search}
        />
        <View style={st.tabs}>
          {tabs.map((t) => (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={[st.tab, tab === t.key && st.tabOn]} accessibilityRole="tab">
              <Text style={[st.tabText, tab === t.key && { color: colors.primary }]}>
                {t.label}({t.n})
              </Text>
            </Pressable>
          ))}
        </View>
        {tab !== 'store' ? (
          <ChipRow>
            <Chip label="購入済み・完了も含む" selected={includeDone} onPress={() => setIncludeDone((v) => !v)} />
            {tab === 'product' ? (
              <>
                <Chip label={r.allStores.find((s) => s.id === storeId)?.name ?? '店舗'} selected={storeId != null} onPress={() => setDialog('store')} />
                <Chip label={r.categories.find((c) => c.id === categoryId)?.name ?? 'カテゴリ'} selected={categoryId != null} onPress={() => setDialog('category')} />
                <Chip label={due === 'ALL' ? '期限' : DUE_FILTER_LABEL[due]} selected={due !== 'ALL'} onPress={() => setDialog('due')} />
              </>
            ) : null}
          </ChipRow>
        ) : null}
      </View>
      {tab === 'product' ? (
        <FlatList
          data={r.products}
          keyExtractor={(v) => String(v.product.id)}
          renderItem={({ item }) => <ProductRow view={item} today={today} onPress={() => router.push(`/product/${item.product.id}`)} />}
          ListEmptyComponent={<EmptyState message="該当する商品はありません" />}
        />
      ) : tab === 'store' ? (
        <FlatList
          data={r.stores}
          keyExtractor={(x) => String(x.s.id)}
          renderItem={({ item }) => <StoreRow store={item.s} openCount={item.open} errandCount={item.errands} onPress={() => router.push(`/store/${item.s.id}`)} />}
          ListEmptyComponent={<EmptyState message="店舗が見つかりません" />}
        />
      ) : (
        <FlatList
          data={r.errands}
          keyExtractor={(v) => String(v.errand.id)}
          renderItem={({ item }) => <ErrandRow view={item} today={today} onPress={() => router.push(`/errand/${item.errand.id}`)} />}
          ListEmptyComponent={<EmptyState message="該当するおつかいはありません" />}
        />
      )}
      <SelectDialog<Id | null>
        visible={dialog === 'store'}
        title="店舗"
        options={[{ value: null, label: 'すべて' }, ...r.allStores.map((s) => ({ value: s.id as Id | null, label: s.name }))]}
        selected={storeId}
        onSelect={(v) => { setStoreId(v); setDialog(null); }}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Id | null>
        visible={dialog === 'category'}
        title="カテゴリ"
        options={[{ value: null, label: 'すべて' }, ...r.categories.map((c) => ({ value: c.id as Id | null, label: c.name }))]}
        selected={categoryId}
        onSelect={(v) => { setCategoryId(v); setDialog(null); }}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<DueFilter>
        visible={dialog === 'due'}
        title="期限"
        options={(Object.keys(DUE_FILTER_LABEL) as DueFilter[]).map((v) => ({ value: v, label: DUE_FILTER_LABEL[v] }))}
        selected={due}
        onSelect={(v) => { setDue(v); setDialog(null); }}
        onClose={() => setDialog(null)}
      />
    </View>
  );
}

const st = StyleSheet.create({
  search: { margin: 12, backgroundColor: colors.bg, borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  tabText: { fontSize: font.small, fontWeight: '800', color: colors.sub },
});
