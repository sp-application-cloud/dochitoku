import * as Location from 'expo-location';

/**
 * 現在地の取得。位置情報は店舗検索に必要なときだけ使う（仕様書 24）。
 * 許可されなくてもアプリは使える（ERR-04）。
 */
export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getPermission(): Promise<PermissionState> {
  try {
    const r = await Location.getForegroundPermissionsAsync();
    return r.granted ? 'granted' : r.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestPermission(): Promise<PermissionState> {
  try {
    const r = await Location.requestForegroundPermissionsAsync();
    return r.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/** 現在地（取得できなければ null） */
export async function currentPosition(timeoutMs = 15_000): Promise<{ lat: number; lng: number } | null> {
  try {
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (pos) return { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    return last ? { lat: last.coords.latitude, lng: last.coords.longitude } : null;
  } catch {
    return null;
  }
}
