import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { values } from '../data/db';
import { errandCountByStore, openCountByStore } from '../data/selectors';
import { matchesQuery } from '../domain/logic/duplicate';
import { distanceMeters, formatDistance } from '../domain/logic/geo';
import { ExternalStore, GeoPlace, Id, Store, STORE_CATEGORIES, STORE_CATEGORY_LABEL, StoreCategory } from '../domain/types';
import { importExternalStore, ImportStoreResult, setFavorite } from '../domain/usecases/stores';
import { currentPosition, getPermission, PermissionState, requestPermission } from '../services/location';
import { geocode, searchNearbyStores } from '../services/storeSearch';
import { deliverPickedStore, startShoppingAt } from '../state/actions';
import { commit, getDb, useDb } from '../state/store';
import { RADIUS_OPTIONS } from '../data/db';
import { colors, font, radius } from '../theme';
import { Dialog } from './dialogs';
import { Icon } from './icons';
import MapView from './map/MapView';
import { Camera, MapMarker, MarkerKind } from './map/types';
import { toast } from './toast';
import { Button, Chip, ChipRow, EmptyState, ErrorBox, Header, HeaderButton, Tag, useOnce, goBack } from './ui';

/** 地図で選択中の店舗：登録済み or 外部検索結果 */
type Sel =
  | { kind: 'registered'; key: string; store: Store; open: number; errands: number }
  | { kind: 'external'; key: string; store: ExternalStore };

interface Item {
  sel: Sel;
  lat: number | null;
  lng: number | null;
  distance: number | null;
}

type Action = 'detail' | 'favorite' | 'shop' | 'pick';

/** 位置情報が使えないときの初期表示（東京駅） */
const DEFAULT_CENTER = { lat: 35.681236, lng: 139.767125 };

/**
 * 画面05：マップ（詳細仕様書 10・12）
 * pickMode = 商品登録画面の「地図から選択」で開いた場合（詳細仕様書 11.1）
 */
