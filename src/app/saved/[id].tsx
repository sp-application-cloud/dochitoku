import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findCategory } from '../../categories';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { goBackOrHome } from '../../components/HeaderBack';
import { Icon } from '../../components/icons';
import { ResultView } from '../../components/ResultView';
import { PrimaryButton } from '../../components/ui';
import { ComparisonResult } from '../../engine';
import { useSaved } from '../../state/SavedContext';
import { formatSavedAt } from '../../state/savedLogic';
import { colors, radius } from '../../theme';

export default function SavedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, remove, loaded } = useSaved();
  const insets = useSafeAreaInsets();
  const [confirm, setConfirm] = useState(false);
  const item = get(id);
  const def = item ? findCategory(item.category) : undefined;

  // 保存時の入力・設定で結果を再計算して表示する
  const result = useMemo<ComparisonResult | null>(() => {
    if (!item || !def) return null;
    try {
      return def.compute(item.input, item.settings);
    } catch {
      return null;
    }
  }, [item, def]);

  if (!item || !def) {
    return (
      <View style={[s.container, { paddingTop: 24 }]}>
        <Text style={s.missing}>{loaded ? 'この比較は見つかりません（削除された可能性があります）。' : '読み込み中…'}</Text>
        <PrimaryButton label="保存一覧へ" onPress={() => router.replace('/saved')} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: def.title }} />
      <ScrollView contentContainerStyle={[s.container, { paddingBottom: insets.bottom + 40 }]}>
        <View style={s.head}>
          <Icon name={def.icon} size={22} color={colors.ink} weight="duotone" />
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{item.title}</Text>
            <Text style={s.date}>保存日時：{formatSavedAt(item.createdAt)}</Text>
          </View>
        </View>
        <Text style={s.hint}>保存したときの入力内容と設定（時間価値・価値観）で表示しています。</Text>

        {result ? (
          <ResultView result={result} settings={item.settings} timeRelevant={def.timeRelevant} />
        ) : (
          <Text style={s.missing}>結果を表示できませんでした。</Text>
        )}

        <PrimaryButton
          label="この条件で比較し直す"
          onPress={() => router.push({ pathname: '/compare/[category]', params: { category: def.id, from: item.id } })}
        />
        <Pressable onPress={() => setConfirm(true)} style={({ pressed }) => [s.delete, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <Icon name="trash" size={18} color={colors.error} />
          <Text style={s.deleteText}>この比較を削除する</Text>
        </Pressable>
      </ScrollView>

      <ConfirmDialog
        visible={confirm}
        icon="trash"
        iconColor={colors.error}
        title="削除しますか？"
        message={`「${item.title}」を削除します。元に戻せません。`}
        onRequestClose={() => setConfirm(false)}
        buttons={[
          { label: 'いいえ', onPress: () => setConfirm(false), kind: 'secondary' },
          {
            label: 'はい',
            onPress: () => {
              setConfirm(false);
              remove(item.id);
              goBackOrHome();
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
  head: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  title: { fontSize: 20, fontWeight: '900', color: colors.ink },
  date: { fontSize: 12, color: colors.faint, marginTop: 3 },
  hint: { fontSize: 12, color: colors.sub, marginTop: 10, lineHeight: 17 },
  missing: { fontSize: 14, color: colors.sub, marginTop: 16 },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: radius.l,
    borderWidth: 1.5,
    borderColor: colors.error,
  },
  deleteText: { fontSize: 15, fontWeight: '800', color: colors.error },
});
