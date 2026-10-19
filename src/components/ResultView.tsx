import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  ComparisonResult,
  PROFILE_LABELS,
  ScorePair,
  UserSettings,
  minutes,
  num,
  diffPercent,
  score,
  weightsOf,
  yen,
} from '../engine';
import { colors, radius, sideColor, sideSoft } from '../theme';
import { Icon, IconName } from './icons';

function ScoreBars({ title, pair, labels, emphasize }: { title: string; pair: ScorePair; labels: { a: string; b: string }; emphasize?: boolean }) {
  return (
    <View style={s.scoreBlock}>
      <Text style={[s.scoreTitle, emphasize && { color: colors.ink, fontWeight: '800' }]}>{title}</Text>
      {(['A', 'B'] as const).map((side) => {
        const v = side === 'A' ? pair.a : pair.b;
        const other = side === 'A' ? pair.b : pair.a;
        const win = v > other;
        return (
          <View key={side} style={s.barRow}>
            <Text style={[s.barLabel, { color: sideColor(side) }]} numberOfLines={1}>
              {side === 'A' ? labels.a : labels.b}
            </Text>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${Math.max(2, Math.min(100, v))}%`, backgroundColor: sideColor(side), opacity: win ? 1 : 0.45 }]} />
            </View>
            <Text style={[s.barValue, win && { color: colors.ink, fontWeight: '800' }]}>{score(v)}点</Text>
          </View>
        );
      })}
    </View>
  );
}

export function ResultView({ result, settings, timeRelevant = true }: { result: ComparisonResult; settings: UserSettings; timeRelevant?: boolean }) {
  const { winner, labels } = result;
  const W = winner === 'A' ? labels.a : winner === 'B' ? labels.b : '';
  // 「ほぼ同等」でも差がある場合は安い側を示す（SPEC_NOTES 2.：金額差と判定基準を分離）
  const cheaper =
    result.scores.cost.a > result.scores.cost.b ? labels.a : result.scores.cost.b > result.scores.cost.a ? labels.b : '';
  const fast = result.fasterSide === 'A' ? labels.a : result.fasterSide === 'B' ? labels.b : '';

  let weightText = '';
  try {
    const w = weightsOf(settings);
    weightText = `コスパ${w.cost}%・タイパ${w.time}%・満足度${w.satisfaction}%`;
  } catch {
    weightText = '比率エラー';
  }

  return (
    <View style={s.wrap}>
      <View style={[s.banner, { backgroundColor: sideColor(winner) }]}>
        <Text style={s.bannerKicker}>判定</Text>
        <Text style={s.bannerText}>{result.headline}</Text>
      </View>

      <View style={s.summary}>
        {result.moneyDiff !== undefined && (
          <SummaryItem
            icon="money"
            side={winner}
            text={
              winner === 'tie'
                ? result.moneyDiff > 0 && cheaper
                  ? `${cheaper}の方が${yen(result.moneyDiff)}安い${result.moneyDiffUnit ?? ''}（ほぼ同等）`
                  : `差は${yen(result.moneyDiff)}${result.moneyDiffUnit ?? ''}`
                : `${W}の方が${yen(result.moneyDiff)}お得${result.moneyDiffUnit ?? ''}`
            }
          />
        )}
        {result.timeDiffMinutes !== undefined && result.fasterSide && result.fasterSide !== 'tie' && (
          <SummaryItem icon="time" side={result.fasterSide} text={`${fast}の方が${minutes(result.timeDiffMinutes)}短縮`} />
        )}
        {result.savingRate !== undefined && <SummaryItem icon="rate" side={winner} text={`お得率 ${diffPercent(result.savingRate)}`} />}
      </View>

      <View style={s.card}>
        <ScoreBars title="コスパ" pair={result.scores.cost} labels={labels} />
        {result.scores.time && <ScoreBars title="タイパ" pair={result.scores.time} labels={labels} />}
        {result.scores.satisfaction && <ScoreBars title="満足度" pair={result.scores.satisfaction} labels={labels} />}
        <View style={s.divider} />
        <ScoreBars title="総合スコア（参考指標）" pair={result.scores.total} labels={labels} emphasize />
        <Text style={s.scoreCaption}>おすすめは実質コストをもとに判定しています。総合スコアはコスパ・タイパ・満足度を価値観の比率で合成した参考値です。</Text>
      </View>

      <Text style={s.h}>実際の数字</Text>
      <View style={[s.card, { paddingVertical: 4 }]}>
        <View style={[s.tr, { borderTopWidth: 0 }]}>
          <Text style={[s.td, s.th, { flex: 1.1 }]} />
          <Text style={[s.td, s.th, { color: colors.a }]} numberOfLines={1}>{labels.a}</Text>
          <Text style={[s.td, s.th, { color: colors.b }]} numberOfLines={1}>{labels.b}</Text>
        </View>
        {result.metrics.map((m, i) => (
          <View key={i} style={s.tr}>
            <Text style={[s.td, s.tdLabel, { flex: 1.1 }]}>{m.label}</Text>
            {(['A', 'B'] as const).map((side) => {
              const good = m.better === side;
              return (
                <Text
                  key={side}
                  style={[s.td, s.tdVal, good && { color: sideColor(side), fontWeight: '800', backgroundColor: sideSoft(side) }]}
                >
                  {side === 'A' ? m.a : m.b}
                </Text>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={s.h}>判定理由</Text>
      <View style={s.card}>
        {result.reasons.map((r, i) => (
          <Text key={i} style={s.reason}>
            {r}
          </Text>
        ))}
        {result.notes.map((n, i) => (
          <View key={`n${i}`} style={s.note}>
            <Text style={s.noteText}>{n}</Text>
          </View>
        ))}
      </View>

      <Text style={s.h}>あなたの設定</Text>
      <View style={[s.card, s.settingsCard]}>
        {timeRelevant && (
          <Text style={s.setting}>
            時間価値：{settings.convertTimeToMoney ? `${num(settings.hourlyValue)}円/h` : 'お金に換算しない'}
          </Text>
        )}
        <Text style={s.setting}>
          価値観：{PROFILE_LABELS[settings.profile]}（{weightText}）
        </Text>
        {!result.scores.satisfaction && <Text style={s.settingSub}>満足度が未入力のため、総合スコアから除外して按分しています。</Text>}
      </View>

      <Text style={s.disclaimer}>※この結果は入力された条件にもとづく参考値です。正解を断定するものではありません。</Text>
    </View>
  );
}

function SummaryItem({ icon, text, side }: { icon: IconName; text: string; side: 'A' | 'B' | 'tie' }) {
  return (
    <View style={[s.sumItem, { backgroundColor: sideSoft(side) }]}>
      <View style={s.sumIcon}>
        <Icon name={icon} size={20} color={sideColor(side)} weight="bold" />
      </View>
      <Text style={[s.sumText, { color: sideColor(side) }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginTop: 24 },
  banner: { borderRadius: radius.l, paddingVertical: 18, paddingHorizontal: 18 },
  bannerKicker: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  bannerText: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 2 },
  summary: { marginTop: 10, gap: 6 },
  sumItem: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.m, paddingVertical: 10, paddingHorizontal: 12 },
  sumIcon: { marginRight: 10 },
  sumText: { fontSize: 15, fontWeight: '800', flex: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.l, padding: 16, borderWidth: 1, borderColor: colors.line, marginTop: 10 },
  scoreBlock: { marginBottom: 10 },
  scoreTitle: { fontSize: 13, color: colors.sub, fontWeight: '700', marginBottom: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  barLabel: { width: 54, fontSize: 12, fontWeight: '700' },
  barTrack: { flex: 1, height: 10, backgroundColor: colors.field, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  barValue: { width: 56, textAlign: 'right', fontSize: 13, color: colors.sub, fontVariant: ['tabular-nums'] },
  scoreCaption: { fontSize: 11, color: colors.faint, lineHeight: 16, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 6 },
  h: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 20 },
  tr: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, alignItems: 'center' },
  td: { flex: 1, paddingVertical: 9, paddingHorizontal: 4, fontSize: 13 },
  th: { fontWeight: '800', textAlign: 'right', fontSize: 13 },
  tdLabel: { color: colors.sub, fontWeight: '600', fontSize: 12 },
  tdVal: { textAlign: 'right', color: colors.ink, fontVariant: ['tabular-nums'], borderRadius: 6 },
  reason: { fontSize: 14, color: colors.ink, lineHeight: 22, marginBottom: 6 },
  note: { backgroundColor: colors.field, borderRadius: radius.m, padding: 10, marginTop: 6 },
  noteText: { fontSize: 13, color: colors.sub, lineHeight: 19 },
  settingsCard: { gap: 4 },
  setting: { fontSize: 14, color: colors.ink },
  settingSub: { fontSize: 12, color: colors.faint, marginTop: 2 },
  disclaimer: { fontSize: 12, color: colors.faint, marginTop: 14, lineHeight: 18 },
});
