import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORIES } from '../../categories';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/icons';
import { useSaved } from '../../state/SavedContext';
import { MAX_PER_CATEGORY, MAX_TOTAL, SavedComparison, formatSavedAt } from '../../state/savedLogic';
import { colors, radius, sideColor } from '../../theme';

export default function SavedListScreen() {
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { list, remove } = useSaved();
  const insets = useSafeAreaInsets();
  const [target, setTarget] = useState<SavedComparison | null>(null);

  // 上限に達して来た場合などは、そのカテゴリを先頭に表示
  const ordered = useMemo(() => {
    const cats = [...CATEGORIES];
    const i = cats.findIndex((c) => c.id === focus);
    if (i > 0) cats.unshift(...cats.splice(i, 1));
    return cats;
  }, [focus]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[s.container, { paddingBottom: insets.bottom + 40 }]}>
        <View style={s.summary}>
          <Text style={s.summaryText}>保存数</Text>
          <Text style={s.summaryNum}>
            {list.length}
            <Text style={s.summaryMax}> / {MAX_TOTAL}件</Text>
          </Text>
          <Text style={s.summaryHint}>各項目{MAX_PER_CATEGORY}件まで保存できます。いっぱいになったら不要なものを削除してください。</Text>
        </View>

        {ordered.map((c) => {
          const items = list.filter((x) => x.category === c.id);
          const full = items.length >= MAX_PER_CATEGORY;
          return (
            <View key={c.id} style={s.section}>
              <View style={s.sectionHead}>
                <Icon name={c.icon} size={20} color={colors.ink} weight="duotone" />
                <Text style={s.sectionTitle}>{c.title}</Text>
                <View style={[s.countPill, full && { backgroundColor: colors.errorSoft }]}>
                  <Text style={[s.countText, full && { color: colors.error }]}>
                    {items.length} / {MAX_PER_CATEGORY}
                    {full ? '　上限' : ''}
                  </Text>
                </View>
              </View>
              <View style={s.meter}>
                <View style={[s.meterFill, { width: `${(items.length / MAX_PER_CATEGORY) * 100}%` }, full && { backgroundColor: colors.error }]} />
              </View>

              {items.length === 0 ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/compare/[category]', params: { category: c.id } })}
                  style={({ pressed }) => [s.empty, pressed && { opacity: 0.7 }]}
                >
                  <Text style={s.emptyText}>まだ保存はありません</Text>
                  <Text style={s.emptyLink}>比較する ›</Text>
                </Pressable>
              ) : (
                items.map((x) => (
                  <View key={x.id} style={s.item}>
                    <Pressable
                      style={({ pressed }) => [s.itemMain, pressed && { opacity: 0.6 }]}
                      onPress={() => router.push({ pathname: '/saved/[id]', params: { id: x.id } })}
                      accessibilityRole="button"
                    >
                      <Text style={s.itemTitle} numberOfLines={1}>
                        {x.title}
                      </Text>
                      <Text style={[s.itemHeadline, { color: sideColor(x.winner) }]} numberOfLines={1}>
                        {x.headline}
                      </Text>
                      <Text style={s.itemDate}>{formatSavedAt(x.createdAt)}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setTarget(x)}
                      hitSlop={6}
                      style={({ pressed }) => [s.trash, pressed && { backgroundColor: colors.errorSoft }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${x.title}を削除`}
                    >
                      <Icon name="trash" size={20} color={colors.error} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </ScrollView>

      <ConfirmDialog
        visible={!!target}
        icon="trash"
        iconColor={colors.error}
        title="削除しますか？"
        message={target ? `「${target.title}」を削除します。元に戻せません。` : ''}
        onRequestClose={() => setTarget(null)}
        buttons={[
          { label: 'いいえ', onPress: () => setTarget(null), kind: 'secondary' },
          {
            label: 'はい',
            onPress: () => {
              if (target) remove(target.id);
              setTarget(null);
            },
            kind: 'danger',
          },
        ]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, maxWidth: 560, width: '100%', alignSelf: 'center' },
  summary: { backgroundColor: colors.ink, borderRadius: radius.l, padding: 16 },
  summaryText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '700' },
  summaryNum: { color: '#fff', fontSize: 30, fontWeight: '900', marginTop: 2 },
  summaryMax: { fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
  summaryHint: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 6, lineHeight: 17 },
  section: { marginTop: 22 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  countPill: { backgroundColor: colors.field, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  countText: { fontSize: 12, fontWeight: '800', color: colors.sub, fontVariant: ['tabular-nums'] },
  meter: { height: 4, backgroundColor: colors.field, borderRadius: 2, marginTop: 8, marginBottom: 8, overflow: 'hidden' },
  meterFill: { height: 4, backgroundColor: colors.b, borderRadius: 2 },
  empty: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: radius.m,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    padding: 14,
  },
  emptyText: { fontSize: 13, color: colors.faint },
  emptyLink: { fontSize: 13, color: colors.sub, fontWeight: '700' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 8,
  },
  itemMain: { flex: 1, paddingVertical: 12, paddingLeft: 14, paddingRight: 6 },
  itemTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  itemHeadline: { fontSize: 13, fontWeight: '700', marginTop: 3 },
  itemDate: { fontSize: 11, color: colors.faint, marginTop: 4, fontVariant: ['tabular-nums'] },
  trash: { padding: 14, borderRadius: radius.m, marginRight: 2 },
});
