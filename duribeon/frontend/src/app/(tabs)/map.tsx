import { KeyboardScreen } from '@/components/KeyboardScreen';
// 홈 지도: 내 동네를 중심으로, 지금 화면 범위의 장소를 종류별 색·아이콘 핀으로 보여 준다(공원 · 문화·관광 · 이웃 장소 · 내 아지트).
// 가까이 모인 장소는 줌에 맞춰 사진 원 하나로 묶이고(Time Loupe식), 확대하면 흩어진다.
// 위쪽 칩으로 종류를 켜고 끄고, '탐험 놀이'를 켜면 퀘스트 표시·숨은 친구·동네 조각이 나타난다. 오른쪽은 2D/3D와 내 위치뿐.
// 내 동네를 아직 정하지 않았으면 아래 카드가 '내 동네 정하기'로 안내한다. 친구방·함께 채우기·추천 코스는 '동네' 탭, 퀘스트는 '도감' 탭.
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronRight, Flag, LocateFixed, MapPin, MapPinOff, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, withDelay, FadeOutUp, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { MascotView } from '@/components/MascotView';
import { ToyWalker, type ToyMode } from '@/components/ToyWalker';
import { ProfileButton } from '@/components/ProfileButton';
import { FirstSteps } from '@/components/FirstSteps';
import { TownMap } from '@/components/map/TownMap';
import { makeTownStyle } from '@/components/map/style';
import { KIND, PLACE_KINDS, PhotoSticker, PlaceMark, placeKind, type PlaceKind } from '@/components/PlaceMark';
import type { LL, MapMarker, TownMapHandle } from '@/components/map/types';
import { CATEGORY_ICON, Ring } from '@/components/Page';
import { SpotCallout, StatusIcon } from '@/components/SpotCallout';
import { Button, GlassFill } from '@/components/ui';
import { critterById } from '@/data/critters';
import { ALL_QUESTS, SPECIAL, type Quest } from '@/data/quests';
import { distanceM, repo } from '@/data/repo';
import { categoryOf, type PhotoSrc, type PlaceSummary } from '@/data/types';
import { cellMeters, placesIn, useSpotsView, type BBox } from '@/lib/spotsView';
import { cluster } from '@/lib/cluster';
import { startLocation, useHere, useLocation } from '@/lib/location';
import { useCourse } from '@/lib/course';
import { useIsNight } from '@/lib/night';
import { useMyPlaces } from '@/lib/myPlaces';
import { usePrefs } from '@/lib/prefs';
import { piecesAround, usePieces, type Piece } from '@/lib/pieces';
import { useQuests } from '@/lib/quests';
import { useSession } from '@/store';
import { C, EASE, F, LAYOUT, R, T } from '@/theme';

const VIEW = { zoom: 17, pitch: 60, bearing: -18 };
const RANGE_M = 40;
const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);

function circle(lng: number, lat: number, m: number): LL[] {
  const dLat = m / 111320, dLng = m / (111320 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [lng + Math.cos(a) * dLng, lat + Math.sin(a) * dLat] as LL; });
}

const srcOf = (k: PlaceKind) => (k === 'park' || k === 'culture' ? 'public' : 'custom');

