import { router } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme';
import { Icon } from './icons';

/** 比較画面の右上：保存一覧へ */
export function SavedHeaderButton() {
  return (
    <Pressable
      onPress={() => router.push('/saved')}
      hitSlop={10}
      style={({ pressed }) => [s.btn, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel="保存した比較"
    >
      <Icon name="saved" size={20} color={colors.ink} />
      <Text style={s.text}>保存一覧</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 6, paddingLeft: 8, marginRight: Platform.OS === 'web' ? 12 : 0 },
  text: { fontSize: 14, fontWeight: '700', color: colors.ink },
});
