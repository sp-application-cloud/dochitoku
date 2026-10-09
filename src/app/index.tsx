import { router } from 'expo-router';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORIES } from '../categories';
import { PROFILE_LABELS, num } from '../engine';
import { useSaved } from '../state/SavedContext';
import { useSettings } from '../state/SettingsContext';
import { MAX_TOTAL } from '../state/savedLogic';
import { Icon } from '../components/icons';
import { colors, radius } from '../theme';

/** カテゴリごとのアイコンの差し色 */
const TILE_ACCENT: Record<string, string> = {
  product: '#F4B9A6',
  meal: '#F2CF8D',
  subscription: '#C9C3EA',
  transport: '#9FD3CF',
  purchase: '#B9CBE0',
};

export default function Home() {
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const saved = useSaved();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={[s.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}>
      <Image source={require('../../assets/splash-icon.png')} style={s.logo} accessibilityIgnoresInvertColors />
      <Text style={s.title}>どっち得？</Text>
      <Text style={s.lead}>お金・時間・手間をぜんぶ考えたら、結局どっちが得なのか。迷っている選択肢を数字で比べます。</Text>

      <Pressable onPress={() => router.push('/settings')} style={({ pressed }) => [s.settingsChip, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <Text style={s.settingsLabel}>あなたの設定</Text>
          <Text style={s.settingsValue}>
            {settings.convertTimeToMoney ? `${num(settings.hourlyValue)}円/h` : '時間を換算しない'}　·　{PROFILE_LABELS[settings.profile]}
          </Text>
          <Icon name="settings" size={22} color="#fff" />
      </Pressable>

      <Pressable
        onPress={() => router.push('/saved')}
        style={({ pressed }) => [s.savedCard, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
      >
        <Icon name="saved" size={22} color={colors.b} weight="fill" />
        <Text style={s.savedTitle}>保存した比較</Text>
        <Text style={s.savedCount}>
          {saved.list.length} / {MAX_TOTAL}件
        </Text>
        <Icon name="chevron" size={18} color={colors.faint} weight="bold" />
      </Pressable>

      <Text style={s.section}>何を比べますか？</Text>
      {CATEGORIES.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: '/compare/[category]', params: { category: c.id } })}
            style={({ pressed }) => [s.cat, pressed && { transform: [{ scale: 0.98 }] }]}
            accessibilityRole="button"
          >
            <View style={s.iconTile}>
              <Icon name={c.icon} size={26} color={colors.ink} weight="duotone" duotoneColor={TILE_ACCENT[c.id]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.catTitle}>{c.title}</Text>
              <Text style={s.catDesc}>{c.description}</Text>
            </View>
            <Icon name="chevron" size={18} color={colors.faint} weight="bold" />
          </Pressable>
      ))}

      <Text style={s.foot}>結果は入力した条件と、あなたの時間価値・価値観にもとづく参考値です。</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { paddingHorizontal: 20, maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { width: 76, height: 76, marginLeft: -10, marginBottom: -8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  vs: { color: colors.faint, fontWeight: '700', fontStyle: 'italic' },
  title: { fontSize: 40, fontWeight: '900', color: colors.ink, marginTop: 4, letterSpacing: -1 },
  lead: { fontSize: 15, color: colors.sub, lineHeight: 23, marginTop: 6 },
  settingsChip: {
    marginTop: 20,
    backgroundColor: colors.ink,
    borderRadius: radius.l,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  settingsLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '700', width: '100%' },
  settingsValue: { color: '#fff', fontSize: 15, fontWeight: '700', flex: 1, marginTop: 2 },
  savedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    backgroundColor: colors.card,
    borderRadius: radius.l,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  savedTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.ink },
  savedCount: { fontSize: 13, fontWeight: '700', color: colors.sub, fontVariant: ['tabular-nums'] },
  section: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 28, marginBottom: 10 },
  cat: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.l,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  catTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  catDesc: { fontSize: 13, color: colors.sub, marginTop: 3, lineHeight: 18 },
  chev: { fontSize: 24, color: colors.faint, marginLeft: 8 },
  foot: { fontSize: 12, color: colors.faint, marginTop: 16, lineHeight: 18 },
});
