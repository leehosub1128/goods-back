// 발자취 그래프 모션(옵시디언 그래프 뷰처럼): 새 장소 점은 바로 앞 장소에서 튀어나와 스프링으로 제자리에 내려앉고,
// 이어진 선은 그 점에 끌려 늘어난다. 점이 붙으면 이웃 점이 살짝 끌려왔다 돌아가고, 같은 장소에 장면이 더해지면
// 점이 톡 부풀며 커진다. 엔진 두 개가 같은 계산을 쓴다: 네이티브는 이 모듈, WebView는 아래 GRAPH_JS 문자열.
// 둘을 고칠 때는 같이 고친다.
import type { LL, MapGraph } from './types';

type Node = { ll: LL; from: LL; born: number; w: number; bump: number; parent?: string; tug?: { t: number; d: LL } };
type Edge = { a: string; b: string; born: number };
export type GraphState = { key: string | null; nodes: Record<string, Node>; edges: Record<string, Edge> };
export type GraphFC = { type: 'FeatureCollection'; features: object[] };

const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(11 * t));
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, t), 3));
const TUG_MAX = 0.003; // 이웃 끌림은 300m 안쪽만큼만

/** 장면 목록(시간 순)을 발자취 그래프로: 점 = 장소(장면 수만큼 커짐),
 *  선 = 바로 앞 장면의 장소, 그리고 같은 사람이 바로 앞에 남긴 장소. 새 점은 바로 앞 장면의 장소에서 튀어나온다. */
export function footprintGraph(records: { placeId: string; lng: number; lat: number; sharedBy?: string }[], key: string, color: string, still?: boolean): MapGraph {
  const nodes: MapGraph['nodes'] = [], at = new Map<string, number>(), edges = new Map<string, [string, string]>(), lastBy = new Map<string, string>();
  const link = (a: string | undefined, b: string) => { const k = a && a !== b ? [a, b].sort().join('|') : ''; if (k && !edges.has(k)) edges.set(k, [a!, b]); };
  let prev: string | undefined;
  for (const r of records) {
    const id = String(r.placeId);
    if (!at.has(id)) { at.set(id, nodes.length); nodes.push({ id, ll: [r.lng, r.lat], weight: 0, from: prev }); }
    nodes[at.get(id)!].weight += 1;
    link(prev, id);
    if (r.sharedBy) { link(lastBy.get(r.sharedBy), id); lastBy.set(r.sharedBy, id); }
    prev = id;
  }
  return { key, color, still, nodes, edges: [...edges.values()] };
}

/** 점들이 w×h(pt) 상자 안에 다 들어오는 가운데와 확대 정도(MapLibre 512px 타일 기준). pad는 가장자리 여백(pt). */
export function fitView(lls: LL[], w: number, h: number, pad = 48, max = 16, min = 10): { center: LL; zoom: number } {
  if (!lls.length) return { center: [126.83, 37.31], zoom: 13 };
  const xs = lls.map((p) => p[0]), ys = lls.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const center: LL = [(x0 + x1) / 2, (y0 + y1) / 2];
  const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const dx = (x1 - x0) / 360, dy = (merc(y1) - merc(y0)) / (2 * Math.PI); // 세계 너비 대비 비율
  const zx = dx > 0 ? Math.log2(Math.max(1, w - pad * 2) / 512 / dx) : max;
  const zy = dy > 0 ? Math.log2(Math.max(1, h - pad * 2) / 512 / dy) : max;
  return { center, zoom: Math.max(min, Math.min(max, zx, zy)) };
}

export const emptyGraph = (): GraphState => ({ key: null, nodes: {}, edges: {} });

function nodePos(n: Node, now: number): LL {
  const s = spring((now - n.born) / 1000);
  let x = n.from[0] + (n.ll[0] - n.from[0]) * s, y = n.from[1] + (n.ll[1] - n.from[1]) * s;
  if (n.tug) { const b = (now - n.tug.t) / 1000, k = Math.exp(-5 * b) * Math.sin(12 * b) * 0.09; x += n.tug.d[0] * k; y += n.tug.d[1] * k; }
  return [x, y];
}

