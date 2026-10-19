import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { toast } from '../../components/toast';
import { Button, Chip, Field, Screen, useOnce, goBack } from '../../components/ui';
import { STORE_CATEGORIES, STORE_CATEGORY_LABEL } from '../../domain/types';
import { saveStore, StoreForm } from '../../domain/usecases/stores';
import { commit, getDb } from '../../state/store';
import { colors, font } from '../../theme';

/** 店舗の手動登録・編集（仕様書 23：店舗情報が取得できない場合の手動登録） */
export default function StoreEdit() {
  const params = useLocalSearchParams<{ id?: string; lat?: string; lng?: string }>();
  const once = useOnce();
  const existing = params.id ? getDb().stores[Number(params.id)] : undefined;
  const locked = existing?.source === 'EXTERNAL';
  const [form, setForm] = useState<StoreForm>(() =>
    existing
      ? {
          id: existing.id, name: existing.name, category: existing.category, address: existing.address ?? '', phone: existing.phone ?? '',
          openingHours: existing.openingHours ?? '', memo: existing.memo ?? '', latitude: existing.latitude, longitude: existing.longitude,
        }
      : {
          id: null, name: '', category: 'SUPERMARKET', address: '', phone: '', openingHours: '', memo: '',
          latitude: params.lat ? Number(params.lat) : null, longitude: params.lng ? Number(params.lng) : null,
        },
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const set = (p: Partial<StoreForm>) => {
    setForm((f) => ({ ...f, ...p }));
    if ('name' in p) setNameError(null);
  };

  const save = () =>
    once(() => {
      try {
        const r = commit((d, now) => saveStore(d, now, form));
        if (r.kind === 'invalid') {
          setNameError(r.nameError);
          return false;
        }
        toast(form.id == null ? '店舗を登録しました' : '保存しました');
        if (form.id == null) router.replace(`/store/${r.storeId}`);
        else goBack();
      } catch {
        toast('データを保存できませんでした。もう一度お試しください。');
        return false;
      }
    });

  return (
    <Screen title={form.id == null ? '店舗を登録' : '店舗を編集'} back footer={<Button label="保存する" big onPress={save} />} contentStyle={{ padding: 16 }}>
      {locked ? (
        <Text style={{ fontSize: font.small, color: colors.sub, marginBottom: 12, lineHeight: 19 }}>
          この店舗は OpenStreetMap から取得した情報です。店舗名・住所などの外部情報は変更できません（メモのみ編集できます）。
        </Text>
      ) : null}
      <Field label="店舗名（必須）" value={form.name} onChangeText={(t) => set({ name: t })} error={nameError} editable={!locked} placeholder="例：スーパーA 駅前店" />
      <Text style={{ fontSize: font.small, color: colors.sub, fontWeight: '700', marginBottom: 6 }}>カテゴリ</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {STORE_CATEGORIES.map((c) => (
          <Chip key={c} label={STORE_CATEGORY_LABEL[c]} selected={form.category === c} onPress={() => !locked && set({ category: c })} />
        ))}
      </View>
      <Field label="住所" value={form.address} onChangeText={(t) => set({ address: t })} editable={!locked} />
      <Field label="電話番号" value={form.phone} onChangeText={(t) => set({ phone: t })} keyboardType="phone-pad" editable={!locked} />
      <Field label="営業時間" value={form.openingHours} onChangeText={(t) => set({ openingHours: t })} editable={!locked} placeholder="例：9:00〜22:00" />
      <Field label="メモ" value={form.memo} onChangeText={(t) => set({ memo: t })} multiline />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: font.small, color: colors.sub, lineHeight: 19 }}>
          {form.latitude != null && form.longitude != null
            ? `位置：${form.latitude.toFixed(5)}, ${form.longitude.toFixed(5)}`
            : '位置：未設定（マップ画面で長押し（PCは右クリック）すると、その地点で店舗を登録できます）'}
        </Text>
        {!locked && form.latitude != null ? <Button label="位置を解除" kind="ghost" onPress={() => set({ latitude: null, longitude: null })} /> : null}
      </View>
    </Screen>
  );
}
