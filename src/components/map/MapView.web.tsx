import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { ATTRIBUTION, MapProps, MARKER_COLOR, MY_LOCATION_HTML, PIN_SIZE, pinSvg, TILE_URL } from './types';

/**
 * Web版の地図：Leaflet ＋ OpenStreetMap タイル
 * 地図データ © OpenStreetMap contributors
 */
export default function MapView(props: MapProps) {
  const el = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const cameraVersion = useRef(-1);
  const cb = useRef(props);
  cb.current = props;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([props.camera.lat, props.camera.lng], props.camera.zoom ?? 15);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', () => cb.current.onMapPress());
    // 長押し（スマホ）・右クリック（PC）でその地点に店舗を登録
    m.on('contextmenu', (e: L.LeafletMouseEvent) => cb.current.onLongPress(e.latlng.lat, e.latlng.lng));
    m.on('moveend', () => {
      const c = m.getCenter();
      cb.current.onMoveEnd(c.lat, c.lng);
    });
    map.current = m;
    cameraVersion.current = props.camera.version;
    // コンテナの大きさが確定してから再計算
    setTimeout(() => m.invalidateSize(), 50);
    return () => {
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || cameraVersion.current === props.camera.version) return;
    cameraVersion.current = props.camera.version;
    m.setView([props.camera.lat, props.camera.lng], props.camera.zoom ?? m.getZoom());
  }, [props.camera]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    if (props.myLocation) {
      L.marker([props.myLocation.lat, props.myLocation.lng], {
        icon: L.divIcon({ html: MY_LOCATION_HTML, className: '', iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false,
        keyboard: false,
      }).addTo(g);
    }
    // 選択中のピンを最前面にする
    const sorted = [...props.markers].sort((a, b) => Number(a.key === props.selectedKey) - Number(b.key === props.selectedKey));
    sorted.forEach((mk) => {
      const sel = mk.key === props.selectedKey;
      const { w, h } = PIN_SIZE(sel);
      const marker = L.marker([mk.lat, mk.lng], {
        icon: L.divIcon({ html: pinSvg(MARKER_COLOR[mk.kind], sel), className: '', iconSize: [w, h], iconAnchor: [w / 2, h] }),
        title: mk.title,
        alt: mk.title,
        zIndexOffset: sel ? 1000 : 0,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        cb.current.onMarkerPress(mk.key);
      });
      marker.addTo(g);
    });
  }, [props.markers, props.myLocation, props.selectedKey]);

  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, props.style]}>
      <div ref={el} style={{ position: 'absolute', inset: 0 }} data-testid="map" />
    </View>
  );
}
