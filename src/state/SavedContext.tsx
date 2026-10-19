import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AddResult, SavedComparison, addComparison, removeComparison, sanitize } from './savedLogic';

const KEY = 'dotchitoku.saved.v1';

interface Ctx {
  list: SavedComparison[];
  loaded: boolean;
  add: (item: Omit<SavedComparison, 'id' | 'createdAt'>) => AddResult;
  remove: (id: string) => void;
  get: (id: string) => SavedComparison | undefined;
}

const SavedContext = createContext<Ctx | null>(null);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<SavedComparison[]>([]);
  const [loaded, setLoaded] = useState(false);
  // 連続操作でも最新の一覧を基準に判定するため ref でも保持
  const ref = useRef<SavedComparison[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const clean = sanitize(JSON.parse(raw));
          ref.current = clean;
          setList(clean);
        }
      } catch {
        // 読み込めない場合は空の一覧で動作させる
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const commit = useCallback((next: SavedComparison[]) => {
    ref.current = next;
    setList(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const add = useCallback(
    (item: Omit<SavedComparison, 'id' | 'createdAt'>) => {
      const r = addComparison(ref.current, item);
      if (r.ok) commit(r.list);
      return r;
    },
    [commit],
  );

  const remove = useCallback((id: string) => commit(removeComparison(ref.current, id)), [commit]);
  const get = useCallback((id: string) => ref.current.find((x) => x.id === id), []);

  const value = useMemo(() => ({ list, loaded, add, remove, get }), [list, loaded, add, remove, get]);
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): Ctx {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error('useSaved must be used inside SavedProvider');
  return ctx;
}
