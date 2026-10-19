import { Platform } from 'react-native';
import { buildOverpassQuery, parseOverpass } from '../domain/logic/osm';
import { ExternalStore, GeoPlace, StoreCategory } from '../domain/types';

/**
 * 外部の店舗検索サービス（OpenStreetMap）。
 * 特定サービスへの固定依存を避けるため、この2つの関数だけを画面から呼ぶ（仕様書 10.5）。
 * 本番運用時は自前サーバー・商用プロバイダへ URL を差し替える（README 参照）。
 *
 * EXPO_PUBLIC_* はビルド時に埋め込まれる公開設定（秘密情報は入れない）。
 */
const OVERPASS_URL = process.env.EXPO_PUBLIC_OVERPASS_URL || 'https://overpass-api.de/api/interpreter';
const NOMINATIM_URL = process.env.EXPO_PUBLIC_NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search';

export type SearchResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** 詳細仕様書 3.3 のエラー文言 */
const MSG = {
  offline: '現在オフラインのため利用できません。',
  network: '通信できませんでした。再試行してください。',
  limited: '現在、店舗情報を取得できません。しばらくしてから再試行するか、店舗名で検索・手動登録してください。',
  unexpected: '店舗情報の取得中にエラーが発生しました。再試行してください。',
};

function isOffline(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function request(url: string, init: RequestInit, timeoutMs = 30_000): Promise<SearchResult<unknown>> {
  if (isOffline()) return { ok: false, message: MSG.offline };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (res.status === 429 || res.status === 503 || res.status === 504) return { ok: false, message: MSG.limited };
    if (!res.ok) return { ok: false, message: MSG.unexpected };
    return { ok: true, data: await res.json() };
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return { ok: false, message: MSG.limited };
    return { ok: false, message: isOffline() ? MSG.offline : MSG.network };
  } finally {
    clearTimeout(timer);
  }
}

/** 周辺店舗検索（Overpass API） */
export async function searchNearbyStores(
  lat: number,
  lng: number,
  radiusMeters: number,
  categories: StoreCategory[],
): Promise<SearchResult<ExternalStore[]>> {
  const query = buildOverpassQuery(lat, lng, radiusMeters, categories);
  const r = await request(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: 'data=' + encodeURIComponent(query),
  });
  if (!r.ok) return r;
  try {
    return { ok: true, data: parseOverpass(r.data as never) };
  } catch {
    return { ok: false, message: MSG.unexpected };
  }
}

/** 住所・地名検索（Nominatim） */
export async function geocode(query: string): Promise<SearchResult<GeoPlace[]>> {
  const url = `${NOMINATIM_URL}?format=jsonv2&limit=10&accept-language=ja&q=${encodeURIComponent(query)}`;
  const r = await request(url, { headers: { Accept: 'application/json' } }, 15_000);
  if (!r.ok) return r;
  try {
    const arr = r.data as { display_name: string; lat: string; lon: string }[];
    return { ok: true, data: arr.map((o) => ({ displayName: o.display_name, latitude: Number(o.lat), longitude: Number(o.lon) })) };
  } catch {
    return { ok: false, message: MSG.unexpected };
  }
}
