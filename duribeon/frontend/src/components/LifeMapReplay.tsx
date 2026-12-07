// 타임라인 지도 보기: 장면을 관찰한 해 순서로 지도 위에 다시 그린다.
// 연도가 한 해씩 흘러가다가 그 해의 장면을 만나면, 발자취 그래프 점이 앞 장소에서 튀어나와 내려앉고 사진 핀이 뒤따른다.
// 아래 연도 막대로 멈추거나 다시 보거나, 원하는 해로 건너갈 수 있다.
// 위의 켜고 끄는 칩으로 무엇을 볼지 고른다: 발자취 선·사진 핀, 공공 장소·커스텀(주민이 만든) 장소의 장면, 아직 기록 없는 장소.
import { router } from 'expo-router';
import { Check, Pause, Play, RotateCcw } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, useReducedMotion, ZoomIn } from 'react-native-reanimated';

import { GroupPin } from '@/components/GroupPin';
import { TimelineReportCard } from '@/components/TimelineReportCard';
import { TownMap } from '@/components/map/TownMap';
import { fitView, footprintGraph } from '@/components/map/graphMotion';
import { townStyle } from '@/components/map/style';
import type { LL, MapMarker } from '@/components/map/types';
import type { LifeRecord } from '@/data/repo';
import type { PlaceSummary } from '@/data/types';
import { C, LAYOUT, R, T } from '@/theme';

const YEAR_MS = 110; // 장면 없는 해가 흘러가는 빠르기
const SCENE_MS = 520; // 장면 하나가 내려앉는 시간

type Placed = LifeRecord & { lat: number; lng: number; sharedBy: string };

type Layer = 'trail' | 'pins' | 'public' | 'custom' | 'empty';
const LAYERS: { key: Layer; label: string }[] = [
  { key: 'trail', label: '발자취 선' },
  { key: 'pins', label: '사진 핀' },
  { key: 'public', label: '공공 장소' },
  { key: 'custom', label: '커스텀 장소' },
  { key: 'empty', label: '기록 없는 장소' },
];
/** 공공데이터(공원·관광지…)에서 온 장소인지. 주민이 직접 만든 장소는 종류가 없다. */
const isPublic = (p?: PlaceSummary) => !!p?.kind;

