import Constants from 'expo-constants';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, IconName } from '../../components/icons';
import { Screen, SectionTitle } from '../../components/ui';
import { colors, font } from '../../theme';

/** 画面14：設定（メニュー） */
export default function Menu() {
  return (
    <Screen title="メニュー">
      <Item icon="history" title="購入履歴" sub="過去に購入した商品・再購入" onPress={() => router.push('/history')} />
      <Item icon="search" title="検索" sub="商品・店舗・おつかいを検索" onPress={() => router.push('/search')} />
      <Item icon="store" title="店舗管理" sub="登録店舗・お気に入り・手動登録" onPress={() => router.push('/stores')} />
      <Item icon="tag" title="カテゴリ管理" sub="カテゴリの追加・編集" onPress={() => router.push('/settings/categories')} />
      <Item icon="users" title="メンバー（依頼者・担当者）" sub="おつかいの依頼者・担当者の名前" onPress={() => router.push('/settings/members')} />
      <Item icon="bell" title="通知設定" sub="通知のオン・オフ" onPress={() => router.push('/settings/notifications')} />
      <SectionTitle title="このアプリについて" />
      <View style={{ paddingHorizontal: 16, gap: 6 }}>
        <Text style={st.text}>おつかいリスト　バージョン {Constants.expoConfig?.version ?? '1.0.0'}</Text>
        <Text style={st.small}>
          地図データ・店舗情報 © OpenStreetMap contributors（ODbL）{'\n'}地図表示：Leaflet／店舗検索：Overpass API／住所検索：Nominatim{'\n'}アイコン：Phosphor Icons（MIT）
        </Text>
        <Text style={st.small}>データはこの端末（ブラウザ）内に保存されます。位置情報は店舗検索のときだけ利用します。</Text>
      </View>
    </Screen>
  );
}

function Item({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.item, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <Icon name={icon} size={24} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={st.title}>{title}</Text>
        <Text style={st.small}>{sub}</Text>
      </View>
      <Icon name="chevron" size={18} color={colors.faint} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  text: { fontSize: font.body, color: colors.ink },
  small: { fontSize: font.small, color: colors.sub, lineHeight: 19 },
});
