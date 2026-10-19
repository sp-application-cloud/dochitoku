import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius } from '../theme';

/** 画面をまたいで表示する短いメッセージ（保存完了など） */
let current: { id: number; text: string } | null = null;
let seq = 0;
const listeners = new Set<() => void>();

export function toast(text: string) {
  current = { id: ++seq, text };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function ToastHost() {
  const msg = useSyncExternalStore(subscribe, () => current, () => current);
  const [visible, setVisible] = useState<typeof msg>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!msg) return;
    setVisible(msg);
    const t = setTimeout(() => setVisible((v) => (v?.id === msg.id ? null : v)), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  if (!visible) return null;
  return (
    <View pointerEvents="none" style={[t.wrap, { bottom: insets.bottom + 90 }]}>
      <View style={t.box} accessibilityLiveRegion="polite">
        <Text style={t.text}>{visible.text}</Text>
      </View>
    </View>
  );
}

const t = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  box: { backgroundColor: '#25302A', borderRadius: radius.m, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480 },
  text: { color: '#fff', fontSize: font.small, fontWeight: '600', lineHeight: 19 },
});

