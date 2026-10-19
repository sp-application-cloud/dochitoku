import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ErrandRow } from '../../components/rows';
import { EmptyState, Fab, Header } from '../../components/ui';
import { values } from '../../data/db';
import { errandView } from '../../data/selectors';
import { todayString } from '../../domain/logic/dates';
import { isOpenErrand } from '../../domain/types';
import { useDb } from '../../state/store';
import { colors, font } from '../../theme';

type Tab = 'OPEN' | 'COMPLETED' | 'CANCELLED';
const TABS: { key: Tab; label: string }[] = [
  { key: 'OPEN', label: '進行中' },
  { key: 'COMPLETED', label: '購入済み' },
  { key: 'CANCELLED', label: 'キャンセル' },
];

/** 画面03：おつかい一覧（仕様書 6） */
export default function Errands() {
  const [tab, setTab] = useState<Tab>('OPEN');
  const today = todayString();
  const { list, counts } = useDb(
    (db) => {
      const all = values(db.errands);
      const tabOf = (s: (typeof all)[number]['status']): Tab => (isOpenErrand(s) ? 'OPEN' : s === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED');
      const filtered = all.filter((e) => tabOf(e.status) === tab);
      const sorted =
        tab === 'OPEN'
          ? filtered.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.createdAt - b.createdAt)
          : filtered.sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt));
      const counts: Record<Tab, number> = { OPEN: 0, COMPLETED: 0, CANCELLED: 0 };
      all.forEach((e) => counts[tabOf(e.status)]++);
      return { list: sorted.map((e) => errandView(db, e)), counts };
    },
    [tab],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="おつかい" />
      <View style={st.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} style={[st.tab, tab === t.key && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }}>
            <Text style={[st.tabText, tab === t.key && { color: colors.primary }]}>
              {t.label}({counts[t.key]})
            </Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={list}
        keyExtractor={(v) => String(v.errand.id)}
        renderItem={({ item }) => <ErrandRow view={item} today={today} onPress={() => router.push(`/errand/${item.errand.id}`)} />}
        ListEmptyComponent={
          <EmptyState message={tab === 'OPEN' ? '進行中のおつかいはありません。\n家族に買ってきてほしいものを依頼できます。' : 'おつかいはありません'} />
        }
        contentContainerStyle={{ paddingBottom: 96 }}
      />
      <Fab label="おつかいを依頼" onPress={() => router.push('/errand/edit')} />
    </View>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  tabText: { fontSize: font.small, fontWeight: '800', color: colors.sub },
});
