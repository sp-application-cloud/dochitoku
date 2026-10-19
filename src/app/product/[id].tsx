import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog, DateDialog, Dialog, PromptDialog, PurchaseDialog, SelectDialog } from '../../components/dialogs';
import { toast } from '../../components/toast';
import { Button, Chip, ChipRow, EmptyState, Field, HeaderButton, Screen, SelectField, Tag, useOnce, goBack } from '../../components/ui';
import { sortedCategories, sortedStores, sortedUsers } from '../../data/selectors';
import { Candidate } from '../../domain/logic/duplicate';
import { formatDate, formatDateTime } from '../../domain/logic/dates';
import { quantityToInput } from '../../domain/logic/format';
import { Id, isOpenProduct, Priority, PRIORITY_LABEL, PRODUCT_STATUS_LABEL } from '../../domain/types';
import { deleteProduct, DuplicateMode, emptyProductForm, ProductForm, purchaseProduct, saveProduct } from '../../domain/usecases/products';
import { addOrGetUser } from '../../domain/usecases/settings';
import { setStorePickHandler } from '../../state/actions';
import { commit, getDb, useDb } from '../../state/store';
import { colors, font } from '../../theme';

const UNIT_SUGGESTIONS = ['個', '本', '袋', '箱', 'パック', '枚', 'kg', 'g', 'L', 'ml'];
type DialogKind = 'category' | 'store' | 'assignee' | 'addMember' | 'due' | 'delete' | 'purchase' | null;

