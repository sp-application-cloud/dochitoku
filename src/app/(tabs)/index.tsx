import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/icons';
import { ProductRow } from '../../components/rows';
import { Card, Fab, HeaderButton, Screen, SectionTitle, Tag } from '../../components/ui';
import { values } from '../../data/db';
import { errandCountByStore, openCountByStore, productView } from '../../data/selectors';
import { classifyDue, todayString } from '../../domain/logic/dates';
import { ERRAND_STATUS_LABEL, isOpenProduct, OPEN_ERRAND_STATUSES } from '../../domain/types';
import { getActiveSession } from '../../domain/usecases/shopping';
import { startShoppingAt } from '../../state/actions';
import { useDb } from '../../state/store';
import { colors, font } from '../../theme';

/** 画面01：ホーム（詳細仕様書 4） */
export default function Home() {
  const today = todayString();
  const data = useDb((db) => {
    const open = values(db.products).filter((p) => isOpenProduct(p.status));
    const cls = open.map((p) => ({ p, c: classifyDue(p.dueDate, today) }));
    const due = cls
      .filter((x) => x.c === 'OVERDUE' || x.c === 'TODAY' || x.c === 'SOON')
      .sort((a, b) => (a.p.dueDate ?? '').localeCompare(b.p.dueDate ?? ''))
      .slice(0, 5)
      .map((x) => productView(db, x.p));
    const errandCounts = OPEN_ERRAND_STATUSES.map((s) => ({ s, n: values(db.errands).filter((e) => e.status === s).length }));
    const counts = openCountByStore(db);
    const ec = errandCountByStore(db);
    const favorites = values(db.stores)
      .filter((s) => s.isFavorite)
      .map((s) => ({ store: s, open: counts[s.id] ?? 0, errands: ec[s.id] ?? 0 }));
    const active = getActiveSession(db);
    return {
      todayCount: cls.filter((x) => x.c === 'TODAY').length,
      overdue: cls.filter((x) => x.c === 'OVERDUE').length,
      soon: cls.filter((x) => x.c === 'SOON').length,
      openCount: open.length,
      due,
      errandCounts,
      errandTotal: errandCounts.reduce((a, b) => a + b.n, 0),
      favorites,
      active,
      activeStoreName: active?.storeId != null ? db.stores[active.storeId]?.name ?? null : null,
    };
  });

  return (
    <View style={{ flex: 1 }}>
      <Screen title="おつかいリスト" right={<HeaderButton icon="search" label="検索" onPress={() => router.push('/search')} />} contentStyle={{ paddingBottom: 96 }}>
        {data.active ? (
          <Card onPress={() => router.push(`/shopping/${data.active!.id}`)} style={[st.active]}>
            <View style={st.rowCenter}>
              <Icon name="cart" color={colors.shopping} weight="fill" />
              <Text style={st.activeText} numberOfLines={1}>
                買い物中：{data.activeStoreName ?? '店舗'}
              </Text>
              <Text style={{ color: colors.shopping, fontWeight: '800' }}>再開 ›</Text>
            </View>
          </Card>
        ) : null}

        <View style={st.counts}>
          <CountCard label="今日買うもの" n={data.todayCount} color={colors.primary} />
          <CountCard label="期限切れ" n={data.overdue} color={colors.warn} />
          <CountCard label="期限間近" n={data.soon} color={colors.soon} />
        </View>
        <Pressable onPress={() => router.navigate('/products')} style={st.link} accessibilityRole="button">
          <Text style={st.linkText}>未購入の商品 {data.openCount}件をすべて見る ›</Text>
        </Pressable>

        <Card onPress={() => router.navigate('/errands')} style={st.card}>
          <Text style={st.cardTitle}>おつかい {data.errandTotal}件</Text>
          <View style={[st.rowCenter, { gap: 12, marginTop: 6 }]}>
            {data.errandCounts.map(({ s, n }) => (
              <Text key={s} style={st.cardSub}>
                {ERRAND_STATUS_LABEL[s]} <Text style={{ fontWeight: '800', color: colors.errand }}>{n}</Text>
              </Text>
            ))}
          </View>
        </Card>

        <Card onPress={() => router.navigate('/map')} style={st.card}>
          <View style={st.rowCenter}>
            <Icon name="map" size={28} color={colors.primary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={st.cardTitle}>近くの店舗を地図で探す</Text>
              <Text style={st.cardSub}>店舗をタップすると、その店舗で買うものが分かります</Text>
            </View>
            <Icon name="chevron" size={18} color={colors.sub} />
          </View>
        </Card>

        {data.due.length ? (
          <>
            <SectionTitle title="期限が近い商品" />
            {data.due.map((v) => (
              <ProductRow key={v.product.id} view={v} today={today} onPress={() => router.push(`/product/${v.product.id}`)} />
            ))}
          </>
        ) : null}

        <SectionTitle title="お気に入り店舗" />
        {data.favorites.length === 0 ? (
          <Text style={st.hint}>お気に入り店舗はまだありません。地図や店舗詳細の♡で登録できます。</Text>
        ) : (
          data.favorites.map((f) => (
            <View key={f.store.id} style={st.fav}>
              <Pressable onPress={() => router.push(`/store/${f.store.id}`)} style={({ pressed }) => [st.favBody, pressed && { opacity: 0.6 }]} accessibilityRole="button">
                <Icon name="heart" color={colors.favorite} weight="fill" size={20} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={st.favName} numberOfLines={1}>
                    {f.store.name}
                  </Text>
                  <View style={[st.rowCenter, { gap: 6, marginTop: 3 }]}>
                    <Tag label={`未購入 ${f.open}件`} color={f.open ? colors.primary : colors.faint} />
                    {f.errands ? <Tag label={`おつかい ${f.errands}件`} color={colors.errand} /> : null}
                  </View>
                </View>
              </Pressable>
              <Pressable
                onPress={() => startShoppingAt(f.store.id)}
                disabled={f.open + f.errands === 0}
                style={({ pressed }) => [st.shopBtn, f.open + f.errands === 0 && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel={`${f.store.name}で買い物`}
              >
                <Icon name="cart" size={16} color={colors.primary} weight="bold" />
                <Text style={st.shopText}>買い物</Text>
              </Pressable>
            </View>
          ))
        )}
      </Screen>
      <Fab label="商品を追加" onPress={() => router.push('/product/new')} />
    </View>
  );
}

function CountCard({ label, n, color }: { label: string; n: number; color: string }) {
  return (
    <Pressable onPress={() => router.navigate('/products')} style={({ pressed }) => [st.count, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`${label} ${n}件`}>
      <Text style={st.countLabel}>{label}</Text>
      <Text style={[st.countNum, { color: n ? color : colors.faint }]}>{n}</Text>
      <Text style={st.countUnit}>件</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  active: { margin: 16, marginBottom: 0, backgroundColor: colors.shoppingSoft, borderColor: colors.shoppingSoft },
  activeText: { flex: 1, marginLeft: 8, fontSize: font.body, fontWeight: '800', color: colors.shopping },
  counts: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 16 },
  count: { flex: 1, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: 'center', paddingVertical: 12 },
  countLabel: { fontSize: font.small, color: colors.sub, fontWeight: '700' },
  countNum: { fontSize: 30, fontWeight: '800', marginTop: 2 },
  countUnit: { fontSize: font.tiny, color: colors.sub },
  link: { paddingHorizontal: 16, paddingVertical: 10 },
  linkText: { color: colors.primary, fontWeight: '700', fontSize: font.small },
  card: { marginHorizontal: 16, marginTop: 10 },
  cardTitle: { fontSize: font.h2, fontWeight: '800', color: colors.ink },
  cardSub: { fontSize: font.small, color: colors.sub, marginTop: 2 },
  hint: { paddingHorizontal: 16, color: colors.sub, fontSize: font.small, lineHeight: 20 },
  fav: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, paddingRight: 12 },
  favBody: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  favName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  shopBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  shopText: { color: colors.primary, fontWeight: '800', fontSize: font.small },
});
