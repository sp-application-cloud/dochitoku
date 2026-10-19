import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { toast } from '../../components/toast';
import { Chip, Screen } from '../../components/ui';
import { NOTIFICATION_META, NOTIFICATION_TYPES, NotificationType } from '../../domain/types';
import { setNotification } from '../../domain/usecases/settings';
import { notificationsSupported, requestNotificationPermission } from '../../services/notifications';
import { commit, useDb } from '../../state/store';
import { colors, font } from '../../theme';

const TIMINGS = [24, 48, 72];

/** 画面11：通知設定（仕様書 14：オン・オフ、一括停止） */
export default function NotificationSettings() {
  const settings = useDb((db) => db.notificationSettings);
  const get = (t: NotificationType) => settings.find((s) => s.type === t);
  const masterOn = get('MASTER')?.enabled ?? true;

  const change = async (type: NotificationType, enabled: boolean, timing = get(type)?.timing ?? 24) => {
    commit((d) => setNotification(d, type, enabled, timing));
    if (enabled && notificationsSupported) {
      const ok = await requestNotificationPermission();
      if (!ok) toast('端末の設定で通知が許可されていません');
    }
  };

  return (
    <Screen title="通知設定" back>
      {!notificationsSupported ? (
        <View style={st.notice}>
          <Text style={st.noticeText}>ブラウザ版では通知は届きません。設定はスマホアプリ（iOS / Android）で使われます。</Text>
        </View>
      ) : null}
      {NOTIFICATION_TYPES.map((type) => {
        const s = get(type);
        const enabled = s?.enabled ?? true;
        const active = type === 'MASTER' || masterOn;
        return (
          <View key={type} style={st.item}>
            <View style={st.row}>
              <View style={{ flex: 1 }}>
                <Text style={[st.title, !active && { color: colors.faint }]}>{NOTIFICATION_META[type].label}</Text>
                {type === 'MASTER' ? <Text style={st.sub}>オフにすると、すべての通知を一括で停止します</Text> : null}
              </View>
              <Switch
                value={enabled}
                disabled={!active}
                onValueChange={(v) => change(type, v)}
                trackColor={{ true: colors.primary, false: colors.line }}
                accessibilityLabel={NOTIFICATION_META[type].label}
              />
            </View>
            {NOTIFICATION_META[type].hasTiming && enabled && active ? (
              <View style={[st.row, { gap: 8, marginTop: 8, flexWrap: 'wrap' }]}>
                <Text style={st.sub}>期限の</Text>
                {TIMINGS.map((h) => (
                  <Chip key={h} label={`${h / 24}日前`} selected={(s?.timing ?? 24) === h} onPress={() => change(type, true, h)} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
      <Text style={[st.sub, { padding: 16, lineHeight: 19 }]}>
        期限の通知は、その日の9時頃にまとめてお知らせします。おつかい依頼の通知は依頼を登録したときにこの端末に表示されます（家族の端末への通知は家族共有機能で対応予定）。
      </Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  notice: { backgroundColor: colors.soonSoft, padding: 12, margin: 16, borderRadius: 10 },
  noticeText: { color: colors.soon, fontSize: font.small, lineHeight: 19 },
  item: { backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: font.small, color: colors.sub },
});
