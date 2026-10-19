import { StyleProp, ViewStyle } from 'react-native';

export type MarkerKind = 'EXTERNAL' | 'REGISTERED' | 'HAS_PLANS' | 'FAVORITE';

export const MARKER_COLOR: Record<MarkerKind, string> = {
  EXTERNAL: '#7A8A99',
  REGISTERED: '#2E7D5B',
  HAS_PLANS: '#D35400',
  FAVORITE: '#D81B60',
};

export interface MapMarker {
  key: string;
  lat: number;
  lng: number;
  title: string;
  kind: MarkerKind;
}

/** 地図の移動要求。version が変わったときだけ移動する */
export interface Camera {
  lat: number;
  lng: number;
  zoom?: number;
  version: number;
}

export interface MapProps {
  camera: Camera;
  markers: MapMarker[];
  myLocation: { lat: number; lng: number } | null;
  selectedKey: string | null;
  onMarkerPress: (key: string) => void;
  onMapPress: () => void;
  onLongPress: (lat: number, lng: number) => void;
  onMoveEnd: (lat: number, lng: number) => void;
  style?: StyleProp<ViewStyle>;
}

/** 地図ピン（SVG） */
export function pinSvg(color: string, selected: boolean): string {
  const w = selected ? 36 : 26;
  const h = Math.round(w * 1.35);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 24 32"><path d="M12 1C5.9 1 1 5.9 1 12c0 8.3 11 19 11 19s11-10.7 11-19C23 5.9 18.1 1 12 1z" fill="${color}" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="#fff"/></svg>`;
}

export const PIN_SIZE = (selected: boolean) => {
  const w = selected ? 36 : 26;
  return { w, h: Math.round(w * 1.35) };
};

export const MY_LOCATION_HTML =
  '<div style="width:18px;height:18px;border-radius:9px;background:#1E88E5;border:3px solid #fff;box-shadow:0 0 0 2px rgba(30,136,229,.35)"></div>';

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