/** 새 그래프를 받아 상태를 갱신한다. 이미 있던 점·선은 그대로 두고 새로 생긴 것만 태어난 시각을 기록한다. */
export function setGraph(G: GraphState, g: MapGraph | undefined, now: number): GraphState {
  if (!g) return emptyGraph();
  if (g.key !== G.key) G = { key: g.key, nodes: {}, edges: {} };
  const seen = new Set<string>();
  for (const n of g.nodes) {
    seen.add(n.id);
    const o = G.nodes[n.id];
    if (!o) {
      const par = n.from ? G.nodes[n.from] : undefined;
      const born = g.still ? now - 5000 : now;
      G.nodes[n.id] = { ll: n.ll, from: par && !g.still ? nodePos(par, now) : n.ll, born, w: n.weight, bump: -1e9, parent: par ? n.from : undefined };
      if (par && !g.still) {
        let dx = n.ll[0] - par.ll[0], dy = n.ll[1] - par.ll[1];
        const d = Math.hypot(dx, dy); if (d > TUG_MAX) { dx *= TUG_MAX / d; dy *= TUG_MAX / d; }
        par.tug = { t: now, d: [dx, dy] };
      }
    } else if (n.weight !== o.w) { if (n.weight > o.w && !g.still) o.bump = now; o.w = n.weight; }
  }
  for (const id of Object.keys(G.nodes)) if (!seen.has(id)) delete G.nodes[id];
  const eSeen = new Set<string>();
  for (const [a, b] of g.edges) {
    const k = a + '|' + b; eSeen.add(k);
    if (!G.edges[k]) G.edges[k] = { a, b, born: g.still ? now - 5000 : now };
  }
  for (const k of Object.keys(G.edges)) if (!eSeen.has(k)) delete G.edges[k];
  return G;
}

/** now 시각의 한 장면. active가 false면 다 내려앉았으니 프레임을 멈춰도 된다. */
export function graphFrame(G: GraphState, now: number): { fc: GraphFC; active: boolean } {
  const features: object[] = [];
  let active = false;
  const pos: Record<string, LL> = {};
  for (const id in G.nodes) pos[id] = nodePos(G.nodes[id], now);
  for (const k in G.edges) {
    const e = G.edges[k], pa = pos[e.a], pb = pos[e.b]; if (!pa || !pb) continue;
    // 앞 장소에서 튀어나온 점과 그 앞 장소를 잇는 선은 처음부터 점에 붙어 끌려간다. 나머지 선은 뻗어 나간다.
    const dragged = G.nodes[e.b]?.parent === e.a || G.nodes[e.a]?.parent === e.b;
    const t = (now - e.born) / 450; if (t < 1) active = true;
    const s = dragged ? 1 : ease(t);
    features.push({ type: 'Feature', properties: { k: 'e' }, geometry: { type: 'LineString', coordinates: [pa, [pa[0] + (pb[0] - pa[0]) * s, pa[1] + (pb[1] - pa[1]) * s]] } });
  }
  for (const id in G.nodes) {
    const n = G.nodes[id], a = (now - n.born) / 1000, bb = (now - n.bump) / 1000;
    if (a < 1.4 || bb < 1 || (n.tug && now - n.tug.t < 1400)) active = true;
    const pop = a <= 0 ? 0 : 1 - Math.exp(-8 * a) * Math.cos(12 * a);
    const swell = bb < 1 ? 1 + 0.5 * (bb / 0.12) * Math.exp(1 - bb / 0.12) : 1;
    const r = (4.5 + 2.2 * Math.sqrt(n.w)) * pop * swell;
    const ring = Math.min(a, bb) < 1.1 ? Math.min(a, bb) / 1.1 : 1;
    features.push({ type: 'Feature', properties: { k: 'n', r: Math.max(0, r), g: Math.max(0, r) * 2.4, h: r + 26 * ease(ring), ho: 0.6 * (1 - ring) }, geometry: { type: 'Point', coordinates: pos[id] } });
  }
  return { fc: { type: 'FeatureCollection', features }, active };
}