/** 画面07 商品追加 / 画面08 商品詳細・編集（詳細仕様書 6・7） */
export default function ProductEdit() {
  const params = useLocalSearchParams<{ id: string; storeId?: string; historyId?: string }>();
  const productId = params.id && params.id !== 'new' ? Number(params.id) : null;
  const once = useOnce();

  const original = useDb((db) => (productId != null ? db.products[productId] ?? null : null), [productId]);
  const { stores, categories, users } = useDb((db) => ({ stores: sortedStores(db), categories: sortedCategories(db), users: sortedUsers(db) }));

  // 初期値（編集・店舗指定・履歴からの再購入）
  const initial = useMemo<ProductForm>(() => {
    const db = getDb();
    if (productId != null) {
      const p = db.products[productId];
      if (p) {
        return emptyProductForm({
          id: p.id, name: p.name, quantityText: quantityToInput(p.quantity), unit: p.unit ?? '', categoryId: p.categoryId,
          storeId: p.storeId, budgetText: p.budget != null ? String(p.budget) : '', priority: p.priority, dueDate: p.dueDate,
          assigneeId: p.assigneeId, memo: p.memo ?? '',
        });
      }
    }
    if (params.historyId) {
      // 履歴からの再購入：過去の数量・店舗を初期値にする（詳細仕様書 14.2）
      const h = db.history[Number(params.historyId)];
      if (h) {
        return emptyProductForm({
          name: h.productName, quantityText: quantityToInput(h.quantity), unit: h.unit ?? '',
          storeId: h.storeId != null && db.stores[h.storeId] ? h.storeId : null,
          categoryId: h.categoryId != null && db.categories[h.categoryId] ? h.categoryId : null,
        });
      }
    }
    const sid = params.storeId ? Number(params.storeId) : null;
    return emptyProductForm({ storeId: sid != null && db.stores[sid] ? sid : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [form, setForm] = useState<ProductForm>(initial);
  const [errors, setErrors] = useState<{ name?: string | null; quantity?: string | null; budget?: string | null }>({});
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [duplicates, setDuplicates] = useState<Candidate[]>([]);

  // 地図で選んだ店舗を受け取る（詳細仕様書 11.1 / 13）
  useEffect(() => {
    setStorePickHandler((id) => setForm((f) => ({ ...f, storeId: id })));
    return () => setStorePickHandler(null);
  }, []);

  const set = (patch: Partial<ProductForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => ({
      name: 'name' in patch ? null : e.name,
      quantity: 'quantityText' in patch ? null : e.quantity,
      budget: 'budgetText' in patch ? null : e.budget,
    }));
  };

  const isNew = form.id == null;
  if (productId != null && !original) {
    return (
      <Screen title="商品詳細" back>
        <EmptyState message="商品が見つかりません。削除された可能性があります。" />
      </Screen>
    );
  }
  const editable = !original || isOpenProduct(original.status);

  const save = (mode: DuplicateMode = { kind: 'check' }) =>
    once(() => {
      setDuplicates([]);
      try {
        const r = commit((d, now) => saveProduct(d, now, form, mode));
        if (r.kind === 'saved') {
          toast(r.merged ? '既存の商品に数量を追加しました' : isNew ? '商品を登録しました' : '保存しました');
          goBack();
        } else if (r.kind === 'duplicate') {
          setDuplicates(r.candidates);
          return false;
        } else if (r.kind === 'invalid') {
          setErrors({ name: r.validation.nameError, quantity: r.validation.quantityError, budget: r.validation.budgetError });
          return false;
        } else {
          toast('商品が見つかりません。削除された可能性があります。');
        }
      } catch {
        // 入力内容は保持したまま再試行できる（詳細仕様書 3.1）
        toast('データを保存できませんでした。もう一度お試しください。');
        return false;
      }
    });

  const storeName = stores.find((s) => s.id === form.storeId)?.name ?? null;

  return (
    <Screen
      title={isNew ? '商品を追加' : '商品詳細'}
      back
      right={original ? <HeaderButton icon="trash" label="削除" onPress={() => setDialog('delete')} /> : null}
      footer={editable ? <Button label={isNew ? '登録する' : '保存する'} big onPress={() => save()} testID="save-product" /> : null}
      contentStyle={{ padding: 16 }}
    >
      {original ? (
        <View style={st.statusRow}>
          <Tag label={PRODUCT_STATUS_LABEL[original.status]} color={original.status === 'SHOPPING' ? colors.shopping : colors.primary} />
          {original.purchasedAt ? <Text style={st.small}>購入日時：{formatDateTime(original.purchasedAt)}</Text> : null}
        </View>
      ) : null}
      {original?.status === 'SHOPPING' ? (
        <Text style={[st.small, { marginBottom: 12 }]}>この商品は買い物モードで購入中です。購入の確定は買い物モードから行ってください。</Text>
      ) : null}

      <Field label="商品名（必須）" value={form.name} onChangeText={(t) => set({ name: t })} error={errors.name} editable={editable} placeholder="例：牛乳" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="数量" value={form.quantityText} onChangeText={(t) => set({ quantityText: t })} error={errors.quantity} keyboardType="decimal-pad" editable={editable} style={{ flex: 1 }} />
        <Field label="単位" value={form.unit} onChangeText={(t) => set({ unit: t })} editable={editable} placeholder="個・本など" style={{ flex: 1 }} />
      </View>
      {editable ? (
        <View style={{ marginTop: -8, marginBottom: 8, marginHorizontal: -16 }}>
          <ChipRow>
            {UNIT_SUGGESTIONS.map((u) => (
              <Chip key={u} label={u} selected={form.unit === u} onPress={() => set({ unit: u })} />
            ))}
          </ChipRow>
        </View>
      ) : null}

      <SelectField
        label="カテゴリ"
        value={categories.find((c) => c.id === form.categoryId)?.name ?? null}
        onPress={() => editable && setDialog('category')}
        onClear={editable ? () => set({ categoryId: null }) : undefined}
      />
      <SelectField
        label="購入店舗"
        value={storeName}
        icon="store"
        onPress={() => editable && setDialog('store')}
        onClear={editable ? () => set({ storeId: null }) : undefined}
      />
      <Field label="予算（任意）" value={form.budgetText} onChangeText={(t) => set({ budgetText: t })} error={errors.budget} keyboardType="number-pad" suffix="円" editable={editable} />

      <Text style={st.label}>優先度</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {(['HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((p) => (
          <Chip key={p} label={PRIORITY_LABEL[p]} selected={form.priority === p} onPress={() => editable && set({ priority: p })} color={p === 'HIGH' ? colors.warn : colors.primary} />
        ))}
      </View>

      <SelectField
        label="購入期限"
        value={form.dueDate ? formatDate(form.dueDate) : null}
        icon="calendar"
        onPress={() => editable && setDialog('due')}
        onClear={editable ? () => set({ dueDate: null }) : undefined}
      />
      <SelectField
        label="担当者"
        value={users.find((u) => u.id === form.assigneeId)?.name ?? null}
        icon="users"
        onPress={() => editable && setDialog('assignee')}
        onClear={editable ? () => set({ assigneeId: null }) : undefined}
      />
      <Field label="メモ" value={form.memo} onChangeText={(t) => set({ memo: t })} multiline editable={editable} />

      {original ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          {original.status === 'PLANNED' ? <Button label="購入済みにする" kind="outline" icon="check" onPress={() => setDialog('purchase')} /> : null}
          {isOpenProduct(original.status) ? (
            <Button label="おつかいにする" kind="outline" icon="errand" onPress={() => router.push(`/errand/edit?productId=${original.id}`)} />
          ) : null}
          {original.status === 'PURCHASED' ? (
            <Button
              label="もう一度購入予定に追加"
              kind="outline"
              icon="plus"
              onPress={() => {
                const h = Object.values(getDb().history).find((x) => x.productId === original.id);
                if (h) router.replace(`/product/new?historyId=${h.id}`);
                else router.replace('/product/new');
              }}
            />
          ) : null}
        </View>
      ) : null}

      <SelectDialog<Id>
        visible={dialog === 'category'}
        title="カテゴリ"
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
        selected={form.categoryId}
        onSelect={(v) => {
          set({ categoryId: v });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Id>
        visible={dialog === 'store'}
        title="購入店舗"
        options={stores.map((s) => ({ value: s.id, label: s.name, sub: s.address }))}
        selected={form.storeId}
        onSelect={(v) => {
          set({ storeId: v });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
        extra={
          <Button
            label="地図から選択"
            kind="ghost"
            icon="map"
            onPress={() => {
              setDialog(null);
              router.push('/pick-store');
            }}
          />
        }
      />
      <SelectDialog<Id>
        visible={dialog === 'assignee'}
        title="担当者"
        options={users.map((u) => ({ value: u.id, label: u.name }))}
        selected={form.assigneeId}
        onSelect={(v) => {
          set({ assigneeId: v });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
        extra={<Button label="メンバーを追加" kind="ghost" icon="plus" onPress={() => setDialog('addMember')} />}
      />
      <PromptDialog
        visible={dialog === 'addMember'}
        title="メンバーを追加"
        label="名前（例：花子）"
        confirmLabel="追加"
        onCancel={() => setDialog(null)}
        onConfirm={(name) => {
          const r = commit((d, now) => addOrGetUser(d, now, name));
          if (r.kind === 'ok') {
            set({ assigneeId: r.userId });
            setDialog(null);
          } else toast(r.message);
        }}
      />
      <DateDialog
        visible={dialog === 'due'}
        title="購入期限"
        value={form.dueDate}
        onCancel={() => setDialog(null)}
        onSelect={(v) => {
          set({ dueDate: v });
          setDialog(null);
        }}
      />
      <ConfirmDialog
        visible={dialog === 'delete'}
        title="この商品を削除しますか？"
        message="購入履歴は削除されません。未完了のおつかいはキャンセルになります。"
        confirmLabel="削除"
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          once(() => {
            setDialog(null);
            commit((d, now) => deleteProduct(d, now, productId!));
            toast('削除しました');
            goBack();
          })
        }
      />
      <PurchaseDialog
        productName={dialog === 'purchase' ? form.name : null}
        onCancel={() => setDialog(null)}
        onConfirm={(price) =>
          once(() => {
            setDialog(null);
            const ok = commit((d, now) => purchaseProduct(d, now, productId!, price));
            toast(ok ? '購入済みにしました（購入履歴に保存）' : 'この商品は既に購入済みです');
            if (ok) goBack();
          })
        }
      />
      {/* 重複登録の確認（仕様書 7.1：既に登録されています。数量を追加しますか？） */}
      <Dialog
        visible={duplicates.length > 0}
        title="既に登録されています"
        onRequestClose={() => setDuplicates([])}
        actions={
          <>
            <Button label="キャンセル" kind="ghost" onPress={() => setDuplicates([])} />
            <Button label="別の商品として登録" kind="outline" onPress={() => save({ kind: 'forceNew' })} />
          </>
        }
      >
        <Text style={{ fontSize: font.body, color: colors.ink, marginBottom: 12 }}>似た名前の未購入の商品があります。数量を追加しますか？</Text>
        <View style={{ gap: 8 }}>
          {duplicates.map((c) => (
            <Button key={c.id} label={`「${c.name}」に数量を追加`} onPress={() => save({ kind: 'mergeInto', targetId: c.id })} />
          ))}
        </View>
      </Dialog>
    </Screen>
  );
}

const st = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  small: { fontSize: font.small, color: colors.sub },
  label: { fontSize: font.small, color: colors.sub, fontWeight: '700', marginBottom: 6 },
});
