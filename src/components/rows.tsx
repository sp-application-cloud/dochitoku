import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ErrandView, ProductView } from '../data/selectors';
import { classifyDue, dueLabel } from '../domain/logic/dates';
import { formatQuantity } from '../domain/logic/format';
import { ERRAND_STATUS_LABEL, PRIORITY_LABEL, PRODUCT_STATUS_LABEL, Store, STORE_CATEGORY_LABEL } from '../domain/types';
import { colors, font } from '../theme';
import { Icon } from './icons';
import { Tag } from './ui';

export function DueText({ due, today }: { due: string | null; today: string }) {
  if (!due) return null;
  const c = classifyDue(due, today);
  const color = c === 'OVERDUE' ? colors.warn : c === 'TODAY' || c === 'SOON' ? colors.soon : colors.sub;
  return <Text style={{ fontSize: font.small, color, fontWeight: c === 'LATER' ? '400' : '700' }}>{dueLabel(due, today)}</Text>;
}

/**
 * 商品一覧の1行（MASTER_PROMPT §41：商品名・数量・店舗・購入予定日・優先度が一目で分かる）
 */
export function ProductRow({
  view,
  today,
  onPress,
  onCheck,
  onMenu,
}: {
  view: ProductView;
  today: string;
  onPress: () => void;
  /** チェックで購入済みにする（PLANNED のときだけ有効） */
  onCheck?: () => void;
  onMenu?: () => void;
}) {
  const p = view.product;
  const purchased = p.status === 'PURCHASED';
  const canCheck = !!onCheck && p.status === 'PLANNED';
  return (
    <View style={r.row}>
      {onCheck ? (
        <Pressable
          onPress={canCheck ? onCheck : undefined}
          disabled={!canCheck}
          hitSlop={10}
          style={({ pressed }) => [r.check, purchased && r.checkOn, !canCheck && !purchased && { opacity: 0.35 }, pressed && { opacity: 0.5 }]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: purchased, disabled: !canCheck }}
          accessibilityLabel={`${p.name}を購入済みにする`}
        >
          {purchased ? <Icon name="check" size={16} color="#fff" weight="bold" /> : null}
        </Pressable>
      ) : null}
      <Pressable onPress={onPress} onLongPress={onMenu} style={({ pressed }) => [r.body, pressed && { opacity: 0.6 }]} accessibilityRole="button">
        <View style={r.titleRow}>
          <Text style={[r.name, purchased && r.strike]} numberOfLines={1}>
            {p.name}
          </Text>
          <Text style={r.qty}>{formatQuantity(p.quantity, p.unit)}</Text>
        </View>
        <Text style={r.sub} numberOfLines={1}>
          {[view.storeName ?? '店舗未設定', view.categoryName, view.assigneeName ? `担当:${view.assigneeName}` : null].filter(Boolean).join(' ・ ')}
        </Text>
        <View style={r.tags}>
          {p.status === 'PLANNED' || p.status === 'SHOPPING' ? <DueText due={p.dueDate} today={today} /> : null}
          {p.priority !== 'MEDIUM' ? (
            <Tag label={`優先度:${PRIORITY_LABEL[p.priority]}`} color={p.priority === 'HIGH' ? colors.warn : colors.faint} />
          ) : null}
          {p.status !== 'PLANNED' ? (
            <Tag label={PRODUCT_STATUS_LABEL[p.status]} color={p.status === 'SHOPPING' ? colors.shopping : colors.faint} />
          ) : null}
        </View>
      </Pressable>
      {onMenu ? (
        <Pressable onPress={onMenu} hitSlop={8} style={r.more} accessibilityRole="button" accessibilityLabel={`${p.name}のメニュー`}>
          <Icon name="more" size={20} color={colors.sub} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrandRow({ view, today, onPress }: { view: ErrandView; today: string; onPress: () => void }) {
  const e = view.errand;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [r.row, { paddingLeft: 16 }, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <View style={{ flex: 1, gap: 3 }}>
        <View style={r.titleRow}>
          <Text style={r.name} numberOfLines={1}>
            {view.productName ?? '（削除された商品）'}
          </Text>
          {view.quantity != null ? <Text style={r.qty}>{formatQuantity(view.quantity, view.unit)}</Text> : null}
        </View>
        <Text style={r.sub} numberOfLines={1}>
          依頼：{view.requesterName ?? '-'} → 担当：{view.assigneeName ?? '未定'}
          {view.storeName ? ` ・ ${view.storeName}` : ''}
        </Text>
        <View style={r.tags}>
          <DueText due={e.dueDate} today={today} />
        </View>
      </View>
      <Tag label={ERRAND_STATUS_LABEL[e.status]} color={e.status === 'CANCELLED' ? colors.faint : colors.errand} />
    </Pressable>
  );
}

export function StoreRow({
  store,
  openCount,
  errandCount,
  distance,
  onPress,
  onFavorite,
}: {
  store: Store;
  openCount: number;
  errandCount: number;
  distance?: string | null;
  onPress: () => void;
  onFavorite?: () => void;
}) {
  return (
    <View style={r.row}>
      <Pressable onPress={onPress} style={({ pressed }) => [r.body, { paddingLeft: 16 }, pressed && { opacity: 0.6 }]} accessibilityRole="button">
        <Text style={r.name} numberOfLines={1}>
          {store.name}
        </Text>
        <Text style={r.sub} numberOfLines={1}>
          {[STORE_CATEGORY_LABEL[store.category], distance, store.address].filter(Boolean).join(' ・ ')}
        </Text>
        <View style={r.tags}>
          <Tag label={`未購入 ${openCount}件`} color={openCount ? colors.primary : colors.faint} />
          {errandCount ? <Tag label={`おつかい ${errandCount}件`} color={colors.errand} /> : null}
        </View>
      </Pressable>
      {onFavorite ? (
        <Pressable onPress={onFavorite} hitSlop={8} style={r.more} accessibilityRole="button" accessibilityLabel={store.isFavorite ? 'お気に入り解除' : 'お気に入り登録'}>
          <Icon name="heart" size={22} color={store.isFavorite ? colors.favorite : colors.faint} weight={store.isFavorite ? 'fill' : 'regular'} />
        </Pressable>
      ) : null}
    </View>
  );
}

const r = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingVertical: 10,
    paddingRight: 8,
    minHeight: 64,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.primary,
    marginLeft: 16,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary },
  body: { flex: 1, paddingLeft: 10, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  strike: { textDecorationLine: 'line-through', color: colors.faint },
  qty: { fontSize: font.body, color: colors.ink },
  sub: { fontSize: font.small, color: colors.sub },
  tags: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  more: { padding: 10 },
});