export default function MapScreen() {
  const inset = useSafeAreaInsets();
  const here = useHere();
  const denied = useLocation((s) => s.denied);
  const user = useSession((s) => s.user);
  const map = useRef<TownMapHandle>(null);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<string>();
  const { state: qs, stamps, refresh: refreshQuests } = useQuests();
  const { got, load: loadPieces, collect } = usePieces();
  const visitedNow = useRef(new Set<string>());
  const night = useIsNight();
  const trail = useLocation((s) => s.trail);
  const ink = night ? '#fff' : C.ink;
  const sub = night ? 'rgba(255,255,255,0.72)' : C.inkSub;
  const mapStyle = useMemo(() => makeTownStyle(night), [night]);
  const opened = useRef(new Set<string>());
  // 내 동네와 내 아지트(이 기기에서 만든 장소), 지도에 보일 종류, 2D/3D
  const home = usePrefs((s) => s.home);
  const mineIds = useMyPlaces((s) => s.ids);
  const [show, setShow] = useState<Record<PlaceKind | 'play', boolean>>({ park: true, culture: true, resident: true, mine: true, play: false });
  const flip = (k: PlaceKind | 'play') => setShow((v) => ({ ...v, [k]: !v[k] }));
  // 장소 출처로 나눠 보기: 공공데이터(공원·문화·관광) / 커스텀(이웃이 만든 곳·내 아지트)
  const [source, setSource] = useState<'all' | 'public' | 'custom'>('all');
  const { byId, ensure, covers, cover } = useSpotsView();
  // 탐험 놀이는 덧붙이는 기능: 설정(나 > 탐험 놀이)에서 켠 사람에게만 칩이 보이고, 끄면 퀘스트·숨은 친구·동네 조각이 모두 사라진다
  const playOn = usePrefs((s) => s.play);
  useEffect(() => { if (!playOn) setShow((v) => (v.play ? { ...v, play: false } : v)); }, [playOn]);
  const [flat, setFlat] = useState(false);
  const setMapView = (two: boolean) => { setFlat(two); map.current?.easeTo({ pitch: two ? 0 : VIEW.pitch, bearing: two ? 0 : VIEW.bearing, duration: 600 }); };

  const key = here ? `${here.lat.toFixed(3)},${here.lng.toFixed(3)}` : '';
  useFocusEffect(useCallback(() => {
    refreshQuests().catch(() => {});
    loadPieces();
    usePrefs.getState().load().catch(() => {});
    useMyPlaces.getState().load().catch(() => {});
    if (here) repo.nearbyPlaces(here).then((ps) => { setPlaces(ps); setError(undefined); }).catch((e) => setError(e.message));
  }, [key, user?.id])); // eslint-disable-line react-hooks/exhaustive-deps

  const dist = (p: { lat: number; lng: number }) => (here ? distanceM(here, p) : Infinity);
  const zone = home?.dong ?? '내 동네 정하기';
  const course = useCourse((s) => s.active);
  const courseNext = course?.stops.find((stop) => !places.find((p) => p.no === stop.spotId)?.foundByMe);
  const target = courseNext ? { id: String(courseNext.spotId), name: courseNext.name, lat: courseNext.latitude, lng: courseNext.longitude } : undefined;
  const pieces = useMemo(() => (here ? piecesAround(here).filter((p) => !got[p.id]) : []), [key, got]); // eslint-disable-line react-hooks/exhaustive-deps
  // 장소 이름 → 아직 끝내지 않은 퀘스트 단계(가장 먼저 걸리는 것)
  const questAt = useMemo(() => {
    const m = new Map<string, { title: string; label: string }>();
    SPECIAL.filter((q) => !stamps[q.id]).forEach((q) => q.steps.forEach((s) => { if (s.place && !s.done(qs) && !m.has(s.place)) m.set(s.place, { title: q.title.split(' · ')[0], label: s.label }); }));
    return m;
  }, [qs, stamps]);
  // 숨은 친구(포켓몬고의 근처 실루엣처럼): 아직 받지 않은 퀘스트의 보상 친구가 다음 장소 옆, 또는 내 주변에 숨어 있다.
  // 누르면 그 퀘스트 상세가 열리고, 퀘스트를 다 채워야 친구가 된다(뽑기 없음).
  const hidden = useMemo(() => {
    if (!here) return [] as { q: Quest; lat: number; lng: number }[];
    const out: { q: Quest; lat: number; lng: number }[] = [];
    ALL_QUESTS().filter((q) => q.critter && !stamps[q.id] && (!q.open || q.open())).forEach((q, i) => {
      const step = q.steps.find((s) => !s.done(qs));
      if (!step) return;
      const p = step.place ? places.find((x) => x.name === step.place) : undefined;
      if (step.place && !p) return;
      const a = (i * 137.5 * Math.PI) / 180; // 겹치지 않게 황금각으로 흩는다
      const m = p ? 45 : 95 + (i % 3) * 35; // 내 캐릭터·장소 핀을 가리지 않게 멀찍이
      const base = p ?? here;
      out.push({ q, lat: base.lat + (Math.sin(a) * m) / 111320, lng: base.lng + (Math.cos(a) * m) / (111320 * Math.cos((base.lat * Math.PI) / 180)) });
    });
    return out;
  }, [key, places, qs, stamps]); // eslint-disable-line react-hooks/exhaustive-deps
  // 퀘스트 상세 등에서 넘어오면 그 장소를 보여 준다
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  useEffect(() => {
    const p = focus && places.find((x) => x.id === focus);
    if (p) setTimeout(() => showPlace(p), 300);
  }, [focus, places.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const found = useMemo(() => {
    const q = query.trim();
    // 공공데이터 장소와 커스텀 장소(이웃이 만든 곳·내 아지트)를 함께 찾는다. 지금 고른 출처가 있으면 그 안에서만.
    const all = new Map<string, PlaceSummary>();
    places.forEach((p) => all.set(p.id, p)); Object.values(byId).forEach((p) => all.set(p.id, p));
    return [...all.values()]
      .filter((p) => (!q || p.name.includes(q) || p.dong.includes(q) || (p.kind ?? '').includes(q)) && (source === 'all' || srcOf(placeKind(p, mineIds)) === source))
      .sort((a, b) => dist(a) - dist(b)).slice(0, 12);
  }, [query, places, byId, source, mineIds, key]); // eslint-disable-line react-hooks/exhaustive-deps

  // 40m 안: 방문으로 남기고, 아직 기록하지 않은 장소면 안내 시트를 연다(한 번만)
  useEffect(() => {
    if (!here) return;
    places.filter((p) => dist(p) <= RANGE_M).forEach((p) => {
      if (!visitedNow.current.has(p.id)) {
        visitedNow.current.add(p.id);
        repo.visit(p.id).then(() => refreshQuests()).catch(() => {});
      }
      if (!p.foundByMe && !opened.current.has(p.id)) {
        opened.current.add(p.id);
        router.push(`/spot/${p.id}`);
      }
    });
  }, [here?.lat, here?.lng, places]); // eslint-disable-line react-hooks/exhaustive-deps

  // 걸으면 지도가 따라간다. 1km 넘게 건너뛸 때는 애니메이션 없이 옮긴다(멀리 날아가며 타일을 한꺼번에 불러오지 않게).
  const lastCenter = useRef<{ lat: number; lng: number }>(undefined);
  const remoteCourse = !!(course && here && distanceM(here, course.origin) > 2500);
  useEffect(() => {
    if (!here || remoteCourse) return;
    const far = lastCenter.current ? distanceM(lastCenter.current, here) > 1000 : false;
    lastCenter.current = here;
    map.current?.easeTo({ center: [here.lng, here.lat], duration: far ? 0 : 700 });
  }, [here?.lat, here?.lng, remoteCourse]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (course && remoteCourse) map.current?.easeTo({ center: [course.origin.lng, course.origin.lat], zoom: 15, duration: 0 });
  }, [course, remoteCourse]);

  const say = (t: string) => { setToast(t); setTimeout(() => setToast(undefined), 2200); };

  const tapPiece = async (p: Piece) => {
    const d = dist(p);
    if (d > RANGE_M) return say(`조금 더 가까이 가 봐요 · ${fmt(d)}`);
    await collect(p);
    say(`동네 조각을 모았어요 · ${p.prompt}`);
  };

  // 지도 위의 나(여행자): 위치가 바뀌면 잠깐 걷고(왼쪽이면 뒤집기), 아직 기록하지 않은 장소 범위에 들면 폴짝.
  const [walking, setWalking] = useState(false);
  const [facingLeft, setFacingLeft] = useState(false);
  const lastPos = useRef<{ lat: number; lng: number } | undefined>(undefined);
  useEffect(() => {
    if (!here) return;
    const prev = lastPos.current;
    lastPos.current = { lat: here.lat, lng: here.lng };
    if (!prev || distanceM(prev, here) < 0.8) return;
    if (Math.abs(here.lng - prev.lng) > 1e-7) setFacingLeft(here.lng < prev.lng);
    setWalking(true);
    const t = setTimeout(() => setWalking(false), 1600);
    return () => clearTimeout(t);
  }, [here?.lat, here?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrived = places.some((p) => (p.status ?? (p.foundByMe ? 'RECORDED' : 'UNVISITED')) !== 'RECORDED' && dist(p) <= RANGE_M);
  const meMode: ToyMode = walking ? 'walk' : arrived ? 'cheer' : 'idle';

  // 지도에 그릴 장소(Time Loupe식): 지금 화면 범위(BBOX)의 장소만 불러와 줌에 맞춰 묶는다.
  // 가까이 있는 장소는 사진 원 하나(+개수)로 합쳐지고, 확대하면 흩어진다.
  const [view, setView] = useState<{ bbox: BBox; zoom: number }>();
  useEffect(() => { if (view) ensure(view.bbox, view.zoom, here ?? undefined).catch(() => {}); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => {
    const m = new Map<string, PlaceSummary>();
    const withCover = (p: PlaceSummary) => ({ ...p, coverPhoto: p.coverPhoto ?? covers[p.id] ?? undefined });
    placesIn(byId, view?.bbox).forEach((p) => m.set(p.id, withCover(p)));
    // 지금 목표·퀘스트 장소는 범위 밖이어도 두고, 먼저 받은 주변 장소(방문 판정용)도 범위 안이면 합친다
    places.forEach((p) => { if (!m.has(p.id) && (p.id === target?.id || questAt.has(p.name) || (view && placesIn({ [p.id]: p }, view.bbox).length))) m.set(p.id, withCover(p)); });
    // 켜 둔 종류만, 내 동네를 정했으면 그 범위 안만(내 아지트는 범위 밖이어도)
    return [...m.values()].filter((p) => {
      const k = placeKind(p, mineIds);
      return show[k] && (source === 'all' || srcOf(k) === source) && (k === 'mine' || !home || distanceM(home, p) <= home.radiusM);
    });
  }, [byId, covers, view, places, questAt, target?.id, show, source, mineIds, home?.lat, home?.lng, home?.radiusM]); // eslint-disable-line react-hooks/exhaustive-deps
  // 칩에 붙는 개수: 내 동네(없으면 내 주변 1km) 안의 종류별 장소 수
  const counts = useMemo(() => {
    const c: Record<PlaceKind, number> = { park: 0, culture: 0, resident: 0, mine: 0 };
    const center = home ?? here, radius = home?.radiusM ?? 1000;
    const all = new Map<string, PlaceSummary>(); Object.values(byId).forEach((p) => all.set(p.id, p)); places.forEach((p) => all.set(p.id, p));
    if (center) all.forEach((p) => { const k = placeKind(p, mineIds); if (k === 'mine' || distanceM(center, p) <= radius) c[k] += 1; });
    return c;
  }, [byId, places, mineIds, home?.lat, home?.lng, home?.radiusM, here?.lat, here?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  // 내 동네를 정하면 그 동네가 한눈에 들어오게 옮긴다
  useEffect(() => {
    if (home) map.current?.easeTo({ center: [home.lng, home.lat], zoom: home.radiusM > 1500 ? 14 : 15, duration: 800 });
  }, [home?.lat, home?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  // 기록이 있는 장소는 대표 사진을 받아 사진 원으로
  useEffect(() => { shown.filter((p) => p.recordCount > 0 && !p.coverPhoto).slice(0, 24).forEach((p) => cover(p.id)); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = view?.zoom ?? VIEW.zoom;
  // 공공데이터와 커스텀 장소는 따로 묶는다(한 묶음에 섞이지 않게, 묶음 모양도 다르게)
  const groups2 = useMemo(() => {
    const cell = cellMeters(zoom, here?.lat ?? 37.3);
    const pub = shown.filter((p) => srcOf(placeKind(p, mineIds)) === 'public');
    const cus = shown.filter((p) => srcOf(placeKind(p, mineIds)) === 'custom');
    return [...cluster(pub, cell).map((g) => ({ ...g, id: 'p' + g.id, src: 'public' as const })), ...cluster(cus, cell).map((g) => ({ ...g, id: 'c' + g.id, src: 'custom' as const }))];
  }, [shown, zoom, here?.lat, mineIds]);

  const markers = useMemo<MapMarker[]>(() => {
    if (!here) return [];
    const routePins: MapMarker[] = (course?.stops ?? []).map((stop, i) => ({
      id: String(stop.spotId), lngLat: [stop.longitude, stop.latitude], anchor: 'center',
      onPress: () => router.push(`/spot/${stop.spotId}`),
      children: <View style={st.coursePin} accessibilityLabel={`${i + 1}번째 ${stop.name}`}><Text style={[T.tag, { color: '#fff' }]}>{i + 1}</Text></View>,
    }));
    const many: MapMarker[] = groups2.filter((g) => g.items.length > 1).map((g) => {
      const withPhoto = g.items.find((x) => x.coverPhoto);
      return {
        id: g.id, lngLat: [g.lng, g.lat], anchor: 'center',
        onPress: () => map.current?.easeTo({ center: [g.lng, g.lat], zoom: Math.min(19, zoom + 1.6), duration: 600 }),
        children: <ClusterStack n={g.items.length} src={g.src} mine={g.items.filter((x) => mineIds.includes(x.id)).length} photo={withPhoto?.coverPhoto} recorded={g.items.some((x) => x.recordCount > 0)} quest={show.play && g.items.some((x) => questAt.has(x.name))} />,
      };
    });
    const singles = new Set(groups2.filter((g) => g.items.length === 1).map((g) => g.items[0].id));
    const spots: MapMarker[] = shown.filter((p) => singles.has(p.id) && !course?.stops.some((s) => s.spotId === p.no)).map((p) => {
      const k = placeKind(p, mineIds);
      const recorded = (p.status ?? (p.foundByMe ? 'RECORDED' : 'UNVISITED')) === 'RECORDED';
      const quest = show.play && questAt.has(p.name);
      return {
        id: p.id,
        lngLat: [p.lng, p.lat],
        onPress: () => router.push(`/spot/${p.id}`),
        children: <View style={{ alignItems: 'center' }} accessibilityLabel={`${p.name}, ${KIND[k].label}${recorded ? ', 내가 남긴 장면 있음' : ''}${quest ? ', 퀘스트 장소' : ''}`}>{quest && <QuestTag title={questAt.get(p.name)!.title} />}{
          // 내 아지트는 사진 스티커 + 이름표(멀리서는 이름표 없이 작게), 사진이 있는 장소는 작은 사진 스티커, 나머지는 종류 핀
          k === 'mine' ? <PhotoSticker kind={k} photo={p.coverPhoto} label={zoom >= 15.3 ? p.name : undefined} size={zoom >= 15.3 ? 54 : 38} recorded={recorded} />
          : p.coverPhoto ? <PhotoSticker kind={k} photo={p.coverPhoto} size={zoom >= 16 ? 46 : 34} recorded={recorded} />
          : <PlaceMark kind={k} recorded={recorded} />}</View>,
      };
    });
    const me: MapMarker = { id: 'me', anchor: 'center', lngLat: [here.lng, here.lat], children: <Me mode={meMode} flip={walking && facingLeft} /> };
    if (!show.play) return [me, ...many, ...spots, ...routePins];
    // 탐험 놀이: 길 위의 동네 조각과 숨은 친구
    const bits: MapMarker[] = pieces.map((p) => ({ id: p.id, lngLat: [p.lng, p.lat], anchor: 'center', onPress: () => tapPiece(p), children: <PieceMark kind={p.kind} near={dist(p) <= RANGE_M} /> }));
    const friends: MapMarker[] = hidden.map((h) => ({ id: `hide-${h.q.id}`, lngLat: [h.lng, h.lat], anchor: 'center', onPress: () => router.push({ pathname: '/quest/[id]', params: { id: h.q.id } }), children: <HiddenFriend img={critterById(h.q.critter!).img} near={dist(h) <= RANGE_M} title={h.q.title} night={night} /> }));
    return [...bits, ...friends, me, ...many, ...spots, ...routePins];
  }, [here, shown, groups2, zoom, pieces, night, meMode, walking, facingLeft, questAt, hidden, course, show.play, mineIds]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 목표 장소를 지도 가운데로 보여 준다. 실제로 걸어가면 위치가 따라온다. */
  const showPlace = (p: { lat: number; lng: number }) => map.current?.easeTo({ center: [p.lng, p.lat], zoom: VIEW.zoom, duration: 700 });

  if (denied && !here) return <LocationOff />;
  if (!here) return <View style={{ flex: 1, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' }}><Text style={T.meta}>내 위치를 찾고 있어요</Text></View>;


  return (
    <View style={{ flex: 1, backgroundColor: '#F3ECE3' }}>
      <TownMap
        ref={map}
        mapStyle={mapStyle}
        initialView={{ ...VIEW, center: remoteCourse && course ? [course.origin.lng, course.origin.lat] : [here.lng, here.lat], zoom: remoteCourse ? 15 : VIEW.zoom }}
        trail={course ? [[course.origin.lng, course.origin.lat], ...course.stops.map((stop) => [stop.longitude, stop.latitude] as LL)] : trail}
        trailColor={C.wine}
        areas={[
          ...(home ? [{ id: 'home', coords: circle(home.lng, home.lat, home.radiusM), fill: 'rgba(96,17,26,0.05)', line: 'rgba(96,17,26,0.45)', dashed: true }] : []),
          { id: 'range', coords: circle(here.lng, here.lat, RANGE_M), fill: 'rgba(197,230,74,0.16)', line: 'rgba(96,17,26,0.30)', dashed: true },
        ]}
        markers={markers}
        dragPan
        minZoom={13}
        attributionBottom={Math.max(inset.bottom - 4, 30) + 190}
        onReady={() => {}}
        onPress={() => {}}
        onView={setView}
        onMove={() => {}}
        onIdle={() => {}}
      />

      {/* 위: 내 동네 · 찾기 · 마이페이지 */}
      <View style={[st.row, { top: inset.top + 8 }]}>
        <Pressable onPress={() => router.push('/neighborhood')} accessibilityRole="button" accessibilityLabel={home ? `내 동네 ${home.dong}, 바꾸기` : '내 동네 정하기'} style={st.zoneChip}>
          <GlassFill radius={R.pill} dark={night} />
          <MapPin size={18} color={night ? C.lime : C.wine} />
          <Text numberOfLines={1} style={[T.section, { fontSize: 17, color: ink, flexShrink: 1 }]}>{zone}</Text>
          {home && <Text numberOfLines={1} style={[T.meta, { fontSize: 13, color: sub }]}>장소 {counts.park + counts.culture + counts.resident}곳</Text>}
          <ChevronDown size={16} color={sub} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setSearching(true)} accessibilityRole="button" accessibilityLabel="장소 찾기" style={st.round}><GlassFill radius={24} dark={night} /><Search size={20} color={ink} /></Pressable>
        <ProfileButton size={48} dark={night} />
      </View>

      {/* 무엇을 볼지: 종류별 색·아이콘 칩(켜고 끄기) + 탐험 놀이 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[st.filters, { top: inset.top + 64 }]} contentContainerStyle={{ gap: 6, paddingRight: 8 }}>
        {([['all', '전체', counts.park + counts.culture + counts.resident + counts.mine], ['public', '공공데이터 장소', counts.park + counts.culture], ['custom', '커스텀 장소', counts.resident + counts.mine]] as const).map(([k, label, n]) => {
          const on = source === k;
          return (
            <Pressable key={k} onPress={() => setSource(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${label} ${n}곳`} style={[st.srcBtn, on && { backgroundColor: k === 'public' ? '#3E7A52' : C.wine }]}>
              {!on && <GlassFill radius={R.pill} dark={night} />}
              {k !== 'all' && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: k === 'public' ? (on ? '#fff' : '#3E7A52') : C.lime, borderWidth: k === 'custom' ? 1.5 : 0, borderColor: C.wine }} />}
              <Text style={[st.chipTxt, { color: on ? '#fff' : ink }]}>{label}</Text>
              <Text style={[st.chipTxt, { color: on ? 'rgba(255,255,255,0.8)' : sub, fontVariant: ['tabular-nums'] }]}>{n}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[st.filters, { top: inset.top + 108 }]} contentContainerStyle={{ gap: 6, paddingRight: 8 }}>
        {PLACE_KINDS.filter((x) => source === 'all' || srcOf(x.key) === source).map(({ key: k, label, color, Icon }) => {
          const on = show[k];
          return (
            <Pressable key={k} onPress={() => flip(k)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${label} ${counts[k]}곳`} style={[st.filter, on && { backgroundColor: color, borderColor: color }]}>
              {!on && <GlassFill radius={R.pill} dark={night} />}
              <Icon size={14} color={on ? (k === 'mine' ? C.lime : '#fff') : color} fill={k === 'mine' && on ? C.lime : 'none'} strokeWidth={2.2} />
              <Text style={[st.chipTxt, { color: on ? '#fff' : ink }]}>{label}</Text>
              <Text style={[st.chipTxt, { color: on ? 'rgba(255,255,255,0.8)' : sub, fontVariant: ['tabular-nums'] }]}>{counts[k]}</Text>
            </Pressable>
          );
        })}
        {playOn && <Pressable onPress={() => flip('play')} accessibilityRole="switch" accessibilityState={{ checked: show.play }} accessibilityLabel="탐험 놀이: 퀘스트·숨은 친구·동네 조각" style={[st.filter, show.play && { backgroundColor: C.lime, borderColor: C.lime }]}>
          {!show.play && <GlassFill radius={R.pill} dark={night} />}
          <Flag size={14} color={C.wine} fill={show.play ? C.wine : 'none'} />
          <Text style={[st.chipTxt, { color: show.play ? C.wine : ink }]}>탐험 놀이</Text>
        </Pressable>}
      </ScrollView>

      {/* 오른쪽: 3D / 2D · 내 위치 */}
      <View style={[st.side, { top: inset.top + 160 }]}>
        <View style={st.viewSwitch} accessibilityRole="radiogroup" accessibilityLabel="지도 보기">
          <GlassFill radius={24} dark={night} />
          {([['3D', false], ['2D', true]] as const).map(([label, two]) => (
            <Pressable key={label} onPress={() => setMapView(two)} accessibilityRole="radio" accessibilityState={{ selected: flat === two }} style={[st.viewBtn, flat === two && { backgroundColor: C.wine }]}>
              <Text style={[T.tag, { fontSize: 14, color: flat === two ? '#fff' : ink }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="내 위치로" onPress={() => { startLocation(); map.current?.easeTo({ center: [here.lng, here.lat], zoom: VIEW.zoom, duration: 700 }); }} style={st.round}>
          <GlassFill radius={24} dark={night} /><LocateFixed size={20} color={night ? C.lime : C.wine} />
        </Pressable>
      </View>

      {/* 장소 찾기 */}
      {searching && (
        <KeyboardScreen pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: inset.top + 8, paddingHorizontal: LAYOUT.side - 4, paddingBottom: 8 }]}>
          <Animated.View entering={FadeInDown.duration(220)} style={st.search}>
            <View style={st.searchBar}>
              <Search size={18} color={C.inkSub} />
              <TextInput value={query} onChangeText={setQuery} autoFocus placeholder="공공데이터·커스텀 장소 이름" placeholderTextColor={C.inkMute} style={[T.body, { flex: 1, padding: 0 }]} accessibilityLabel="장소 찾기" returnKeyType="search" />
              <Pressable onPress={() => { Keyboard.dismiss(); setSearching(false); setQuery(''); }} hitSlop={10} accessibilityRole="button" accessibilityLabel="닫기"><X size={20} color={C.inkSub} /></Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360, flexShrink: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {found.length === 0 && <DuriSays mode="look" size={56} text="이 근처엔 그런 장소가 없어요" sub="다른 이름으로 찾거나, 직접 장소를 만들어 보세요" style={{ padding: 12 }} />}
              {found.map((p) => (
                <Pressable key={p.id} onPress={() => { Keyboard.dismiss(); setSearching(false); setQuery(''); showPlace(p); }} accessibilityRole="button" style={st.result}>
                  <StatusIcon status={p.status ?? (p.foundByMe ? 'RECORDED' : 'UNVISITED')} size={14} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[T.cardTitle, { flexShrink: 1 }]} numberOfLines={1}>{p.name}</Text>
                      {(() => { const k = placeKind(p, mineIds); const pub = srcOf(k) === 'public'; return <View style={[st.srcBadge, { backgroundColor: pub ? 'rgba(62,122,82,0.14)' : k === 'mine' ? C.lime : C.wineTint }]}><Text style={{ fontFamily: F.bold, fontSize: 10, color: pub ? '#2F5D44' : C.wine }}>{pub ? '공공데이터' : k === 'mine' ? '내 아지트' : '커스텀'}</Text></View>; })()}
                    </View>
                    <Text style={[T.meta, { fontSize: 12 }]}>{fmt(dist(p))} · 기억 {p.recordCount}개{questAt.has(p.name) ? ` · 퀘스트: ${questAt.get(p.name)!.label}` : ''}</Text>
                  </View>
                  {questAt.has(p.name) && <Flag size={16} color={C.wine} fill={C.lime} />}
                </Pressable>
              ))}
            </ScrollView>
          </Animated.View>
        </KeyboardScreen>
      )}

      {toast && (
        <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutUp.duration(200)} style={[st.toast, { bottom: Math.max(inset.bottom - 4, 30) + 176 }]}>
          <GlassFill radius={R.pill} dark={night} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><MascotView mode="celebrate" shadow={false} arrows={false} style={{ width: 30, height: 30 }} /><Text style={[T.tag, { color: C.ink, fontSize: 13, flexShrink: 1 }]} numberOfLines={1}>{toast}</Text></View>
        </Animated.View>
      )}

      {/* 내 동네를 아직 안 정했으면: 지도의 기준을 정하게 안내 */}
      {!home && (
        <Pressable onPress={() => router.push('/neighborhood')} accessibilityRole="button" style={[st.mission, { bottom: Math.max(inset.bottom - 4, 30) + 76 }]}>
          <GlassFill radius={24} dark={night} />
          <View style={st.missionIcon}><MapPin size={22} color={C.wine} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[T.meta, { fontSize: 12, color: sub }]}>{error ? '서버에 연결할 수 없어요' : '지금은 내 주변을 보여 줘요'}</Text>
            <Text style={[T.cardTitle, { fontSize: 16, color: ink }]} numberOfLines={1}>내 동네를 정해요</Text>
          </View>
          <ChevronRight size={20} color={sub} />
        </Pressable>
      )}

      {/* 처음 온 사람에게 한 번만: 두리번은 이렇게 써요 */}
      <FirstSteps />
    </View>
  );
}

/** 묶음: 대표 사진 원 + 장소 수. 기록이 있으면 라임 테두리, 퀘스트 장소가 있으면 작은 깃발. 장소가 많을수록 조금 크다. */
/** 3D 묶음: 동전을 쌓은 듯한 원판 더미(장소가 많을수록 층이 높다)를 비스듬히 눕혀 입체로 보인다.
 *  공공데이터 장소는 초록 원판, 커스텀 장소(이웃이 만든 곳·내 아지트)는 와인 원판에 라임 테두리로 나눈다. 사진이 있으면 맨 위에 사진. */
function ClusterStack({ n, src, mine, photo, recorded, quest }: { n: number; src: 'public' | 'custom'; mine: number; photo?: PhotoSrc; recorded: boolean; quest: boolean }) {
  const size = Math.min(58, 38 + Math.log2(n) * 6);
  const layers = Math.min(4, 1 + Math.floor(Math.log2(n)));
  const top = src === 'public' ? '#3E7A52' : C.wine;
  const side = src === 'public' ? '#28543A' : '#3E0A11';
  const edge = src === 'public' ? '#fff' : C.lime;
  return (
    <View style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 4 + layers * 5 }} accessibilityLabel={`${src === 'public' ? '공공데이터' : '커스텀'} 장소 ${n}곳${mine ? `, 내 아지트 ${mine}곳` : ''}, 눌러서 확대`}>
      <View style={{ width: size, height: size, transform: [{ perspective: 400 }, { rotateX: '38deg' }] }}>
        {/* 아래층부터: 옆면 색 원판이 조금씩 아래로 */}
        {Array.from({ length: layers }, (_, i) => layers - i).map((d) => (
          <View key={d} style={[st.disc, { top: d * 6, width: size, height: size, borderRadius: size / 2, backgroundColor: side, borderColor: edge, opacity: 1 - d * 0.08 }]} />
        ))}
        <View style={[st.disc, { top: 0, width: size, height: size, borderRadius: size / 2, backgroundColor: top, borderColor: recorded && src === 'public' ? C.lime : edge }]}>
          {photo ? <Image source={photo} style={{ width: '100%', height: '100%', borderRadius: size / 2, opacity: 0.92 }} contentFit="cover" /> : null}
        </View>
      </View>
      {/* 개수는 눕히지 않고 또렷하게 */}
      <View style={[st.stackN, { top: size * 0.3, backgroundColor: photo ? 'rgba(255,255,255,0.95)' : 'transparent', borderWidth: photo ? 1.5 : 0 }]}>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: photo ? top : '#fff' }}>{n}</Text>
      </View>
      <View style={[st.stackTag, { backgroundColor: src === 'public' ? '#fff' : C.lime }]}>
        <Text style={{ fontFamily: F.bold, fontSize: 9.5, color: src === 'public' ? '#28543A' : C.wine }}>{src === 'public' ? '공공' : mine ? `커스텀 · 내 ${mine}` : '커스텀'}</Text>
      </View>
      {quest && <View style={st.clusterQ}><Flag size={10} color={C.wine} strokeWidth={3} /></View>}
    </View>
  );
}

/** 숨은 친구: 풀숲처럼 흔들리는 와인 실루엣과 '?' 말풍선. 가까이 가면 라임으로 빛난다. */
function HiddenFriend({ near, title, night }: { img: number; near: boolean; title: string; night?: boolean }) {
  // 그림 실루엣 대신 점선 유리 원과 '?'. 가까우면 라임으로 차오르고 살짝 숨 쉰다.
  const b = useSharedValue(0);
  useEffect(() => { b.value = withRepeat(withSequence(withTiming(1, { duration: 900, easing: EASE }), withTiming(0, { duration: 900, easing: EASE })), -1, false, undefined, ReduceMotion.System); }, [b]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + b.value * (near ? 0.12 : 0.05) }] }));
  return (
    <View style={{ padding: 10 }} accessibilityLabel={`숨은 친구 · ${title}`}>
      <Animated.View style={[st.hidden, near && { backgroundColor: 'rgba(197,230,74,0.75)', borderStyle: 'solid', borderColor: '#fff' }, a]}>
        <GlassFill radius={21} dark={night} />
        <Text style={[T.tag, { fontSize: 17, lineHeight: 20, color: night && !near ? '#fff' : C.wine }]}>?</Text>
      </Animated.View>
    </View>
  );
}


/** 숨은 친구 발밑에서 두 겹으로 퍼지는 라임 빛 */
function GroundGlow({ near }: { near: boolean }) {
  const v = useSharedValue(0), w = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 1400, easing: EASE }), -1, false, undefined, ReduceMotion.System);
    w.value = withDelay(700, withRepeat(withTiming(1, { duration: 1400, easing: EASE }), -1, false, undefined, ReduceMotion.System));
  }, [v, w]);
  const r1 = useAnimatedStyle(() => ({ opacity: 0.95 * (1 - v.value), transform: [{ scaleX: 0.5 + v.value * 1.5 }, { scaleY: 0.5 + v.value * 1.5 }] }));
  const r2 = useAnimatedStyle(() => ({ opacity: 0.95 * (1 - w.value), transform: [{ scaleX: 0.5 + w.value * 1.5 }, { scaleY: 0.5 + w.value * 1.5 }] }));
  return (
    <View style={{ width: 110, height: 30, alignItems: 'center', justifyContent: 'center', marginTop: -10 }}>
      <Animated.View style={[st.glowRing, r1]} />
      <Animated.View style={[st.glowRing, r2]} />
      <View style={[st.shadow, near && { backgroundColor: 'rgba(197,230,74,0.85)' }]} />
    </View>
  );
}

