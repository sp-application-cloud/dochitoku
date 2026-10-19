import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Dialog } from '../components/dialogs';
import { Button, EmptyState, Header } from '../components/ui';
import { values } from '../data/db';
import { formatDate, formatDateTime, toDateString } from '../domain/logic/dates';
import { matchesQuery } from '../domain/logic/duplicate';
import { formatQuantity, formatYen } from '../domain/logic/format';
import { PurchaseHistory } from '../domain/types';
import { useDb } from '../state/store';
import { colors, font, radius } from '../theme';

/** 画面09：購入履歴（仕様書 13 / 詳細仕様書 14） */
export default function History() {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<PurchaseHistory | null>(null);
  const sections = useDb(
    (db) => {
      const list = values(db.history)
        .filter((h) => matchesQuery(q, h.productName, h.storeName, h.memo))
        .sort((a, b) => b.purchasedAt - a.purchasedAt);
      const groups = new Map<string, PurchaseHistory[]>();
      list.forEach((h) => {
        const day = toDateString(new Date(h.purchasedAt));
        groups.set(day, [...(groups.get(day) ?? []), h]);
      });
      return Array.from(groups.entries()).map(([day, data]) => ({ title: formatDate(day), data }));
    },
    [q],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="購入履歴" back />
      <View style={{ backgroundColor: colors.card, padding: 12 }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="商品名・店舗・メモで検索"
          placeholderTextColor={colors.faint}
          accessibilityLabel="購入履歴を検索"
          style={st.search}
        />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(h) => String(h.id)}
        renderSectionHeader={({ section }) => <Text style={st.day}>{section.title}</Text>}
        renderItem={({ item: h }) => (
          <Pressable onPress={() => setSelected(h)} style={({ pressed }) => [st.row, pressed && { opacity: 0.6 }]} accessibilityRole="button">
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={st.name}>{h.productName}</Text>
              <Text style={st.sub}>{[formatQuantity(h.quantity, h.unit), h.storeName].filter(Boolean).join(' ・ ')}</Text>
              {h.memo ? (
                <Text style={st.sub} numberOfLines={1}>
                  {h.memo}
                </Text>
              ) : null}
            </View>
            {h.price != null ? <Text style={st.price}>{formatYen(h.price)}</Text> : null}
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState message={q ? '条件に一致する履歴はありません' : '購入履歴はまだありません'} />}
        stickySectionHeadersEnabled={false}
      />
      <Dialog
        visible={!!selected}
        title={selected?.productName ?? ''}
        onRequestClose={() => setSelected(null)}
        actions={
          <>
            <Button label="閉じる" kind="ghost" onPress={() => setSelected(null)} />
            {/* 履歴からの再購入（詳細仕様書 14.2） */}
            <Button
              label="もう一度購入予定に追加"
              onPress={() => {
                const id = selected!.id;
                setSelected(null);
                router.push(`/product/new?historyId=${id}`);
              }}
            />
          </>
        }
      >
        {selected ? (
          <View style={{ gap: 4 }}>
            <Text style={st.detail}>購入日時：{formatDateTime(selected.purchasedAt)}</Text>
            <Text style={st.detail}>数量：{formatQuantity(selected.quantity, selected.unit)}</Text>
            <Text style={st.detail}>店舗：{selected.storeName ?? '未設定'}</Text>
            <Text style={st.detail}>金額：{selected.price != null ? formatYen(selected.price) : '未入力'}</Text>
            {selected.memo ? <Text style={st.detail}>メモ：{selected.memo}</Text> : null}
          </View>
        ) : null}
      </Dialog>
    </View>
  );
}

const st = StyleSheet.create({
  search: { backgroundColor: colors.bg, borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink },
  day: { backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, fontSize: font.small, fontWeight: '800', color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: font.small, color: colors.sub },
  price: { fontSize: 16, fontWeight: '700', color: colors.ink },
  detail: { fontSize: font.body, color: colors.ink },
});
