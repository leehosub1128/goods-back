// Native MapLibre (dev build). Not loaded in Expo Go: the native module isn't there.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Camera, CameraRef, GeoJSONSource, Layer, Map as MLMap, MapRef, Marker } from '@maplibre/maplibre-react-native';

import { emptyGraph, graphFrame, setGraph, type GraphFC } from './graphMotion';
import type { MapGraph, TownMapHandle, TownMapProps } from './types';

/** 발자취 그래프를 프레임마다 다시 계산한다. 다 내려앉으면 멈춘다. */
function useGraphFrames(g: MapGraph | undefined) {
  const state = useRef(emptyGraph());
  const [fc, setFc] = useState<GraphFC | null>(null);
  const key = JSON.stringify(g ?? null);
  useEffect(() => {
    state.current = setGraph(state.current, g, performance.now());
    let raf = 0;
    const tick = () => { const f = graphFrame(state.current, performance.now()); setFc(f.fc); if (f.active) raf = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return g ? fc : null;
}

export const TownMapNative = forwardRef<TownMapHandle, TownMapProps>(function TownMapNative(p, ref) {
  const map = useRef<MapRef>(null);
  const cam = useRef<CameraRef>(null);
  const graph = useGraphFrames(p.graph);
  const gc = p.graph?.color ?? p.trailColor;
  useImperativeHandle(ref, () => ({
    easeTo: async (o) => { const c = o.center; if (c || o.pitch != null) cam.current?.easeTo({ center: c ?? (await map.current?.getCenter()) ?? [0, 0], bearing: o.bearing, zoom: o.zoom, pitch: o.pitch, duration: o.duration ?? 500, ...(o.linear ? { easing: 'linear' as const } : {}) }); },
    project: async (ll) => { try { return (await map.current?.project(ll)) ?? null; } catch { return null; } },
    getCenter: async () => { try { return (await map.current?.getCenter()) ?? null; } catch { return null; } },
  }), []);
  return (
    <MLMap ref={map} style={StyleSheet.absoluteFill} mapStyle={p.mapStyle} dragPan={!!p.dragPan} touchPitch={false} touchRotate compass={false} logo={false}
      attributionPosition={{ bottom: p.attributionBottom, left: 10 }}
      onDidFinishLoadingMap={p.onReady} onLayout={p.onLayout}
      onRegionIsChanging={(e) => p.onMove(e.nativeEvent.center)}
      onRegionDidChange={(e) => {
        const ne = e.nativeEvent as unknown as { bearing: number; zoom?: number; center?: [number, number]; bounds?: [[number, number], [number, number]] | [number, number, number, number] };
        p.onIdle(ne.bearing);
        if (!p.onView) return;
        const z = ne.zoom ?? 15;
        let bbox: [number, number, number, number] | undefined;
        if (Array.isArray(ne.bounds) && ne.bounds.length === 4) bbox = ne.bounds as [number, number, number, number];
        else if (Array.isArray(ne.bounds) && ne.bounds.length === 2) { const [[x1, y1], [x2, y2]] = ne.bounds as [[number, number], [number, number]]; bbox = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]; }
        else if (ne.center) { const d = 360 / 2 ** z; bbox = [ne.center[0] - d, ne.center[1] - d * 0.8, ne.center[0] + d, ne.center[1] + d * 0.8]; }
        if (bbox) p.onView({ bbox, zoom: z });
      }}
      onPress={(e) => p.onPress(e.nativeEvent.lngLat)}>
      <Camera ref={cam} initialViewState={p.initialView} minZoom={p.minZoom ?? 15} maxZoom={19} />
      {(p.areas ?? []).map((a) => (
        <GeoJSONSource key={a.id} id={'area-' + a.id} data={{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...a.coords, a.coords[0]]] } }}>
          <Layer id={'area-fill-' + a.id} type="fill" paint={{ 'fill-color': a.fill }} />
          <Layer id={'area-line-' + a.id} type="line" paint={{ 'line-color': a.line, 'line-width': 1.5, ...(a.dashed ? { 'line-dasharray': [3, 2.5] } : {}) }} />
        </GeoJSONSource>
      ))}
      {p.trail.length > 1 && (
        <GeoJSONSource id="trail" data={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.trail } }}>
          <Layer id="trail-line" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': p.trailColor, 'line-width': 5, 'line-dasharray': [0.2, 2] }} />
        </GeoJSONSource>
      )}
      {graph && (
        <GeoJSONSource id="graph" data={graph as never}>
          <Layer id="g-edge" type="line" filter={['==', ['get', 'k'], 'e']} layout={{ 'line-cap': 'round' }} paint={{ 'line-color': gc, 'line-width': 1.8, 'line-opacity': 0.55 }} />
          <Layer id="g-glow" type="circle" filter={['==', ['get', 'k'], 'n']} paint={{ 'circle-radius': ['get', 'g'], 'circle-color': gc, 'circle-opacity': 0.16, 'circle-blur': 0.8 }} />
          <Layer id="g-halo" type="circle" filter={['==', ['get', 'k'], 'n']} paint={{ 'circle-radius': ['get', 'h'], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 2, 'circle-stroke-color': gc, 'circle-stroke-opacity': ['get', 'ho'] }} />
          <Layer id="g-node" type="circle" filter={['==', ['get', 'k'], 'n']} paint={{ 'circle-radius': ['get', 'r'], 'circle-color': gc, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#ffffff' }} />
        </GeoJSONSource>
      )}
      {p.markers.map((m) => (
        <Marker key={m.id} id={m.id} lngLat={m.lngLat} anchor={m.anchor ?? 'bottom'} onPress={m.onPress}>{m.children}</Marker>
      ))}
    </MLMap>
  );
});
