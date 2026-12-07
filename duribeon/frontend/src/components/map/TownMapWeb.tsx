// Expo Go engine: the same 3D town (OpenFreeMap tiles, our townStyle, fill-extrusion buildings) drawn by MapLibre GL JS
// inside a WebView, so no native module is needed. Markers stay React Native views laid over the WebView at the screen
// points the map reports on every frame; taps on the map come back as lng/lat.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MapFrame, type MapFrameHandle } from './MapFrame';

import { GRAPH_JS } from './graphMotion';
import type { LL, TownMapHandle, TownMapProps } from './types';

const html = (style: unknown, view: TownMapProps['initialView'], pan: boolean, minZoom: number, attrBottom: number) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css">
<script src="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js"></script>
<style>html,body,#m{margin:0;height:100%;background:transparent}.maplibregl-ctrl-attrib{font-size:9px}.maplibregl-ctrl-bottom-left,.maplibregl-ctrl-bottom-right{bottom:${attrBottom}px}.maplibregl-ctrl-bottom-right{right:auto;left:0}</style></head>
<body><div id="m"></div><script>
const post = (o) => {
  const message = JSON.stringify(o);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
  else window.parent.postMessage(message, '*');
};
let markers = {}; let trail = []; let trailColor = '#60111A'; let raf = 0;
const map = new maplibregl.Map({ container: 'm', style: ${JSON.stringify(style)}, center: ${JSON.stringify(view.center)}, zoom: ${view.zoom},
  pitch: ${view.pitch}, bearing: ${view.bearing}, minZoom: ${minZoom}, maxZoom: 19, maxPitch: 70, attributionControl: { compact: true },
  dragPan: ${pan}, dragRotate: true, pitchWithRotate: false, keyboard: false, localIdeographFontFamily: "'Apple SD Gothic Neo','Noto Sans KR',sans-serif" });