export function LifeMapReplay({ entries, places, color = C.wine, jump }: {
  entries: LifeRecord[]; // 관찰한 해 순서(오래된 것부터)
  places: PlaceSummary[]; // 좌표와 종류를 알려 줄 장소 목록
  color?: string;
  jump?: { year: number; n: number }; // 옆 패널에서 고른 해로 건너간다
}) {
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const H = 420;
  const [on, setOn] = useState<Record<Layer, boolean>>({ trail: true, pins: true, public: true, custom: true, empty: false });
  const flip = (k: Layer) => setOn((o) => ({ ...o, [k]: !o[k] }));
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const recs = useMemo<Placed[]>(() => entries
    .filter((r) => { const p = byId.get(r.placeId); return !!p && (isPublic(p) ? on.public : on.custom); })
    .map((r) => ({ ...r, lng: byId.get(r.placeId)!.lng, lat: byId.get(r.placeId)!.lat, sharedBy: r.authorNick }))
    .sort((a, b) => a.observedYear - b.observedYear || (a.observedOn ?? '').localeCompare(b.observedOn ?? '')), [entries, byId, on.public, on.custom]);
  const first = recs[0]?.observedYear ?? new Date().getFullYear();
  const last = recs[recs.length - 1]?.observedYear ?? first;
  // 처음 펼칠 때의 시야: 장면이 있는 모든 장소에 맞춘다(필터를 바꿔도 지도는 그대로 둔다)
  const view = useMemo(() => fitView(entries.filter((r) => byId.has(r.placeId)).map((r) => [byId.get(r.placeId)!.lng, byId.get(r.placeId)!.lat] as LL), width - LAYOUT.side * 2, H, 48, 16, 10), [entries, byId, width]);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState(0); // 처음부터 다시 그릴 때마다 바뀐다
  const [shown, setShown] = useState(0); // 지도에 내려앉은 장면 수
  const [year, setYear] = useState(first);

  // 한 해씩 흘러가다가 그 해의 장면을 하나씩 내려놓는다
  useEffect(() => {
    if (!ready || !playing) return;
    if (shown >= recs.length) { setPlaying(false); return; }
    const next = recs[shown];
    const t = year < next.observedYear
      ? setTimeout(() => setYear((y) => y + 1), YEAR_MS)
      : setTimeout(() => setShown((n) => n + 1), SCENE_MS);
    return () => clearTimeout(t);
  }, [ready, playing, shown, year, recs]);

  const restart = () => { setRun((x) => x + 1); setShown(0); setYear(first); setPlaying(true); };
  const goYear = (y: number) => { setPlaying(false); setYear(y); setShown(recs.filter((r) => r.observedYear <= y).length); };
  useEffect(() => { if (jump) goYear(jump.year); }, [jump?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  // 볼 장면이 바뀌면(장소 필터) 처음부터 다시 그린다. 동네/나를 바꾸면 화면이 통째로 새로 뜬다(key).
  useEffect(() => { restart(); }, [recs]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = recs.slice(0, shown);
  const newest = visible[visible.length - 1];
  const graph = useMemo(() => footprintGraph(visible, `life-${run}`, color, still), [visible, run, color, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const spots = useMemo(() => {
    const m = new Map<string, Placed[]>();
    visible.forEach((r) => m.set(r.placeId, [...(m.get(r.placeId) ?? []), r]));
    return [...m.values()];
  }, [visible]);
  const pins: MapMarker[] = !on.pins ? [] : spots.map((rs) => ({
    id: `${run}-${rs[0].placeId}`, lngLat: [rs[0].lng, rs[0].lat],
    onPress: () => router.push({ pathname: '/lifeline/[id]', params: { id: rs[0].placeId, name: rs[0].placeName } }),
    children: (
      <Animated.View entering={ZoomIn.delay(420).springify().damping(9).reduceMotion(ReduceMotion.System)}>
        <GroupPin photo={[...rs].reverse().find((r) => r.photo)?.photo} count={rs.length} color={color} on={playing && rs.includes(newest!)} />
      </Animated.View>
    ),
  }));

  // 아직 기록 없는 장소: 시야 가운데에서 가까운 순으로 60곳까지 작은 점으로
  const empties: MapMarker[] = useMemo(() => {
    if (!on.empty) return [];
    const has = new Set(entries.map((r) => r.placeId));
    const d = (p: PlaceSummary) => (p.lng - view.center[0]) ** 2 + (p.lat - view.center[1]) ** 2;
    return places.filter((p) => !has.has(p.id) && (isPublic(p) ? on.public : on.custom)).sort((a, b) => d(a) - d(b)).slice(0, 60)
      .map((p) => ({ id: `empty-${p.id}`, lngLat: [p.lng, p.lat], anchor: 'center' as const,
        onPress: () => router.push({ pathname: '/lifeline/[id]', params: { id: p.id, name: p.name } }),
        children: <Animated.View entering={FadeIn} accessibilityLabel={`${p.name}, 아직 기록 없음`} style={[st.empty, isPublic(p) ? { borderColor: color } : { borderColor: C.wine, backgroundColor: C.lime }]} /> }));
  }, [on.empty, on.public, on.custom, entries, places, view.center, color]);
  const markers = [...empties, ...pins];

  const done = shown >= recs.length;
  const reportIds = useMemo(() => recs.map((r) => r.id), [recs]);
  const span = Math.max(1, last - first);
  const years = useMemo(() => [...new Set(recs.map((r) => r.observedYear))], [recs]);

  return (
    <View style={{ gap: 12 }}>
      {/* 무엇을 볼지: 켜고 끄는 칩 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
        {LAYERS.map((l) => (
          <Pressable key={l.key} onPress={() => flip(l.key)} accessibilityRole="switch" accessibilityState={{ checked: on[l.key] }} accessibilityLabel={l.label}
            style={[st.chip, on[l.key] ? { backgroundColor: color, borderColor: color } : null]}>
            {on[l.key] && <Check size={13} color="#fff" strokeWidth={3} />}
            <Text style={[T.tag, { fontSize: 13, color: on[l.key] ? '#fff' : C.ink }]}>{l.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {/* 지금 흐르는 해와 막 내려앉은 장면: 지도 위 핀을 가리지 않게 지도 바깥 위에 둔다 */}
      <View style={st.clock}>
        <Text style={st.year} accessibilityLiveRegion="polite">{year}</Text>
        {done ? (
          <Animated.Text entering={FadeIn} style={[T.tag, { color: C.inkSub, fontSize: 13 }]}>장소 {spots.length}곳 · 장면 {recs.length}개</Animated.Text>
        ) : newest && newest.observedYear === year ? (
          <Animated.View key={newest.id} entering={FadeInDown.duration(260)} style={[st.scene, { backgroundColor: color }]}>
            <Text style={[T.tag, { color: '#fff' }]} numberOfLines={1}>{newest.placeName} · {newest.authorNick}</Text>
          </Animated.View>
        ) : null}
      </View>
      <View style={[st.box, { height: H }]}>
        <TownMap mapStyle={townStyle} initialView={{ center: view.center, zoom: view.zoom, pitch: 0, bearing: 0 }}
          trail={[]} trailColor={color} graph={on.trail ? graph : undefined} markers={markers} dragPan minZoom={10} attributionBottom={8}
          onReady={() => setReady(true)} onPress={() => {}} onMove={() => {}} onIdle={() => {}} />
        {!recs.length && (
          <View style={st.none} pointerEvents="none"><Text style={[T.tag, { color: C.inkSub, fontSize: 13 }]}>{!on.public && !on.custom ? '공공 장소나 커스텀 장소를 켜 주세요' : '이 장소들에는 아직 장면이 없어요'}</Text></View>
        )}
      </View>

      {/* 재생 · 연도 막대 */}
      <View style={st.controls}>
        <Pressable onPress={() => (done ? restart() : setPlaying((p) => !p))} accessibilityRole="button"
          accessibilityLabel={done ? '처음부터 다시 그리기' : playing ? '멈추기' : '이어서 그리기'} style={[st.play, { backgroundColor: color }]}>
          {done ? <RotateCcw size={18} color="#fff" /> : playing ? <Pause size={18} color="#fff" fill="#fff" /> : <Play size={18} color={C.lime} fill={C.lime} />}
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={st.track}>
            <View style={[st.fill, { width: `${((year - first) / span) * 100}%`, backgroundColor: color }]} />
            {years.map((y) => (
              <Pressable key={y} onPress={() => goYear(y)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${y}년으로`}
                style={[st.tick, { left: `${((y - first) / span) * 100}%`, borderColor: color, backgroundColor: y <= year ? color : '#fff' }]} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[T.tag, { color: C.inkSub }]}>{first}</Text>
            <Text style={[T.tag, { color: C.inkSub }]}>장면 {shown}/{recs.length}</Text>
            <Text style={[T.tag, { color: C.inkSub }]}>{last}</Text>
          </View>
        </View>
      </View>
      {done && <Animated.Text entering={FadeIn} style={[T.meta, { paddingHorizontal: LAYOUT.side }]}>핀을 누르면 그 자리의 시간을 볼 수 있어요.</Animated.Text>}

      {/* 지도에 그린 장면(필터 반영)을 AI가 정리한 리포트 */}
      <View style={{ marginTop: 8 }}>
        <TimelineReportCard ids={reportIds} color={color} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { marginHorizontal: LAYOUT.side, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F3ECE3' },
  chips: { gap: 8, paddingHorizontal: LAYOUT.side },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 13, borderRadius: R.pill, borderWidth: 1, borderColor: 'rgba(96,17,26,0.14)', backgroundColor: C.wineTint },
  empty: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: '#fff' },
  none: { position: 'absolute', alignSelf: 'center', top: 16, height: 32, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.92)', justifyContent: 'center' },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: LAYOUT.side, minHeight: 44 },
  year: { fontFamily: 'Pretendard-Bold', fontSize: 40, lineHeight: 44, letterSpacing: -1.5, color: C.ink, fontVariant: ['tabular-nums'] },
  scene: { flexShrink: 1, height: 28, paddingHorizontal: 12, borderRadius: R.pill, justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: LAYOUT.side },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(96,17,26,0.10)', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, height: 6, borderRadius: 3 },
  tick: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2, marginLeft: -6 },
});
