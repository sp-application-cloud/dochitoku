import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findCategory } from '../../categories';
import { titleOf } from '../../categories/types';
import { CategoryTabs, OtherComparisons } from '../../components/CategorySwitcher';
import { goHome } from '../../components/HeaderBack';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/icons';
import { Chips, ErrorBox, GhostButton, PrimaryButton } from '../../components/ui';
import { ResultView } from '../../components/ResultView';
import { ComparisonResult, HOURLY_VALUE_PRESETS, ValidationError, num } from '../../engine';
import { useSaved } from '../../state/SavedContext';
import { useSettings } from '../../state/SettingsContext';
import { MAX_PER_CATEGORY, SavedCategoryId, countByCategory, findDuplicate } from '../../state/savedLogic';
import { colors, radius } from '../../theme';

export default function CompareScreen() {
  const { category, from } = useLocalSearchParams<{ category: string; from?: string }>();
  // カテゴリ（または読み込む保存データ）が変わったら入力状態をリセットするため key で作り直す
  return <CompareBody key={`${category}:${from ?? ''}`} category={category} from={from} />;
}

type DialogKind = null | 'ask' | 'limit';

function CompareBody({ category, from }: { category: string; from?: string }) {
  const def = findCategory(category);
  const { settings, update } = useSettings();
  const saved = useSaved();
  const loadedFrom = from ? saved.get(from) : undefined;
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const resultY = useRef(0);

  const [state, setState] = useState<unknown>(() =>
    loadedFrom && loadedFrom.category === def?.id ? loadedFrom.input : def?.initial,
  );
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [justSaved, setJustSaved] = useState(false);

  const run = useCallback(
    (scroll: boolean): ComparisonResult | null => {
      if (!def) return null;
      try {
        const r = def.compute(state, settings);
        setResult(r);
        setError(null);
        if (scroll) setTimeout(() => scrollRef.current?.scrollTo({ y: resultY.current - 12, animated: true }), 60);
        return r;
      } catch (e) {
        setResult(null);
        setError(e instanceof ValidationError ? e.message : '計算できませんでした。入力を確認してください');
        return null;
      }
    },
    [def, state, settings],
  );

  const cat = def?.id as SavedCategoryId | undefined;
  const count = cat ? countByCategory(saved.list, cat) : 0;
  // 今表示している結果（入力＋設定）がすでに保存済みか
  const alreadySaved = !!(result && cat && findDuplicate(saved.list, cat, state, settings));

  /** 「比較する」：計算後に保存するか確認する */
  const compareAndAsk = () => {
    setJustSaved(false);
    const r = run(true);
    if (!r || !cat) return;
    if (findDuplicate(saved.list, cat, state, settings)) return; // 保存済みなら聞かない
    setDialog(countByCategory(saved.list, cat) >= MAX_PER_CATEGORY ? 'limit' : 'ask');
  };

  const saveNow = () => {
    if (!def || !cat || !result) return;
    const r = saved.add({
      category: cat,
      title: titleOf(def, state, result),
      headline: result.headline,
      winner: result.winner,
      input: state,
      settings,
    });
    if (r.ok) {
      setJustSaved(true);
      setDialog(null);
    } else if (r.reason === 'limit') {
      setDialog('limit');
    } else {
      setDialog(null);
    }
  };

  // 結果表示中に設定（時間価値など）を変えたら再計算する：時間価値で勝者が変わることを体感できるように
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);
  useEffect(() => {
    shown.current = result !== null;
  }, [result]);

  if (!def) {
    return (
      <View style={{ padding: 20 }}>
        <Text>カテゴリが見つかりません。</Text>
      </View>
    );
  }

  const Form = def.Form;
  // 別カテゴリへ：履歴を増やさずに同じ画面のまま切り替える
  const switchTo = (id: string) => router.setParams({ category: id });
  const presetOptions = HOURLY_VALUE_PRESETS.map((v) => ({ value: v as number, label: `${num(v)}円` }));
  const isCustom = !HOURLY_VALUE_PRESETS.includes(settings.hourlyValue as (typeof HOURLY_VALUE_PRESETS)[number]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: def.title }} />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={[s.container, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <CategoryTabs current={def.id} onSelect={switchTo} />
        <View style={s.topRow}>
          <Text style={s.desc}>{def.description}</Text>
        </View>
        <View style={s.actions}>
          <GhostButton label="例を入れる" onPress={() => { setState(def.sample); setResult(null); setError(null); }} />
          <GhostButton label="クリア" onPress={() => { setState(def.initial); setResult(null); setError(null); }} />
        </View>

        {loadedFrom && (
          <View style={s.loaded}>
            <Icon name="saved" size={16} color={colors.b} weight="fill" />
            <Text style={s.loadedText} numberOfLines={2}>
              保存した「{loadedFrom.title}」の条件を読み込みました。時間価値などは現在の設定で計算します。
            </Text>
          </View>
        )}

        {def.timeRelevant && (
          <View style={s.tvBox}>
            <View style={s.tvHead}>
              <Text style={s.tvTitle}>あなたの1時間の価値</Text>
              <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
                <Text style={s.tvLink}>設定を開く</Text>
              </Pressable>
            </View>
            {settings.convertTimeToMoney ? (
              <>
                <Chips small options={presetOptions} value={settings.hourlyValue} onChange={(v) => update({ hourlyValue: v })} />
                {isCustom && <Text style={s.tvCustom}>自由入力：{num(settings.hourlyValue)}円/h</Text>}
              </>
            ) : (
              <Text style={s.tvCustom}>「時間をお金に換算しない」設定です（タイパは別途評価）</Text>
            )}
          </View>
        )}

        <Form state={state} setState={setState as never} />

        {error && <ErrorBox message={error} />}
        <PrimaryButton label="比較する" onPress={compareAndAsk} />

        <View onLayout={(e) => (resultY.current = e.nativeEvent.layout.y)}>
          {result && (
            <SaveBar
              saved={alreadySaved}
              justSaved={justSaved}
              count={count}
              onSave={() => (count >= MAX_PER_CATEGORY ? setDialog('limit') : setDialog('ask'))}
            />
          )}
          {result && <ResultView result={result} settings={settings} timeRelevant={def.timeRelevant} />}
        </View>

        <OtherComparisons current={def.id} onSelect={switchTo} onHome={goHome} />
      </ScrollView>

      <ConfirmDialog
        visible={dialog === 'ask'}
        icon="saved"
        title="この比較を保存しますか？"
        message={`${def.title}の保存：${count} / ${MAX_PER_CATEGORY}件`}
        onRequestClose={() => setDialog(null)}
        buttons={[
          { label: 'いいえ', onPress: () => setDialog(null), kind: 'secondary' },
          { label: 'はい', onPress: saveNow, kind: 'primary' },
        ]}
      />
      <ConfirmDialog
        visible={dialog === 'limit'}
        icon="saved"
        iconColor={colors.error}
        title="これ以上保存できません"
        message={`${def.title}はすでに${MAX_PER_CATEGORY}件保存されています（各項目${MAX_PER_CATEGORY}件まで）。保存するには、保存一覧から不要なものを削除してください。`}
        onRequestClose={() => setDialog(null)}
        buttons={[
          { label: '閉じる', onPress: () => setDialog(null), kind: 'secondary' },
          {
            label: '保存一覧へ',
            onPress: () => {
              setDialog(null);
              router.push({ pathname: '/saved', params: { focus: def.id } });
            },
            kind: 'primary',
          },
        ]}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, maxWidth: 560, width: '100%', alignSelf: 'center' },
  topRow: { marginTop: 10, marginBottom: 2 },
  desc: { fontSize: 14, color: colors.sub, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  tvBox: { backgroundColor: colors.card, borderRadius: radius.l, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  tvHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  tvTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  tvLink: { fontSize: 13, color: colors.sub, fontWeight: '700' },
  tvCustom: { fontSize: 12, color: colors.sub, marginTop: 6 },
  loaded: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bSoft,
    borderRadius: radius.m,
    padding: 10,
    marginBottom: 12,
  },
  loadedText: { flex: 1, fontSize: 12, color: colors.ink, lineHeight: 17 },
});