/** 퀘스트 장소 표시: 핀 위에 작은 라임 유리 태그(큰 깃발 배너 대신). 위아래로 아주 살짝 떠 있다. */
function QuestTag({ title }: { title: string }) {
  const y = useSharedValue(0);
  useEffect(() => { y.value = withRepeat(withSequence(withTiming(-3, { duration: 800, easing: EASE }), withTiming(0, { duration: 800, easing: EASE })), -1, false, undefined, ReduceMotion.System); }, [y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[st.questTag, a]}>
      <Flag size={12} color={C.wine} strokeWidth={2.6} />
      <Text style={[T.tag, { fontSize: 11.5, color: C.wine, fontFamily: F.bold }]} numberOfLines={1}>{title}</Text>
    </Animated.View>
  );
}


/** 지도 위의 나: 캐릭터 대신 와인 점과 퍼지는 라임 빛. 걸을 때는 빛이 더 자주 퍼진다. */
function Me({ mode }: { mode: ToyMode; flip?: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = 0; v.value = withRepeat(withTiming(1, { duration: mode === 'walk' ? 1200 : 2400, easing: EASE }), -1, false, undefined, ReduceMotion.System); }, [mode, v]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - v.value), transform: [{ scale: 0.6 + v.value * 1.8 }] }));
  return (
    <View style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="내 위치">
      <Animated.View style={[st.meRing, ring]} />
      <View style={st.meDot} />
    </View>
  );
}

