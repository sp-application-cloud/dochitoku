import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { DateDialog, PromptDialog, SelectDialog } from '../../components/dialogs';
import { toast } from '../../components/toast';
import { Button, Chip, Field, Screen, SelectField, useOnce, goBack } from '../../components/ui';
import { values } from '../../data/db';
import { sortedStores, sortedUsers } from '../../data/selectors';
import { formatDate } from '../../domain/logic/dates';
import { formatQuantity } from '../../domain/logic/format';
import { Id, isOpenProduct, SELF_USER_ID } from '../../domain/types';
import { ErrandForm, saveErrand } from '../../domain/usecases/errands';
import { addOrGetUser } from '../../domain/usecases/settings';
import { notifyNewErrand } from '../../services/notifications';
import { commit, getDb, useDb } from '../../state/store';
import { colors, font } from '../../theme';

type DialogKind = 'product' | 'requester' | 'assignee' | 'store' | 'due' | 'addRequester' | 'addAssignee' | null;

/** おつかいの依頼・編集（詳細仕様書 8.1） */
export default function ErrandEdit() {
  const params = useLocalSearchParams<{ id?: string; productId?: string }>();
  const once = useOnce();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [errors, setErrors] = useState<{ product?: string | null; quantity?: string | null }>({});

  const [state] = useState(() => {
    const db = getDb();
    const existing = params.id ? db.errands[Number(params.id)] : undefined;
    if (existing) {
      const p = existing.productId != null ? db.products[existing.productId] : undefined;
      return {
        fixedName: p?.name ?? '（削除された商品）',
        form: {
          id: existing.id, productId: existing.productId, newProductName: '', quantityText: '1', unit: '', requesterId: existing.requesterId,
          assigneeId: existing.assigneeId, storeId: existing.storeId, dueDate: existing.dueDate, memo: existing.memo ?? '',
        } as ErrandForm,
        useExisting: true,
      };
    }
    const preset = params.productId ? db.products[Number(params.productId)] : undefined;
    return {
      fixedName: null as string | null,
      form: {
        id: null, productId: preset?.id ?? null, newProductName: '', quantityText: '1', unit: '', requesterId: SELF_USER_ID,
        assigneeId: null, storeId: preset?.storeId ?? null, dueDate: preset?.dueDate ?? null, memo: '',
      } as ErrandForm,
      useExisting: !!preset,
    };
  });
  const [form, setForm] = useState<ErrandForm>(state.form);
  const [useExisting, setUseExisting] = useState(state.useExisting);
  const isNew = form.id == null;

  const { users, stores, products } = useDb((db) => ({
    users: sortedUsers(db),
    stores: sortedStores(db),
    products: values(db.products).filter((p) => isOpenProduct(p.status)),
  }));
  const set = (p: Partial<ErrandForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setErrors({});
  };

  const save = () =>
    once(() => {
      if (isNew && useExisting && form.productId == null) {
        setErrors({ product: '商品を選択してください' });
        return false;
      }
      const f = useExisting ? form : { ...form, productId: null };
      try {
        const r = commit((d, now) => saveErrand(d, now, f));
        if (r.kind === 'invalid') {
          setErrors({ product: r.productError, quantity: r.quantityError });
          return false;
        }
        if (r.kind === 'notEditable') {
          toast(r.message);
          return false;
        }
        if (r.isNew) {
          const db = getDb();
          const e = db.errands[r.errandId];
          notifyNewErrand(db, e.productId != null ? db.products[e.productId]?.name ?? '' : '', e.assigneeId != null ? db.users[e.assigneeId]?.name ?? null : null);
        }
        toast(r.isNew ? 'おつかいを依頼しました' : '保存しました');
        goBack();
      } catch {
        toast('データを保存できませんでした。もう一度お試しください。');
        return false;
      }
    });

  const addUser = (name: string, field: 'requesterId' | 'assigneeId') => {
    const r = commit((d, now) => addOrGetUser(d, now, name));
    if (r.kind === 'ok') {
      set({ [field]: r.userId } as Partial<ErrandForm>);
      setDialog(null);
    } else toast(r.message);
  };

  const selectedProduct = products.find((p) => p.id === form.productId);

  return (
    <Screen title={isNew ? 'おつかいを依頼' : 'おつかいを編集'} back footer={<Button label={isNew ? '依頼する' : '保存する'} big onPress={save} />} contentStyle={{ padding: 16 }}>
      <Text style={{ fontSize: font.small, color: colors.sub, fontWeight: '700', marginBottom: 6 }}>商品</Text>
      {!isNew ? (
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 14 }}>{state.fixedName}</Text>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <Chip label="新しく追加" selected={!useExisting} onPress={() => { setUseExisting(false); setErrors({}); }} />
            <Chip label="購入予定から選ぶ" selected={useExisting} onPress={() => { setUseExisting(true); setErrors({}); }} />
          </View>
          {useExisting ? (
            <SelectField
              label="商品（必須）"
              value={selectedProduct ? `${selectedProduct.name} ${formatQuantity(selectedProduct.quantity, selectedProduct.unit)}` : null}
              placeholder="選択してください"
              onPress={() => setDialog('product')}
              error={errors.product}
            />
          ) : (
            <>
              <Field label="商品名（必須）" value={form.newProductName} onChangeText={(t) => set({ newProductName: t })} error={errors.product} placeholder="例：牛乳" />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="数量" value={form.quantityText} onChangeText={(t) => set({ quantityText: t })} error={errors.quantity} keyboardType="decimal-pad" style={{ flex: 1 }} />
                <Field label="単位" value={form.unit} onChangeText={(t) => set({ unit: t })} style={{ flex: 1 }} />
              </View>
            </>
          )}
        </>
      )}
      <SelectField label="依頼者" value={users.find((u) => u.id === form.requesterId)?.name ?? null} icon="users" onPress={() => setDialog('requester')} />
      <SelectField
        label="担当者（買ってくる人）"
        value={users.find((u) => u.id === form.assigneeId)?.name ?? null}
        icon="users"
        onPress={() => setDialog('assignee')}
        onClear={() => set({ assigneeId: null })}
      />
      <SelectField label="店舗（任意）" value={stores.find((s) => s.id === form.storeId)?.name ?? null} icon="store" onPress={() => setDialog('store')} onClear={() => set({ storeId: null })} />
      <SelectField label="期限" value={form.dueDate ? formatDate(form.dueDate) : null} icon="calendar" onPress={() => setDialog('due')} onClear={() => set({ dueDate: null })} />
      <Field label="メモ" value={form.memo} onChangeText={(t) => set({ memo: t })} multiline />

      <SelectDialog<Id>
        visible={dialog === 'product'}
        title="購入予定から選ぶ"
        options={products.map((p) => ({ value: p.id, label: p.name, sub: formatQuantity(p.quantity, p.unit) }))}
        selected={form.productId}
        onSelect={(id) => {
          const p = products.find((x) => x.id === id);
          set({ productId: id, storeId: form.storeId ?? p?.storeId ?? null, dueDate: form.dueDate ?? p?.dueDate ?? null });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      />
      <SelectDialog<Id>
        visible={dialog === 'requester'}
        title="依頼者"
        options={users.map((u) => ({ value: u.id, label: u.name }))}
        selected={form.requesterId}
        onSelect={(id) => {
          set({ requesterId: id });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
        extra={<Button label="メンバーを追加" kind="ghost" icon="plus" onPress={() => setDialog('addRequester')} />}
      />
      <SelectDialog<Id>
        visible={dialog === 'assignee'}
        title="担当者"
        options={users.map((u) => ({ value: u.id, label: u.name }))}
        selected={form.assigneeId}
        onSelect={(id) => {
          set({ assigneeId: id });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
        extra={<Button label="メンバーを追加" kind="ghost" icon="plus" onPress={() => setDialog('addAssignee')} />}
      />
      <SelectDialog<Id>
        visible={dialog === 'store'}
        title="店舗"
        options={stores.map((s) => ({ value: s.id, label: s.name, sub: s.address }))}
        selected={form.storeId}
        onSelect={(id) => {
          set({ storeId: id });
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      />
      <DateDialog visible={dialog === 'due'} title="期限" value={form.dueDate} onCancel={() => setDialog(null)} onSelect={(d) => { set({ dueDate: d }); setDialog(null); }} />
      <PromptDialog visible={dialog === 'addRequester'} title="メンバーを追加" label="名前（例：花子）" confirmLabel="追加" onCancel={() => setDialog(null)} onConfirm={(n) => addUser(n, 'requesterId')} />
      <PromptDialog visible={dialog === 'addAssignee'} title="メンバーを追加" label="名前（例：花子）" confirmLabel="追加" onCancel={() => setDialog(null)} onConfirm={(n) => addUser(n, 'assigneeId')} />
    </Screen>
  );
}
