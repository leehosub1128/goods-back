// One interface for the home 3D map, two engines: native MapLibre (dev build) and MapLibre GL JS in a WebView (Expo Go).
import type { ReactElement } from 'react';
import type { StyleSpecification } from '@maplibre/maplibre-react-native';

export type LL = [number, number];
export type MapArea = { id: string; coords: LL[]; fill: string; line: string; dashed?: boolean };
/** 발자취 그래프: 점(장소)은 나타난 순서대로, from은 그 점이 튀어나올 앞 장소. still이면 움직임 없이 바로 그린다. */
export type MapGraph = { key: string; color: string; still?: boolean; nodes: { id: string; ll: LL; weight: number; from?: string }[]; edges: [string, string][] };
export type MapMarker = { id: string; lngLat: LL; anchor?: 'bottom' | 'center'; onPress?: () => void; children: ReactElement };
export type TownMapHandle = {
  easeTo: (o: { center?: LL; bearing?: number; zoom?: number; pitch?: number; duration?: number; linear?: boolean }) => void;
  project: (ll: LL) => Promise<[number, number] | null>;
  getCenter: () => Promise<LL | null>;
};
export type TownMapProps = {
  mapStyle: StyleSpecification;
  initialView: { center: LL; zoom: number; pitch: number; bearing: number };
  trail: LL[];
  trailColor: string;
  graph?: MapGraph;
  markers: MapMarker[];
  areas?: MapArea[];
  dragPan?: boolean;
  minZoom?: number;
  attributionBottom: number;
  onReady: () => void;
  onPress: (ll: LL) => void;
  onMove: (center: LL) => void;
  onIdle: (bearing: number) => void;
  /** 지도가 멈출 때 보이는 범위(BBOX: 서·남·동·북)와 줌. 화면 범위 장소만 불러오는 데 쓴다. */
  onView?: (v: { bbox: [number, number, number, number]; zoom: number }) => void;
  onLayout?: () => void;
};
