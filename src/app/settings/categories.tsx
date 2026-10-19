import React, { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDialog, PromptDialog } from '../../components/dialogs';
import { EditableRow } from '../../components/EditableRow';
import { toast } from '../../components/toast';
import { Fab, Screen } from '../../components/ui';
import { sortedCategories } from '../../data/selectors';
import { Category } from '../../domain/types';
import { addCategory, deleteCategory, renameCategory } from '../../domain/usecases/settings';
import { commit, useDb } from '../../state/store';

/** 画面12：カテゴリ管理 */
export default function Categories() {
  const categories = useDb(sortedCategories);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const report = (err: string | null) => err && toast(err);

  return (
    <View style={{ flex: 1 }}>
      <Screen title="カテゴリ管理" back contentStyle={{ paddingBottom: 96 }}>
        {categories.map((c) => (
          <EditableRow key={c.id} title={c.name} onEdit={() => setEditing(c)} onDelete={() => setDeleting(c)} />
        ))}
      </Screen>
      <Fab label="カテゴリを追加" onPress={() => setAdding(true)} />
      <PromptDialog
        visible={adding}
        title="カテゴリを追加"
        label="カテゴリ名"
        confirmLabel="追加"
        onCancel={() => setAdding(false)}
        onConfirm={(t) => {
          const err = commit((d, now) => addCategory(d, now, t));
          if (!err) setAdding(false);
          report(err);
        }}
      />
      <PromptDialog
        visible={!!editing}
        title="カテゴリ名を変更"
        label="カテゴリ名"
        initial={editing?.name}
        onCancel={() => setEditing(null)}
        onConfirm={(t) => {
          const err = commit((d) => renameCategory(d, editing!.id, t));
          if (!err) setEditing(null);
          report(err);
        }}
      />
      <ConfirmDialog
        visible={!!deleting}
        title={`カテゴリ「${deleting?.name ?? ''}」を削除しますか？`}
        message="このカテゴリの商品は「カテゴリ未設定」になります。"
        confirmLabel="削除"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          commit((d) => deleteCategory(d, deleting!.id));
          setDeleting(null);
        }}
      />
    </View>
  );
}