/** 동네 조각: 작은 유리 점(마름모 아이콘 대신). 가까우면 라임으로 빛난다. */
function PieceMark({ kind, near }: { kind: PlaceSummary['category']; near: boolean }) {
  return (
    <View style={{ padding: 8 }} accessibilityLabel={`동네 조각 · ${categoryOf(kind).label}`}>
      <View style={[st.piece, near && { backgroundColor: C.lime, borderColor: '#fff' }]} />
    </View>
  );
}

function LocationOff() {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.off, { paddingTop: inset.top }]}>
      <MascotView mode="sleep" style={{ width: 140, height: 140 }} />
      <MapPinOff size={28} color={C.wine} />
      <Text style={[T.display, { textAlign: 'center' }]}>위치를 켜면{'\n'}동네가 보여요</Text>
      <Text style={[T.body, { textAlign: 'center', color: C.inkSub }]}>주변에서 이웃들이 기억을 남긴 장소를 찾고,{'\n'}도착하면 내 기억을 더할 수 있어요.</Text>
      <View style={{ alignSelf: 'stretch', gap: 4, marginTop: 8 }}>
        <Button label="위치 권한 허용하기" onPress={() => startLocation()} />
        <Button tone="ghost" label="설정에서 켜기" onPress={() => Linking.openSettings()} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  coursePin: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', backgroundColor: C.wine },
  row: { position: 'absolute', left: LAYOUT.side - 4, right: LAYOUT.side - 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  zoneChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingLeft: 14, paddingRight: 12, borderRadius: R.pill, flexShrink: 1, minWidth: 0, overflow: 'hidden' },
  face: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 34, paddingHorizontal: 12, borderRadius: R.pill },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: R.pill },
  chipTxt: { ...T.tag, fontSize: 13, color: C.ink },
  filters: { position: 'absolute', left: LAYOUT.side - 4, right: 0, maxHeight: 40 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 12, borderRadius: R.pill, borderWidth: 1, borderColor: 'transparent', overflow: 'hidden' },
  viewSwitch: { width: 48, borderRadius: 24, overflow: 'hidden', padding: 3, gap: 2 },
  viewBtn: { height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  side: { position: 'absolute', right: LAYOUT.side - 4, gap: 10, alignItems: 'flex-end' },
  toolbar: { width: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', paddingVertical: 2 },
  tool: { width: 44, height: 42, alignItems: 'center', justifyContent: 'center' },
  toolLine: { width: 20, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(96,17,26,0.18)' },
  mini: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: C.lime, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  pieceCount: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 10, borderRadius: 14 },
  diamond: { width: 22, height: 22, borderRadius: 5, transform: [{ rotate: '45deg' }], borderWidth: 1.5, borderColor: C.wine, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lime },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '86%', height: 40, paddingHorizontal: 16, borderRadius: R.pill, justifyContent: 'center' },
  mission: { position: 'absolute', left: LAYOUT.side - 4, right: LAYOUT.side - 4, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24 },
  missionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  growTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(96,17,26,0.10)', overflow: 'hidden', marginTop: 4 },
  growFill: { height: 4, borderRadius: 2 },
  replay: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  layers: { position: 'absolute', left: LAYOUT.side - 4, right: 72, maxHeight: 40 },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: R.pill, overflow: 'hidden' },
  layerDot: { width: 10, height: 10, borderRadius: 5 },
  search: { maxHeight: '100%', borderRadius: 24, backgroundColor: 'rgba(251,246,240,0.98)', padding: 6, boxShadow: '0 12px 30px rgba(60,10,16,0.18)' } as object,
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#fff' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12 },
  bubble: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.wine, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: -8, zIndex: 2, boxShadow: '0 4px 10px rgba(60,10,16,0.3)' } as object,
  shadow: { width: 70, height: 14, borderRadius: 7, backgroundColor: 'rgba(60,10,16,0.22)' },
  glowRing: { position: 'absolute', width: 110, height: 30, borderRadius: 15, borderWidth: 3, borderColor: C.lime, backgroundColor: 'rgba(197,230,74,0.3)' },
  cluster: { borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 5px 12px rgba(30,10,14,0.28)' } as object,
  disc: { position: 'absolute', left: 0, borderWidth: 2.5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 8px rgba(20,8,10,0.25)' } as object,
  stackN: { position: 'absolute', alignSelf: 'center', minWidth: 26, height: 24, paddingHorizontal: 6, borderRadius: 12, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  stackTag: { marginTop: -2, height: 17, paddingHorizontal: 7, borderRadius: 9, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  srcBadge: { height: 18, paddingHorizontal: 6, borderRadius: 9, justifyContent: 'center' },
  srcBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: R.pill, overflow: 'hidden' },
  clusterN: { position: 'absolute', top: 2, right: 0, minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: C.lime, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  clusterQ: { position: 'absolute', bottom: 2, left: 2, width: 20, height: 20, borderRadius: 10, backgroundColor: C.lime, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  hidden: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(96,17,26,0.45)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  meRing: { position: 'absolute', width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(197,230,74,0.55)' },
  meDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.wine, borderWidth: 3, borderColor: '#fff', boxShadow: '0 4px 10px rgba(60,10,16,0.35)' } as object,
  piece: { width: 14, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1.5, borderColor: 'rgba(96,17,26,0.35)' },
  questTag: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 10, borderRadius: 13, marginBottom: 4, backgroundColor: 'rgba(197,230,74,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  questFlag: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  questGlow: { position: 'absolute', left: -6, right: -6, top: -6, bottom: -6, borderRadius: 32, backgroundColor: 'rgba(197,230,74,0.55)' },
  off: { flex: 1, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 28, paddingBottom: 120 },
});
