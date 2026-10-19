import React, { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { ATTRIBUTION, MapProps, MARKER_COLOR, MY_LOCATION_HTML, PIN_SIZE, pinSvg, TILE_URL } from './types';

/**
 * iOS / Android 版の地図：WebView 内で Leaflet ＋ OpenStreetMap タイルを表示する。
 * （Google Maps の API キーが不要。地図データ © OpenStreetMap contributors）
 */
const LEAFLET_VERSION = '1.9.4';

function html(lat: number, lng: number, zoom: number) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;width:100%}</style></head><body><div id="m"></div><script>
var post=function(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))};
var map=L.map('m').setView([${lat},${lng}],${zoom});
L.tileLayer('${TILE_URL}',{maxZoom:19,attribution:'${ATTRIBUTION.replace(/'/g, "\\'")}'}).addTo(map);
var g=L.layerGroup().addTo(map);
map.on('click',function(){post({t:'tap'})});
map.on('contextmenu',function(e){post({t:'long',lat:e.latlng.lat,lng:e.latlng.lng})});
map.on('moveend',function(){var c=map.getCenter();post({t:'move',lat:c.lat,lng:c.lng})});
window.setData=function(d){g.clearLayers();
 if(d.me){L.marker([d.me.lat,d.me.lng],{icon:L.divIcon({html:d.meHtml,className:'',iconSize:[18,18],iconAnchor:[9,9]}),interactive:false}).addTo(g)}
 d.markers.forEach(function(k){var mk=L.marker([k.lat,k.lng],{icon:L.divIcon({html:k.html,className:'',iconSize:[k.w,k.h],iconAnchor:[k.w/2,k.h]}),zIndexOffset:k.sel?1000:0});
  mk.on('click',function(e){L.DomEvent.stopPropagation(e);post({t:'marker',key:k.key})});mk.addTo(g)})};
window.setView=function(lat,lng,z){map.setView([lat,lng],z==null?map.getZoom():z)};
post({t:'ready'});
</script></body></html>`;
}

export default function MapView(props: MapProps) {
  const ref = useRef<WebView>(null);
  const ready = useRef(false);
  const cameraVersion = useRef(props.camera.version);
  const cb = useRef(props);
  cb.current = props;
  // 初期HTMLは一度だけ作る（再生成すると地図がリセットされるため）
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const source = useMemo(() => ({ html: html(props.camera.lat, props.camera.lng, props.camera.zoom ?? 15) }), []);

  const pushData = () => {
    if (!ready.current) return;
    const p = cb.current;
    const markers = p.markers.map((m) => {
      const sel = m.key === p.selectedKey;
      const { w, h } = PIN_SIZE(sel);
      return { key: m.key, lat: m.lat, lng: m.lng, w, h, sel, html: pinSvg(MARKER_COLOR[m.kind], sel) };
    });
    ref.current?.injectJavaScript(`window.setData(${JSON.stringify({ markers, me: p.myLocation, meHtml: MY_LOCATION_HTML })});true;`);
  };

  useEffect(pushData, [props.markers, props.myLocation, props.selectedKey]);

  useEffect(() => {
    if (!ready.current || cameraVersion.current === props.camera.version) return;
    cameraVersion.current = props.camera.version;
    ref.current?.injectJavaScript(`window.setView(${props.camera.lat},${props.camera.lng},${props.camera.zoom ?? 'null'});true;`);
  }, [props.camera]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      const p = cb.current;
      if (m.t === 'ready') {
        ready.current = true;
        pushData();
        if (cameraVersion.current !== p.camera.version) {
          cameraVersion.current = p.camera.version;
          ref.current?.injectJavaScript(`window.setView(${p.camera.lat},${p.camera.lng},${p.camera.zoom ?? 'null'});true;`);
        }
      } else if (m.t === 'marker') p.onMarkerPress(m.key);
      else if (m.t === 'tap') p.onMapPress();
      else if (m.t === 'long') p.onLongPress(m.lat, m.lng);
      else if (m.t === 'move') p.onMoveEnd(m.lat, m.lng);
    } catch {
      // 無視
    }
  };

  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, props.style]}>
      <WebView ref={ref} source={source} onMessage={onMessage} originWhitelist={['*']} javaScriptEnabled style={{ flex: 1 }} />
    </View>
  );
}
