import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goBackOrHome } from '../components/HeaderBack';
import { Card, Chips, ErrorBox, GhostButton, NumberField, PrimaryButton, SectionTitle, ToggleRow } from '../components/ui';
import { HOURLY_VALUE_PRESETS, PROFILES, PROFILE_LABELS, ProfileId, ScoreCalculator, ValidationError, num } from '../engine';
import { useSettings } from '../state/SettingsContext';
import { colors } from '../theme';

export default function SettingsScreen() {
  const { settings, update, reset } = useSettings();
  const insets = useSafeAreaInsets();
  const isPreset = (HOURLY_VALUE_PRESETS as readonly number[]).includes(settings.hourlyValue);
  const [custom, setCustom] = useState(isPreset ? '' : String(settings.hourlyValue));
  const [w, setW] = useState({
    cost: String(settings.customWeights.cost),
    time: String(settings.customWeights.time),
    satisfaction: String(settings.customWeights.satisfaction),
  });
  const [weightError, setWeightError] = useState<string | null>(null);

  // カスタム比率：合計100%のときだけ保存し、そうでなければエラー表示（仕様書 28章）
  useEffect(() => {
    if (settings.profile !== 'custom') return;
    const next = { cost: Number(w.cost || 0), time: Number(w.time || 0), satisfaction: Number(w.satisfaction || 0) };
    try {
      ScoreCalculator.validateWeights(next);
      setWeightError(null);
      if (
        next.cost !== settings.customWeights.cost ||
        next.time !== settings.customWeights.time ||
        next.satisfaction !== settings.customWeights.satisfaction
      ) {
        update({ customWeights: next });
      }
    } catch (e) {
      setWeightError(e instanceof ValidationError ? e.message : '比率を確認してください');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, settings.profile]);

  const profiles: ProfileId[] = ['balance', 'saving', 'time', 'custom'];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={[s.container, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
      <SectionTitle hint="外食vs自炊や移動手段で、かかった時間を金額に換算するときに使います。">あなたの1時間の価値</SectionTitle>
      <Card>
        <ToggleRow
          label="時間をお金に換算する"
          description="オフにすると時間コストは0円で計算します。タイパ（時間の短さ）は別に評価します。"
          value={settings.convertTimeToMoney}
          onChange={(v) => update({ convertTimeToMoney: v })}
        />
        {settings.convertTimeToMoney && (
          <>
            <View style={{ marginTop: 6 }}>
              <Chips
                options={HOURLY_VALUE_PRESETS.map((v) => ({ value: v as number, label: `${num(v)}円` }))}
                value={isPreset ? settings.hourlyValue : undefined}
                onChange={(v) => {
                  setCustom('');
                  update({ hourlyValue: v });
                }}
              />
            </View>
            <NumberField
              label="自由入力"
              value={custom}
              onChange={(t) => {
                setCustom(t);
                const n = Number(t);
                if (t !== '' && Number.isFinite(n) && n > 0) update({ hourlyValue: n });
              }}
              suffix="円/時間"
              placeholder={String(settings.hourlyValue)}
              optional
            />
            <Text style={s.current}>現在：{num(settings.hourlyValue)}円/時間（30分 ＝ {num(settings.hourlyValue / 2)}円）</Text>
          </>
        )}
      </Card>

      <SectionTitle hint="総合スコアをどの比率で合成するかを決めます。満足度を入力しない比較では、満足度を除いて按分し直します。">価値観</SectionTitle>
      <Card>
        <Chips options={profiles.map((p) => ({ value: p, label: PROFILE_LABELS[p] }))} value={settings.profile} onChange={(p) => update({ profile: p })} />
        {settings.profile !== 'custom' ? (
          <Text style={s.current}>
            コスパ {PROFILES[settings.profile].cost}%　タイパ {PROFILES[settings.profile].time}%　満足度 {PROFILES[settings.profile].satisfaction}%
          </Text>
        ) : (
          <>
            <View style={s.weightRow}>
              <View style={s.weightCol}>
                <NumberField label="コスパ" value={w.cost} onChange={(t) => setW({ ...w, cost: t })} suffix="%" />
              </View>
              <View style={s.weightCol}>
                <NumberField label="タイパ" value={w.time} onChange={(t) => setW({ ...w, time: t })} suffix="%" />
              </View>
              <View style={s.weightCol}>
                <NumberField label="満足度" value={w.satisfaction} onChange={(t) => setW({ ...w, satisfaction: t })} suffix="%" />
              </View>
            </View>
            {weightError ? <ErrorBox message={weightError} /> : <Text style={[s.current, { color: colors.good }]}>合計100% ✓</Text>}
          </>
        )}
      </Card>

      <SectionTitle>ポイント</SectionTitle>
      <Card>
        <ToggleRow
          label="ポイントを現金と同じに扱う"
          description="オンのとき、商品比較でポイント還元分を実質価格から差し引きます。"
          value={settings.pointsAsCash}
          onChange={(v) => update({ pointsAsCash: v })}
        />
      </Card>

      <PrimaryButton label="設定を保存して戻る" onPress={goBackOrHome} />
      <Text style={s.saved}>設定は変更した時点で自動的に保存されています。</Text>

      <View style={{ marginTop: 20, alignItems: 'flex-start' }}>
        <GhostButton
          label="初期設定に戻す"
          onPress={() => {
            reset();
            setCustom('');
            setW({ cost: '40', time: '40', satisfaction: '20' });
          }}
        />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { paddingHorizontal: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  current: { fontSize: 13, color: colors.sub, marginTop: 10 },
  saved: { fontSize: 12, color: colors.faint, marginTop: 8, textAlign: 'center' },
  weightRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  weightCol: { flex: 1 },
});
