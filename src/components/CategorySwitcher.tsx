import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../categories';
import { colors, radius } from '../theme';
import { Icon } from './icons';

/** 比較画面の上部：カテゴリを横スクロールのタブで切り替える */
export function CategoryTabs({ current, onSelect }: { current: string; onSelect: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs} style={s.tabsWrap}>
      {CATEGORIES.map((c) => {
        const active = c.id === current;
        return (
          <Pressable
            key={c.id}
            onPress={() => !active && onSelect(c.id)}
            style={[s.tab, active && s.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Icon name={c.icon} size={16} color={active ? '#fff' : colors.ink} weight={active ? 'fill' : 'regular'} />
            <Text style={[s.tabText, active && { color: '#fff' }]}>{c.title}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** 比較画面の下部：ほかの比較へ移動する */
export function OtherComparisons({ current, onSelect, onHome }: { current: string; onSelect: (id: string) => void; onHome: () => void }) {
  return (
    <View style={s.other}>
      <Text style={s.otherTitle}>ほかの比較をする</Text>
      <View style={s.grid}>
        {CATEGORIES.filter((c) => c.id !== current).map((c) => (
          <Pressable
            key={c.id}
            onPress={() => onSelect(c.id)}
            style={({ pressed }) => [s.cell, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <Icon name={c.icon} size={22} color={colors.ink} weight="duotone" />
            <Text style={s.cellText} numberOfLines={1}>
              {c.title}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onHome} style={({ pressed }) => [s.home, pressed && { opacity: 0.7 }]} accessibilityRole="button">
        <Icon name="back" size={16} color={colors.ink} weight="bold" />
        <Text style={s.homeText}>ホームに戻る</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  tabsWrap: { marginHorizontal: -16, flexGrow: 0 },
  tabs: { paddingHorizontal: 16, gap: 6, paddingVertical: 4 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  tabActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  other: { marginTop: 32, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.line },
  otherTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  cellText: { fontSize: 14, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  home: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: radius.l,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  homeText: { fontSize: 15, fontWeight: '800', color: colors.ink },
});
