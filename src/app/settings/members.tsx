import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { ConfirmDialog, PromptDialog } from '../../components/dialogs';
import { EditableRow } from '../../components/EditableRow';
import { toast } from '../../components/toast';
import { Fab, Screen } from '../../components/ui';
import { sortedUsers } from '../../data/selectors';
import { SELF_USER_ID, User } from '../../domain/types';
import { addOrGetUser, deleteUser, renameUser } from '../../domain/usecases/settings';
import { commit, useDb } from '../../state/store';
import { colors, font } from '../../theme';

/** メンバー（おつかいの依頼者・担当者） */
export default function Members() {
  const users = useDb(sortedUsers);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <Screen title="メンバー" back contentStyle={{ paddingBottom: 96 }}>
        <Text style={{ padding: 16, fontSize: font.small, color: colors.sub, lineHeight: 19 }}>
          おつかいの依頼者・担当者として選べる名前です（この端末内のみ。家族共有は将来対応）。
        </Text>
        {users.map((u) => (
          <EditableRow key={u.id} title={u.name} onEdit={() => setEditing(u)} onDelete={u.id === SELF_USER_ID ? undefined : () => setDeleting(u)} />
        ))}
      </Screen>
      <Fab label="メンバーを追加" onPress={() => setAdding(true)} />
      <PromptDialog
        visible={adding}
        title="メンバーを追加"
        label="名前"
        confirmLabel="追加"
        onCancel={() => setAdding(false)}
        onConfirm={(t) => {
          const r = commit((d, now) => addOrGetUser(d, now, t));
          if (r.kind === 'ok') setAdding(false);
          else toast(r.message);
        }}
      />
      <PromptDialog
        visible={!!editing}
        title="名前を変更"
        label="名前"
        initial={editing?.name}
        onCancel={() => setEditing(null)}
        onConfirm={(t) => {
          const err = commit((d, now) => renameUser(d, now, editing!.id, t));
          if (err) toast(err);
          else setEditing(null);
        }}
      />
      <ConfirmDialog
        visible={!!deleting}
        title={`「${deleting?.name ?? ''}」を削除しますか？`}
        message="このメンバーが担当・依頼している商品・おつかいは「未設定」になります。"
        confirmLabel="削除"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const err = commit((d) => deleteUser(d, deleting!.id));
          if (err) toast(err);
          setDeleting(null);
        }}
      />
    </View>
  );
}
