import { router } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme';
import { Icon } from './icons';

/**
 * すべての画面で使える「戻る」ボタン。
 * 履歴があれば1つ戻り、なければ（URL直接アクセス・リロード時など）ホームへ移動する。
 */
export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function goHome() {
  // 履歴にホームがあればそこまで戻り、なければホームに置き換える
  if (router.canGoBack()) router.dismissTo('/');
  else router.replace('/');
}

export function HeaderBack({ label = '戻る', onPress = goBackOrHome }: { label?: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [s.btn, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon name="back" size={20} color={colors.ink} weight="bold" />
      <Text style={s.text}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingRight: 10, marginLeft: Platform.OS === 'web' ? 12 : -4 },
  text: { fontSize: 15, fontWeight: '700', color: colors.ink, marginLeft: 2 },
});