map.touchPitch.disable();
const addTrail = () => {
  const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: trail.length > 1 ? trail : [] } };
  if (map.getSource('trail')) { map.getSource('trail').setData(data); map.setPaintProperty('trail-line', 'line-color', trailColor); return; }
  map.addSource('trail', { type: 'geojson', data });
  map.addLayer({ id: 'trail-line', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': trailColor, 'line-width': 5, 'line-dasharray': [0.2, 2] } });
};
const send = () => { raf = 0; const pts = {}; for (const id in markers) { const p = map.project(markers[id]); pts[id] = [p.x, p.y]; }
  const c = map.getCenter(); post({ t: 'pos', pts, center: [c.lng, c.lat] }); };
const queue = () => { if (!raf) raf = requestAnimationFrame(send); };
let areas = [];
const addAreas = () => { for (const a of areas) {
  const data = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...a.coords, a.coords[0]]] } };
  if (map.getSource('area-' + a.id)) { map.getSource('area-' + a.id).setData(data); continue; }
  map.addSource('area-' + a.id, { type: 'geojson', data });
  map.addLayer({ id: 'area-fill-' + a.id, type: 'fill', source: 'area-' + a.id, paint: { 'fill-color': a.fill } });
  const line = { 'line-color': a.line, 'line-width': 1.5 }; if (a.dashed) line['line-dasharray'] = [3, 2.5];
  map.addLayer({ id: 'area-line-' + a.id, type: 'line', source: 'area-' + a.id, paint: line });
} };
map.on('style.load', () => { addTrail(); addAreas(); });
${GRAPH_JS}
map.on('load', () => { post({ t: 'ready' }); queue(); view(); });
map.on('move', () => { queue(); const c = map.getCenter(); post({ t: 'move', center: [c.lng, c.lat] }); });
const view = () => { const b = map.getBounds(); post({ t: 'view', bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: map.getZoom() }); };
map.on('moveend', () => { send(); post({ t: 'idle', bearing: map.getBearing() }); view(); });
map.on('click', (e) => post({ t: 'press', ll: [e.lngLat.lng, e.lngLat.lat] }));
window.cmd = (c) => {
  if (c.t === 'areas') { areas = c.areas; if (map.isStyleLoaded()) addAreas(); else map.once('idle', addAreas); }
  if (c.t === 'ease') {
    // easing에 undefined를 넘기면 기본 곡선을 덮어써 애니메이션이 오류로 멈춘다. 필요할 때만 넣는다.
    const o = { center: c.center ?? map.getCenter(), bearing: c.bearing ?? map.getBearing(), zoom: c.zoom ?? map.getZoom(), pitch: c.pitch ?? map.getPitch(), duration: c.duration ?? 500 };
    if (c.linear) o.easing = (t) => t;
    if (o.duration === 0) map.jumpTo(o); else map.easeTo(o);
  }
  if (c.t === 'markers') { markers = c.markers; queue(); }
  if (c.t === 'trail') { trail = c.trail; trailColor = c.color; if (map.isStyleLoaded()) addTrail(); else map.once('idle', addTrail); }
  if (c.t === 'graph') window.graph(c.graph);
  if (c.t === 'style') map.setStyle(c.style);
  if (c.t === 'project') { const p = map.project(c.ll); post({ t: 'reply', id: c.id, v: [p.x, p.y] }); }
  if (c.t === 'center') { const m = map.getCenter(); post({ t: 'reply', id: c.id, v: [m.lng, m.lat] }); }
};
if (window.parent !== window) {
  window.addEventListener('message', e => {
    if (e.source === window.parent && e.data && typeof e.data === 'object') window.cmd(e.data);
  });
}
// 앱(react-native-webview)은 문자열로 보낸다. Android는 document, iOS는 window로 받는다.
const onNativeCmd = (e) => { if (typeof e.data !== 'string') return; try { const c = JSON.parse(e.data); if (c && c.t) window.cmd(c); } catch (err) {} };
window.addEventListener('message', onNativeCmd);
document.addEventListener('message', onNativeCmd);
</script></body></html>`;

export const TownMapWeb = forwardRef<TownMapHandle, TownMapProps>(function TownMapWeb(p, ref) {
  const web = useRef<MapFrameHandle>(null);
  const [pts, setPts] = useState<Record<string, [number, number]>>({});
  const waits = useRef(new Map<number, (v: unknown) => void>());
  const seq = useRef(0);
  // The page is built once; later style / marker / trail changes are sent as commands.
  const [source] = useState(() => ({ html: html(p.mapStyle, p.initialView, !!p.dragPan, p.minZoom ?? 15, p.attributionBottom), baseUrl: 'https://map.example.invalid/' }));
  const run = (c: object) => web.current?.send(c);
  const ask = <T,>(c: object) => new Promise<T | null>((res) => {
    const id = ++seq.current; waits.current.set(id, res as (v: unknown) => void); run({ ...c, id });
    setTimeout(() => { if (waits.current.delete(id)) res(null); }, 1500);
  });
  useImperativeHandle(ref, () => ({
    easeTo: (o) => run({ t: 'ease', center: o.center, bearing: o.bearing, zoom: o.zoom, pitch: o.pitch, duration: o.duration, linear: o.linear }),
    project: (ll) => ask<[number, number]>({ t: 'project', ll }),
    getCenter: () => ask<LL>({ t: 'center' }),
  }));

  const markerPos = useMemo(() => Object.fromEntries(p.markers.map((m) => [m.id, m.lngLat])), [p.markers]);
  const markerKey = JSON.stringify(markerPos);
  const trailKey = JSON.stringify([p.trail, p.trailColor]);
  const [ready, setReady] = useState(false);
  // Night/day: send the new style once the page is up.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (ready) run({ t: 'style', style: p.mapStyle }); }, [p.mapStyle]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) run({ t: 'markers', markers: JSON.parse(markerKey) }); }, [ready, markerKey]);
  useEffect(() => { if (ready) run({ t: 'trail', trail: p.trail, color: p.trailColor }); }, [ready, trailKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const graphKey = JSON.stringify(p.graph ?? null);
  useEffect(() => { if (ready) run({ t: 'graph', graph: JSON.parse(graphKey) }); }, [ready, graphKey]);
  const areaKey = JSON.stringify(p.areas ?? []);
  useEffect(() => { if (ready) run({ t: 'areas', areas: JSON.parse(areaKey) }); }, [ready, areaKey]);

  const onMessage = (message: string) => {
    const m = JSON.parse(message);
    if (m.t === 'ready') { setReady(true); p.onReady(); }
    else if (m.t === 'pos') setPts(m.pts);
    else if (m.t === 'move') p.onMove(m.center);
    else if (m.t === 'idle') p.onIdle(m.bearing);
    else if (m.t === 'view') p.onView?.({ bbox: m.bbox, zoom: m.zoom });
    else if (m.t === 'press') p.onPress(m.ll);
    else if (m.t === 'reply') { const f = waits.current.get(m.id); if (f) { waits.current.delete(m.id); f(m.v); } }
  };

  return (
    <View style={StyleSheet.absoluteFill} onLayout={p.onLayout}>
      <MapFrame ref={web} source={source} onMessage={onMessage} />
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {p.markers.map((m) => {
          const q = pts[m.id]; if (!q) return null;
          return (
            <Pressable key={m.id} onPress={m.onPress}
              style={{ position: 'absolute', left: q[0], top: q[1], transform: [{ translateX: '-50%' }, { translateY: m.anchor === 'center' ? '-50%' : '-100%' }] }}>
              {m.children}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});