/** 結果の上に出す保存状態のバー */
function SaveBar({ saved, justSaved, count, onSave }: { saved: boolean; justSaved: boolean; count: number; onSave: () => void }) {
  if (saved) {
    return (
      <View style={[sb.bar, { backgroundColor: colors.bSoft }]}>
        <Icon name="check" size={18} color={colors.b} weight="bold" />
        <Text style={[sb.text, { color: colors.b }]}>{justSaved ? '保存しました' : '保存済み'}（{count} / {MAX_PER_CATEGORY}件）</Text>
        <Pressable onPress={() => router.push('/saved')} hitSlop={8}>
          <Text style={sb.link}>保存一覧</Text>
        </Pressable>
      </View>
    );
  }
  const full = count >= MAX_PER_CATEGORY;
  return (
    <Pressable onPress={onSave} style={({ pressed }) => [sb.bar, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      <Icon name="saved" size={18} color={full ? colors.faint : colors.ink} />
      <Text style={[sb.text, full && { color: colors.faint }]}>
        {full ? `保存の上限です（${count} / ${MAX_PER_CATEGORY}件）` : `この比較を保存する（${count} / ${MAX_PER_CATEGORY}件）`}
      </Text>
    </Pressable>
  );
}

const sb = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    marginBottom: -12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radius.m,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  text: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink },
  link: { fontSize: 13, fontWeight: '800', color: colors.b, textDecorationLine: 'underline' },
});
