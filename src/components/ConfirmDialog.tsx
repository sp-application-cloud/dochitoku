import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import { Icon, IconName } from './icons';

export interface DialogButton {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
}

/**
 * 確認ダイアログ（iOS / Android / Web 共通）
 * React Native の Alert は Web で動かないため Modal で実装。
 */
export function ConfirmDialog(props: {
  visible: boolean;
  icon?: IconName;
  iconColor?: string;
  title: string;
  message?: string;
  buttons: DialogButton[];
  onRequestClose: () => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onRequestClose}>
      <Pressable style={s.backdrop} onPress={props.onRequestClose} accessibilityLabel="閉じる">
        <Pressable style={s.box} onPress={() => {}} accessibilityRole="alert">
          {props.icon && (
            <View style={[s.iconWrap, { backgroundColor: (props.iconColor ?? colors.ink) + '1A' }]}>
              <Icon name={props.icon} size={26} color={props.iconColor ?? colors.ink} weight="fill" />
            </View>
          )}
          <Text style={s.title}>{props.title}</Text>
          {props.message ? <Text style={s.message}>{props.message}</Text> : null}
          <View style={s.buttons}>
            {props.buttons.map((b) => (
              <Pressable
                key={b.label}
                onPress={b.onPress}
                style={({ pressed }) => [
                  s.btn,
                  b.kind === 'primary' && s.btnPrimary,
                  b.kind === 'danger' && s.btnDanger,
                  pressed && { opacity: 0.8 },
                ]}
                accessibilityRole="button"
              >
                <Text style={[s.btnText, (b.kind === 'primary' || b.kind === 'danger') && { color: '#fff' }]}>{b.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,24,34,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { backgroundColor: colors.card, borderRadius: radius.l, padding: 22, width: '100%', maxWidth: 360, alignItems: 'center' },
  iconWrap: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  message: { fontSize: 14, color: colors.sub, textAlign: 'center', lineHeight: 21, marginTop: 8 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20, width: '100%' },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.m,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  btnPrimary: { backgroundColor: colors.ink, borderColor: colors.ink },
  btnDanger: { backgroundColor: colors.error, borderColor: colors.error },
  btnText: { fontSize: 16, fontWeight: '800', color: colors.ink },
});