/** WebView(MapLibre GL JS) 안에서 도는 같은 계산. window.graph(g)로 받고 레이어 'g-*'에 그린다. */
export const GRAPH_JS = `
const gSpring = (t) => t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(11 * t);
const gEase = (t) => t >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, t), 3);
let G = { key: null, nodes: {}, edges: {} }, gColor = '#60111A', gRaf = 0;
const gPos = (n, now) => { const s = gSpring((now - n.born) / 1000);
  let x = n.from[0] + (n.ll[0] - n.from[0]) * s, y = n.from[1] + (n.ll[1] - n.from[1]) * s;
  if (n.tug) { const b = (now - n.tug.t) / 1000, k = Math.exp(-5 * b) * Math.sin(12 * b) * 0.09; x += n.tug.d[0] * k; y += n.tug.d[1] * k; }
  return [x, y]; };
const gSet = (g, now) => {
  if (!g) { G = { key: null, nodes: {}, edges: {} }; return; }
  if (g.key !== G.key) G = { key: g.key, nodes: {}, edges: {} };
  const seen = {};
  for (const n of g.nodes) { seen[n.id] = 1; const o = G.nodes[n.id];
    if (!o) { const par = n.from ? G.nodes[n.from] : null;
      G.nodes[n.id] = { ll: n.ll, from: par && !g.still ? gPos(par, now) : n.ll, born: g.still ? now - 5000 : now, w: n.weight, bump: -1e9, parent: par ? n.from : null };
      if (par && !g.still) { let dx = n.ll[0] - par.ll[0], dy = n.ll[1] - par.ll[1]; const d = Math.hypot(dx, dy); if (d > 0.003) { dx *= 0.003 / d; dy *= 0.003 / d; } par.tug = { t: now, d: [dx, dy] }; }
    } else if (n.weight !== o.w) { if (n.weight > o.w && !g.still) o.bump = now; o.w = n.weight; } }
  for (const id in G.nodes) if (!seen[id]) delete G.nodes[id];
  const es = {};
  for (const [a, b] of g.edges) { const k = a + '|' + b; es[k] = 1; if (!G.edges[k]) G.edges[k] = { a, b, born: g.still ? now - 5000 : now }; }
  for (const k in G.edges) if (!es[k]) delete G.edges[k];
};
const gFrame = (now) => { const features = []; let active = false; const pos = {};
  for (const id in G.nodes) pos[id] = gPos(G.nodes[id], now);
  for (const k in G.edges) { const e = G.edges[k], pa = pos[e.a], pb = pos[e.b]; if (!pa || !pb) continue;
    const dragged = (G.nodes[e.b] && G.nodes[e.b].parent === e.a) || (G.nodes[e.a] && G.nodes[e.a].parent === e.b);
    const t = (now - e.born) / 450; if (t < 1) active = true; const s = dragged ? 1 : gEase(t);
    features.push({ type: 'Feature', properties: { k: 'e' }, geometry: { type: 'LineString', coordinates: [pa, [pa[0] + (pb[0] - pa[0]) * s, pa[1] + (pb[1] - pa[1]) * s]] } }); }
  for (const id in G.nodes) { const n = G.nodes[id], a = (now - n.born) / 1000, bb = (now - n.bump) / 1000;
    if (a < 1.4 || bb < 1 || (n.tug && now - n.tug.t < 1400)) active = true;
    const pop = a <= 0 ? 0 : 1 - Math.exp(-8 * a) * Math.cos(12 * a);
    const swell = bb < 1 ? 1 + 0.5 * (bb / 0.12) * Math.exp(1 - bb / 0.12) : 1;
    const r = (4.5 + 2.2 * Math.sqrt(n.w)) * pop * swell; const ring = Math.min(a, bb) < 1.1 ? Math.min(a, bb) / 1.1 : 1;
    features.push({ type: 'Feature', properties: { k: 'n', r: Math.max(0, r), g: Math.max(0, r) * 2.4, h: r + 26 * gEase(ring), ho: 0.6 * (1 - ring) }, geometry: { type: 'Point', coordinates: pos[id] } }); }
  return { fc: { type: 'FeatureCollection', features }, active }; };
const addGraph = () => {
  if (map.getSource('graph')) { for (const l of ['g-glow', 'g-node', 'g-halo']) map.setPaintProperty(l, l === 'g-halo' ? 'circle-stroke-color' : 'circle-color', gColor); map.setPaintProperty('g-edge', 'line-color', gColor); return; }
  map.addSource('graph', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'g-edge', type: 'line', source: 'graph', filter: ['==', ['get', 'k'], 'e'], layout: { 'line-cap': 'round' }, paint: { 'line-color': gColor, 'line-width': 1.8, 'line-opacity': 0.55 } });
  map.addLayer({ id: 'g-glow', type: 'circle', source: 'graph', filter: ['==', ['get', 'k'], 'n'], paint: { 'circle-radius': ['get', 'g'], 'circle-color': gColor, 'circle-opacity': 0.16, 'circle-blur': 0.8 } });
  map.addLayer({ id: 'g-halo', type: 'circle', source: 'graph', filter: ['==', ['get', 'k'], 'n'], paint: { 'circle-radius': ['get', 'h'], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 2, 'circle-stroke-color': gColor, 'circle-stroke-opacity': ['get', 'ho'] } });
  map.addLayer({ id: 'g-node', type: 'circle', source: 'graph', filter: ['==', ['get', 'k'], 'n'], paint: { 'circle-radius': ['get', 'r'], 'circle-color': gColor, 'circle-stroke-width': 1.5, 'circle-stroke-color': '#ffffff' } });
};
const gTick = () => { gRaf = 0; if (!map.getSource('graph')) return; const f = gFrame(performance.now()); map.getSource('graph').setData(f.fc); if (f.active) gRaf = requestAnimationFrame(gTick); };
const gKick = () => { if (!gRaf) gRaf = requestAnimationFrame(gTick); };
window.graph = (g) => { gSet(g, performance.now()); if (g) gColor = g.color; const go = () => { addGraph(); gKick(); }; if (map.isStyleLoaded()) go(); else map.once('idle', go); };
map.on('style.load', () => { addGraph(); gKick(); });
`;
