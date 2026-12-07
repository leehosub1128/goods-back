// 3D 동네 지도 스타일: MapLibre + OpenFreeMap 벡터 타일(OSM 데이터, API 키 없음).
// 디자인 규칙: 무광 클레이 3D 동네. 크림 바닥, 따뜻한 흰 건물, 세이지·주황 나무, 흰 길, 부드러운 빛. 노란 도로선 금지.
import type { StyleSpecification } from '@maplibre/maplibre-react-native';

const SRC = 'omt';
const name = ['coalesce', ['get', 'name:ko'], ['get', 'name']];
const DAY = {
  bg: '#F3ECE3', res: '#EFE6DA', sage: '#C9D6B4', sageDeep: '#B5C79C', orange: '#E8C9A2', water: '#C9DCE3',
  road: '#FFFFFF', roadMajor: '#FFFBF5', casing: '#E5D9CA', bTop: '#FFFCF7', bSide: '#EADCCB', text: '#7A5B5E', halo: '#FBF4EE',
};

// 밤 산책(캔버스 8): 남색 바닥, 따뜻하게 불 켜진 큰길, 어두운 건물.
const NIGHT = {
  bg: '#0C1220', res: '#111827', sage: '#16251F', sageDeep: '#13201B', orange: '#1C2330', water: '#0A1A2A',
  road: '#2A3142', roadMajor: '#8A7344', casing: '#0A0E18', bTop: '#2B3244', bSide: '#1A2030', text: '#B7B4C3', halo: '#0C1220',
};

/** 낮·밤 동네 지도 스타일 */
export const makeTownStyle = (night = false): StyleSpecification => build(night ? NIGHT : DAY, night);

const build = (c: typeof DAY, night: boolean) => ({
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { [SRC]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap · OpenFreeMap' } },
  light: { anchor: 'viewport', color: night ? '#C9B8FF' : '#FFF4E2', intensity: night ? 0.25 : 0.2, position: [1.4, 210, 35] },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': c.bg } },
    { id: 'res', type: 'fill', source: SRC, 'source-layer': 'landuse', filter: ['==', ['get', 'class'], 'residential'], paint: { 'fill-color': c.res } },
    { id: 'grass', type: 'fill', source: SRC, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'grass'], paint: { 'fill-color': c.sage } },
    { id: 'wood', type: 'fill', source: SRC, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': c.sageDeep } },
    { id: 'park', type: 'fill', source: SRC, 'source-layer': 'park', paint: { 'fill-color': c.sage } },
    { id: 'pitch', type: 'fill', source: SRC, 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['school', 'pitch', 'playground'], true, false], paint: { 'fill-color': c.orange, 'fill-opacity': 0.55 } },
    { id: 'water', type: 'fill', source: SRC, 'source-layer': 'water', paint: { 'fill-color': c.water } },
    { id: 'road-casing', type: 'line', source: SRC, 'source-layer': 'transportation',
      filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.casing, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 2, 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 30, ['secondary', 'tertiary'], 24, 14]] } },
    { id: 'road', type: 'line', source: SRC, 'source-layer': 'transportation',
      filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['match', ['get', 'class'], ['minor', 'service'], c.road, c.roadMajor], 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 1, 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 26, ['secondary', 'tertiary'], 20, 11]] } },
    { id: 'path', type: 'line', source: SRC, 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'path'],
      paint: { 'line-color': c.casing, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1, 18, 3], 'line-dasharray': [2, 1.5] } },
    { id: 'buildings', type: 'fill-extrusion', source: SRC, 'source-layer': 'building', minzoom: 14, filter: ['!', ['has', 'hide_3d']],
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, c.bSide, 40, c.bTop],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_height'], 8]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.97,
        'fill-extrusion-vertical-gradient': true,
      } },
    { id: 'places', type: 'symbol', source: SRC, 'source-layer': 'place', filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false],
      layout: { 'text-field': name as never, 'text-font': ['Noto Sans Regular'], 'text-size': 13 },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } },
  ],
}) as StyleSpecification;

export const townStyle = makeTownStyle(false);
