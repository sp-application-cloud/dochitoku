import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { HeaderButton } from './ui';

/** 名前＋編集・削除ボタンの行（カテゴリ・メンバー管理） */
export function EditableRow({ title, onEdit, onDelete }: { title: string; onEdit: () => void; onDelete?: () => void }) {
  return (
    <View style={st.row}>
      <Text style={st.title}>{title}</Text>
      <HeaderButton icon="edit" label={`${title}を編集`} onPress={onEdit} />
      {onDelete ? <HeaderButton icon="trash" label={`${title}を削除`} onPress={onDelete} color={colors.warn} /> : <View style={{ width: 38 }} />}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, paddingLeft: 16, paddingRight: 6, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  title: { flex: 1, fontSize: 16, color: colors.ink },
});