export function StoreMap({ pickMode = false }: { pickMode?: boolean }) {
  const prefs = useDb((db) => db.prefs);
  const start = prefs.lastCenter ?? DEFAULT_CENTER;
  const [center, setCenter] = useState(start);
  const [camera, setCamera] = useState<Camera>({ ...start, zoom: 15, version: 0 });
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [locating, setLocating] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [withPlansOnly, setWithPlansOnly] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [externals, setExternals] = useState<ExternalStore[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [listMode, setListMode] = useState(false);
  const [geoResults, setGeoResults] = useState<GeoPlace[]>([]);
  const [geocoding, setGeocoding] = useState(false);
  const [choice, setChoice] = useState<{ r: Extract<ImportStoreResult, { kind: 'needsChoice' }>; action: Action } | null>(null);
  const once = useOnce(600);
  const searchSeq = useRef(0);
  /** 最後に検索した地点（地図を大きく動かしたら「このエリアで検索」を出す） */
  const lastSearch = useRef<{ lat: number; lng: number } | null>(null);

  const radiusM = prefs.mapRadius;
  const categories = prefs.mapCategories;

  const moveCamera = (lat: number, lng: number, zoom?: number) => setCamera((c) => ({ lat, lng, zoom, version: c.version + 1 }));

  /** 周辺店舗検索（外部API） */
  const searchAt = useCallback(
    async (lat: number, lng: number, r = radiusM, cats = categories) => {
      const seq = ++searchSeq.current;
      lastSearch.current = { lat, lng };
      setSearching(true);
      setError(null);
      setMoved(false);
      commit((d) => {
        d.prefs.lastCenter = { lat, lng };
      });
      const res = await searchNearbyStores(lat, lng, r, cats);
      if (seq !== searchSeq.current) return;
      setSearching(false);
      setSearchedOnce(true);
      if (res.ok) {
        setExternals(res.data);
        if (res.data.length === 0) toast('この範囲で店舗が見つかりません');
      } else {
        // API失敗時：エラー表示＋登録済み店舗・手動登録へ誘導（ERR-03）
        setError(res.message);
      }
    },
    [radiusM, categories],
  );

  const locateAndSearch = useCallback(async () => {
    setLocating(true);
    const pos = await currentPosition();
    setLocating(false);
    if (!pos) {
      toast('現在地を取得できませんでした。住所・店舗名で検索できます。');
      return;
    }
    setMe(pos);
    setCenter(pos);
    moveCamera(pos.lat, pos.lng, 16);
    searchAt(pos.lat, pos.lng);
  }, [searchAt]);

  // 起動時：位置情報が許可済みなら現在地周辺を検索（詳細仕様書 10.1）
  useEffect(() => {
    getPermission().then((p) => {
      setPerm(p);
      if (p === 'granted') locateAndSearch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const askPermission = async () => {
    const p = await requestPermission();
    setPerm(p);
    if (p === 'granted') locateAndSearch();
    else searchAt(center.lat, center.lng); // 拒否されても地図・検索は使える（ERR-04）
  };

  // 表示する店舗（絞り込み・距離順：仕様書 11 / 詳細仕様書 12）
  const items = useDb(
    (db) => {
      const counts = openCountByStore(db);
      const ec = errandCountByStore(db);
      const dist = (lat: number | null, lng: number | null) => (lat != null && lng != null ? distanceMeters(center.lat, center.lng, lat, lng) : null);
      const hasKeyword = keyword.trim().length > 0;
      const regs: Item[] = values(db.stores)
        .filter((s) => !favoritesOnly || s.isFavorite)
        .filter((s) => !withPlansOnly || (counts[s.id] ?? 0) + (ec[s.id] ?? 0) > 0)
        .filter((s) => categories.length === 0 || categories.includes(s.category) || s.isFavorite)
        .filter((s) => matchesQuery(keyword, s.name, s.address))
        .map((s) => ({
          sel: { kind: 'registered' as const, key: `s${s.id}`, store: s, open: counts[s.id] ?? 0, errands: ec[s.id] ?? 0 },
          lat: s.latitude,
          lng: s.longitude,
          distance: dist(s.latitude, s.longitude),
        }))
        // キーワード・お気に入り・購入予定ありで絞っているときは距離で除外しない
        .filter((i) => i.distance == null || i.distance <= radiusM || hasKeyword || favoritesOnly || withPlansOnly);
      const registeredExt = new Set(values(db.stores).map((s) => s.externalId).filter(Boolean));
      const exts: Item[] =
        favoritesOnly || withPlansOnly
          ? []
          : externals
              .filter((e) => !registeredExt.has(e.externalId))
              .filter((e) => categories.length === 0 || categories.includes(e.category))
              .filter((e) => matchesQuery(keyword, e.name, e.address))
              .map((e) => ({ sel: { kind: 'external' as const, key: `x${e.externalId}`, store: e }, lat: e.latitude, lng: e.longitude, distance: dist(e.latitude, e.longitude) }));
      return [...regs, ...exts].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
    },
    [center, favoritesOnly, withPlansOnly, categories, keyword, externals, radiusM],
  );

  const markers: MapMarker[] = useMemo(
    () =>
      items
        .filter((i) => i.lat != null && i.lng != null)
        .map((i) => {
          let kind: MarkerKind = 'EXTERNAL';
          if (i.sel.kind === 'registered') kind = i.sel.store.isFavorite ? 'FAVORITE' : i.sel.open + i.sel.errands > 0 ? 'HAS_PLANS' : 'REGISTERED';
          return { key: i.sel.key, lat: i.lat!, lng: i.lng!, title: i.sel.store.name, kind };
        }),
    [items],
  );

  const selected = items.find((i) => i.sel.key === selectedKey) ?? null;

  const runAction = (storeId: Id, action: Action) => {
    if (action === 'detail') router.push(`/store/${storeId}`);
    else if (action === 'pick') {
      deliverPickedStore(storeId);
      toast('購入店舗を設定しました');
      goBack();
    } else if (action === 'favorite') {
      const s = getDb().stores[storeId];
      commit((d, now) => setFavorite(d, now, storeId, !s?.isFavorite));
      setSelectedKey(`s${storeId}`);
      toast(s?.isFavorite ? 'お気に入りを解除しました' : 'お気に入りに登録しました');
    } else if (action === 'shop') {
      setSelectedKey(`s${storeId}`);
      startShoppingAt(storeId);
    }
  };

  /** 店舗カードの操作（詳細仕様書 10.3）。外部店舗はアプリに取り込んでから */
  const perform = (sel: Sel, action: Action) =>
    once(() => {
      if (sel.kind === 'registered') return runAction(sel.store.id, action);
      const r = commit((d, now) => importExternalStore(d, now, sel.store));
      if (r.kind === 'ready') runAction(r.storeId, action);
      else setChoice({ r, action });
    });

  const resolveChoice = (existingId: Id | null) => {
    if (!choice) return;
    const { r, action } = choice;
    setChoice(null);
    if (existingId != null) return runAction(existingId, action);
    const created = commit((d, now) => importExternalStore(d, now, r.external, true));
    if (created.kind === 'ready') runAction(created.storeId, action);
  };

  const doGeocode = async () => {
    const q = keyword.trim();
    if (!q) return;
    setGeocoding(true);
    const r = await geocode(q);
    setGeocoding(false);
    if (r.ok) {
      setGeoResults(r.data);
      if (!r.data.length) toast(`「${q}」に一致する場所が見つかりません`);
    } else toast(r.message);
  };

  const toggleCategory = (c: StoreCategory) => {
    const next = categories.includes(c) ? categories.filter((x) => x !== c) : [...categories, c];
    commit((d) => {
      d.prefs.mapCategories = next;
    });
    if (searchedOnce || perm === 'granted') searchAt(center.lat, center.lng, radiusM, next);
  };
  const setRadius = (r: number) => {
    commit((d) => {
      d.prefs.mapRadius = r;
    });
    searchAt(center.lat, center.lng, r, categories);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={pickMode ? '地図から店舗を選択' : 'マップ'}
        back={pickMode}
        right={<HeaderButton icon={listMode ? 'map' : 'listView'} label={listMode ? '地図で表示' : 'リストで表示'} onPress={() => setListMode((v) => !v)} />}
      />
      <View style={m.top}>
        <View style={m.searchRow}>
          <View style={m.searchBox}>
            <Icon name="search" size={18} color={colors.sub} />
            <TextInput
              value={keyword}
              onChangeText={(t) => {
                setKeyword(t);
                setGeoResults([]);
              }}
              placeholder="店舗名・住所・地名"
              placeholderTextColor={colors.faint}
              style={m.searchInput}
              returnKeyType="search"
              onSubmitEditing={doGeocode}
              accessibilityLabel="店舗名・住所・地名"
            />
            {keyword ? (
              <Pressable onPress={() => setKeyword('')} hitSlop={8} accessibilityLabel="クリア">
                <Icon name="close" size={16} color={colors.sub} />
              </Pressable>
            ) : null}
          </View>
          <Button label="場所へ移動" kind="ghost" onPress={doGeocode} disabled={!keyword.trim() || geocoding} />
        </View>
        <ChipRow>
          <Chip label="お気に入り" selected={favoritesOnly} onPress={() => setFavoritesOnly((v) => !v)} color={colors.favorite} />
          <Chip label="購入予定あり" selected={withPlansOnly} onPress={() => setWithPlansOnly((v) => !v)} color={colors.soon} />
          {STORE_CATEGORIES.filter((c) => c !== 'OTHER').map((c) => (
            <Chip key={c} label={STORE_CATEGORY_LABEL[c]} selected={categories.includes(c)} onPress={() => toggleCategory(c)} />
          ))}
        </ChipRow>
        <View style={m.radiusRow}>
          <Text style={m.radiusLabel}>範囲</Text>
          {RADIUS_OPTIONS.map((r) => (
            <Chip key={r} label={formatDistance(r)} selected={radiusM === r} onPress={() => setRadius(r)} />
          ))}
          {searching || locating || geocoding ? <ActivityIndicator color={colors.primary} style={{ marginLeft: 8 }} /> : null}
        </View>
      </View>

      {perm !== 'granted' ? (
        <View style={m.permBanner}>
          <Text style={m.permText}>
            {perm === 'denied'
              ? '位置情報が許可されていません。住所・店舗名で検索するか、地図を動かして「このエリアで検索」を使えます。'
              : '現在地周辺の店舗を探すために位置情報を使います（任意）。'}
          </Text>
          <Button label="許可する" kind="ghost" onPress={askPermission} />
        </View>
      ) : null}
      {error ? (
        <ErrorBox message={error} onRetry={() => searchAt(center.lat, center.lng)}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
            <Button label="登録済み店舗を一覧表示" kind="ghost" onPress={() => { setError(null); setListMode(true); }} />
            <Button label="手動で店舗登録" kind="ghost" onPress={() => router.push('/store/edit')} />
          </View>
        </ErrorBox>
      ) : null}

      <View style={{ flex: 1 }}>
        {listMode ? (
          <FlatList
            data={items}
            keyExtractor={(i) => i.sel.key}
            ListEmptyComponent={<EmptyState message="店舗が見つかりません" />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => perform(item.sel, pickMode ? 'pick' : 'detail')}
                style={({ pressed }) => [m.listRow, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <StoreSummary item={item} />
                </View>
                {item.lat != null ? (
                  <Pressable
                    onPress={() => {
                      setSelectedKey(item.sel.key);
                      setListMode(false);
                      moveCamera(item.lat!, item.lng!);
                    }}
                    hitSlop={8}
                    style={{ padding: 8 }}
                    accessibilityLabel="地図で表示"
                  >
                    <Icon name="pin" color={colors.primary} />
                  </Pressable>
                ) : null}
              </Pressable>
            )}
          />
        ) : (
          <>
            <MapView
              camera={camera}
              markers={markers}
              myLocation={me}
              selectedKey={selectedKey}
              onMarkerPress={setSelectedKey}
              onMapPress={() => setSelectedKey(null)}
              onLongPress={(lat, lng) => router.push(`/store/edit?lat=${lat}&lng=${lng}`)}
              onMoveEnd={(lat, lng) => {
                setCenter({ lat, lng });
                const last = lastSearch.current;
                if (last) setMoved(distanceMeters(last.lat, last.lng, lat, lng) > Math.max(150, radiusM * 0.3));
              }}
            />
            {(moved || (!searchedOnce && perm !== 'granted')) && !searching ? (
              <View style={m.searchHere} pointerEvents="box-none">
                <Button label={searchedOnce ? 'このエリアで検索' : 'この周辺の店舗を検索'} icon="search" onPress={() => searchAt(center.lat, center.lng)} />
              </View>
            ) : null}
            <Pressable
              onPress={() => (perm === 'granted' ? locateAndSearch() : askPermission())}
              style={({ pressed }) => [m.locate, selected && { bottom: 210 }, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel="現在地"
            >
              <Icon name="locate" color={colors.primary} weight="bold" />
            </Pressable>
          </>
        )}

        {geoResults.length ? (
          <View style={m.geoBox}>
            <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled">
              {geoResults.map((g, i) => (
                <Pressable
                  key={i}
                  onPress={() => {
                    setGeoResults([]);
                    setKeyword('');
                    setCenter({ lat: g.latitude, lng: g.longitude });
                    moveCamera(g.latitude, g.longitude, 16);
                    setListMode(false);
                    searchAt(g.latitude, g.longitude);
                  }}
                  style={({ pressed }) => [m.geoRow, pressed && { opacity: 0.6 }]}
                >
                  <Text numberOfLines={2} style={{ color: colors.ink, fontSize: font.small }}>
                    {g.displayName}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {selected && !listMode ? (
          <View style={m.card}>
            <Pressable onPress={() => perform(selected.sel, 'detail')} accessibilityRole="button">
              <StoreSummary item={selected} />
            </Pressable>
            <View style={m.cardActions}>
              {pickMode ? (
                <>
                  <Button label="この店舗を設定" onPress={() => perform(selected.sel, 'pick')} style={{ flex: 1 }} />
                  <Button label="詳細" kind="outline" onPress={() => perform(selected.sel, 'detail')} />
                </>
              ) : (
                <>
                  <Button label="店舗詳細" kind="outline" onPress={() => perform(selected.sel, 'detail')} style={{ flex: 1 }} />
                  <Button label="この店舗で買う" icon="cart" onPress={() => perform(selected.sel, 'shop')} style={{ flex: 1 }} />
                  <Pressable onPress={() => perform(selected.sel, 'favorite')} hitSlop={8} style={{ padding: 6 }} accessibilityRole="button" accessibilityLabel="お気に入り">
                    <Icon
                      name="heart"
                      size={26}
                      color={selected.sel.kind === 'registered' && selected.sel.store.isFavorite ? colors.favorite : colors.faint}
                      weight={selected.sel.kind === 'registered' && selected.sel.store.isFavorite ? 'fill' : 'regular'}
                    />
                  </Pressable>
                </>
              )}
            </View>
          </View>
        ) : null}
      </View>

      {/* 同じ店舗の候補が登録済みなら選ばせる（詳細仕様書 13 / ERR-07） */}
      <Dialog
        visible={!!choice}
        title="同じ店舗が登録されていませんか？"
        onRequestClose={() => setChoice(null)}
        actions={
          <>
            <Button label="キャンセル" kind="ghost" onPress={() => setChoice(null)} />
            <Button label="別の店舗として登録" kind="outline" onPress={() => resolveChoice(null)} />
          </>
        }
      >
        <Text style={{ fontSize: font.body, color: colors.ink, marginBottom: 10 }}>
          「{choice?.r.external.name}」の近くに似た名前の店舗が登録されています。
        </Text>
        <View style={{ gap: 8 }}>
          {choice?.r.candidates.map((s) => (
            <Pressable key={s.id} onPress={() => resolveChoice(s.id)} style={({ pressed }) => [m.choice, pressed && { opacity: 0.6 }]}>
              <Text style={{ fontWeight: '800', color: colors.ink }}>{s.name}</Text>
              {s.address ? <Text style={{ fontSize: font.small, color: colors.sub }}>{s.address}</Text> : null}
            </Pressable>
          ))}
        </View>
      </Dialog>
    </View>
  );
}

function StoreSummary({ item }: { item: Item }) {
  const sel = item.sel;
  const s = sel.store;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={m.name} numberOfLines={1}>
          {s.name}
        </Text>
        {sel.kind === 'registered' && sel.store.isFavorite ? <Icon name="heart" size={16} color={colors.favorite} weight="fill" /> : null}
      </View>
      <Text style={m.sub} numberOfLines={2}>
        {[STORE_CATEGORY_LABEL[s.category], item.distance != null ? formatDistance(item.distance) : null, s.address].filter(Boolean).join(' ・ ')}
      </Text>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {sel.kind === 'registered' ? (
          <>
            {/* 付録A-2：「この店舗で購入予定：3件」 */}
            <Tag label={`この店舗で購入予定：${sel.open}件`} color={sel.open ? colors.primary : colors.faint} />
            {sel.errands ? <Tag label={`おつかい：${sel.errands}件`} color={colors.errand} /> : null}
          </>
        ) : (
          <Tag label="未登録の店舗（OpenStreetMap）" color={colors.faint} />
        )}
      </View>
    </View>
  );
}

const m = StyleSheet.create({
  top: { backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, gap: 4 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.bg, borderRadius: radius.m, paddingHorizontal: 10 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  radiusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  radiusLabel: { fontSize: font.small, color: colors.sub, fontWeight: '700', marginRight: 2 },
  permBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primarySoft, paddingLeft: 16, paddingRight: 4, paddingVertical: 4 },
  permText: { flex: 1, fontSize: font.small, color: colors.primaryDark, lineHeight: 18 },
  listRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  searchHere: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center' },
  locate: {
    position: 'absolute', right: 14, bottom: 24, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  geoBox: { position: 'absolute', top: 8, left: 12, right: 12, backgroundColor: colors.card, borderRadius: radius.m, borderWidth: 1, borderColor: colors.line, elevation: 5 },
  geoRow: { padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  card: {
    position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.card, borderRadius: radius.l, padding: 16, gap: 12,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 6,
  },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  sub: { fontSize: font.small, color: colors.sub },
  choice: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.m, padding: 12 },
});
