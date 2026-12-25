/**
 * 入力欄を画面の上から順につなぎ、キーボードの「次へ」で次の欄へ移動する仕組み。
 * - Android：キーボードの確定キーが「次へ」になる
 * - iPhone：数字キーボードには確定キーがないため、キーボードの上に「前へ／次へ／完了」のバーを出す
 * 欄の順番は、移動するたびに画面上の位置を測って決める（折りたたみを開いて欄が増えても正しい順になる）。
 */
import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';

export const ACCESSORY_ID = 'dotchitoku-field-chain';

interface Chain {
  register: (id: number, input: TextInput | null) => void;
  move: (id: number, dir: 1 | -1) => void;
  setFocused: (id: number | null) => void;
}

const ChainContext = createContext<Chain | null>(null);

type Pos = { id: number; input: TextInput; x: number; y: number };

function measure(input: TextInput): Promise<{ x: number; y: number } | null> {
  return new Promise((resolve) => {
    try {
      input.measureInWindow((x, y, w, h) => resolve(w === 0 && h === 0 ? null : { x, y }));
    } catch {
      resolve(null);
    }
  });
}

export function FieldChainProvider({ children }: { children: React.ReactNode }) {
  const inputs = useRef(new Map<number, TextInput>());
  const focused = useRef<number | null>(null);

  const register = useCallback((id: number, input: TextInput | null) => {
    if (input) inputs.current.set(id, input);
    else inputs.current.delete(id);
  }, []);

  const move = useCallback(async (id: number, dir: 1 | -1) => {
    const list: Pos[] = [];
    for (const [k, input] of inputs.current) {
      const p = await measure(input);
      if (p) list.push({ id: k, input, ...p });
    }
    // 上から下、同じ高さなら左から右
    list.sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x));
    const i = list.findIndex((p) => p.id === id);
    const next = i >= 0 ? list[i + dir] : undefined;
    if (next) next.input.focus();
    else Keyboard.dismiss();
  }, []);

  const setFocused = useCallback((id: number | null) => {
    focused.current = id;
  }, []);

  const value = useMemo(() => ({ register, move, setFocused }), [register, move, setFocused]);

  return (
    <ChainContext.Provider value={value}>
      {children}
      {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID={ACCESSORY_ID}>
          <View style={s.bar}>
            <Pressable onPress={() => focused.current !== null && move(focused.current, -1)} hitSlop={8} style={s.btn}>
              <Text style={s.sub}>前へ</Text>
            </Pressable>
            <Pressable onPress={() => focused.current !== null && move(focused.current, 1)} hitSlop={8} style={s.btn}>
              <Text style={s.sub}>次へ</Text>
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => Keyboard.dismiss()} hitSlop={8} style={s.btn}>
              <Text style={s.done}>完了</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      )}
    </ChainContext.Provider>
  );
}

let seq = 0;

/** 入力欄に渡す props（Provider の外では何もしない） */
export function useChainedInput() {
  const chain = useContext(ChainContext);
  const idRef = useRef<number>(0);
  if (idRef.current === 0) idRef.current = ++seq;
  const id = idRef.current;

  return useMemo(() => {
    if (!chain) return {};
    return {
      ref: (input: TextInput | null) => chain.register(id, input),
      onFocus: () => chain.setFocused(id),
      onSubmitEditing: () => chain.move(id, 1),
      returnKeyType: 'next' as const,
      submitBehavior: 'submit' as const,
      inputAccessoryViewID: Platform.OS === 'ios' ? ACCESSORY_ID : undefined,
    };
  }, [chain, id]);
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1EEE8',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: 8,
    height: 44,
  },
  btn: { paddingHorizontal: 12, paddingVertical: 8 },
  sub: { fontSize: 16, color: colors.ink, fontWeight: '600' },
  done: { fontSize: 16, color: colors.b, fontWeight: '800' },
});
