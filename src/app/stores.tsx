import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { StoreRow } from '../components/rows';
import { Chip, ChipRow, EmptyState, Fab, Header } from '../components/ui';
import { errandCountByStore, openCountByStore, sortedStores } from '../data/selectors';
import { matchesQuery } from '../domain/logic/duplicate';
import { STORE_CATEGORY_LABEL } from '../domain/types';
import { setFavorite } from '../domain/usecases/stores';
import { commit, useDb } from '../state/store';
import { colors, radius } from '../theme';

/** 画面13：店舗管理（お気に入り等の管理） */
export default function Stores() {
  const [q, setQ] = useState('');
  const [fav, setFav] = useState(false);
  const [plans, setPlans] = useState(false);
  const rows = useDb(
    (db) => {
      const counts = openCountByStore(db);
      const ec = errandCountByStore(db);
      return sortedStores(db)
        .map((s) => ({ s, open: counts[s.id] ?? 0, errands: ec[s.id] ?? 0 }))
        .filter((r) => !fav || r.s.isFavorite)
        .filter((r) => !plans || r.open + r.errands > 0)
        .filter((r) => matchesQuery(q, r.s.name, r.s.address, STORE_CATEGORY_LABEL[r.s.category]));
    },
    [q, fav, plans],
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="店舗管理" back />
      <View style={{ backgroundColor: colors.card, paddingTop: 10 }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="店舗名・住所・カテゴリで検索"
          placeholderTextColor={colors.faint}
          accessibilityLabel="店舗を検索"
          style={{ marginHorizontal: 16, backgroundColor: colors.bg, borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink }}
        />
        <ChipRow>
          <Chip label="お気に入りのみ" selected={fav} onPress={() => setFav((v) => !v)} color={colors.favorite} />
          <Chip label="購入予定あり" selected={plans} onPress={() => setPlans((v) => !v)} />
        </ChipRow>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.s.id)}
        renderItem={({ item }) => (
          <StoreRow
            store={item.s}
            openCount={item.open}
            errandCount={item.errands}
            onPress={() => router.push(`/store/${item.s.id}`)}
            onFavorite={() => commit((d, now) => setFavorite(d, now, item.s.id, !item.s.isFavorite))}
          />
        )}
        ListEmptyComponent={<EmptyState message={'店舗が見つかりません。\n地図から店舗を探すか、手動で登録してください。'} />}
        contentContainerStyle={{ paddingBottom: 96 }}
      />
      <Fab label="店舗を手動登録" onPress={() => router.push('/store/edit')} />
    </View>
  );
}
