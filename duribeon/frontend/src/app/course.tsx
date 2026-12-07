import { KeyboardScreen } from '@/components/KeyboardScreen';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { LocateFixed, MapPin, Search } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomPair, PillTabs } from '@/components/Page';
import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import type { LL, MapMarker } from '@/components/map/types';
import { RoundButton } from '@/components/ui';
import { repo } from '@/data/repo';
import type { PlaceSummary } from '@/data/types';
import { recommendCourse, useCourse, type CourseRecommendation, type Origin } from '@/lib/course';
import { useHere } from '@/lib/location';
import { useSession } from '@/store';
import { C, LAYOUT, T } from '@/theme';

const fmt = (meters: number) => meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`;
const openSpot = (id: number) => router.push({ pathname: '/spot/[id]', params: { id: String(id) } });

export default function CourseScreen() {
  const accountId = useSession((s) => s.user?.id);
  const ready = useSession((s) => s.ready);
  useEffect(() => { if (!ready) useSession.getState().hydrate(); }, [ready]);
  if (!ready) return <View style={st.page} />;
  if (!accountId) return <Redirect href="/login" />;
  return <CoursePlanner key={accountId} />;
}

function CoursePlanner() {
  const ins = useSafeAreaInsets();
  const here = useHere();
  // 현재 위치는 화면을 열 때 한 번만 잡는다. 탐색 중 GPS가 갱신되어도 사용자가 고른 출발점을 유지한다.
  const [origin, setOrigin] = useState<Origin | undefined>(() => here ? { lat: here.lat, lng: here.lng, label: '현재 위치' } : undefined);
  const [choosing, setChoosing] = useState(false);
  const [minutes, setMinutes] = useState<'15' | '30'>('15');
  const [useAi, setUseAi] = useState(false);
  const [course, setCourse] = useState<CourseRecommendation>();
  const [error, setError] = useState<string>();
  const picking = choosing || !origin;

  useFocusEffect(useCallback(() => {
    if (!origin || picking) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    setCourse(undefined);
    setError(undefined);
    recommendCourse(origin, Number(minutes), useAi, controller.signal)
      .then((data) => { if (active) setCourse(data); })
      .catch((e: Error) => {
        if (active) setError(controller.signal.aborted ? '추천 응답이 늦어지고 있어요. 다시 시도해 주세요.' : e.message);
      })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [origin, picking, minutes, useAi]));

  const selectOrigin = (value: Origin) => {
    Keyboard.dismiss();
    setOrigin(value);
    setCourse(undefined);
    setChoosing(false);
  };
  const stops = picking ? [] : course?.stops ?? [];
  const line: LL[] = origin ? [[origin.lng, origin.lat], ...stops.map((s): LL => [s.longitude, s.latitude])] : [];
  const markers: MapMarker[] = stops.map((s, i) => ({
    id: String(s.spotId), lngLat: [s.longitude, s.latitude], anchor: 'center', onPress: () => openSpot(s.spotId),
    children: <View style={st.pin}><Text style={st.pinText}>{i + 1}</Text></View>,
  }));
  if (origin) markers.unshift({
    id: 'origin', anchor: 'bottom', lngLat: [origin.lng, origin.lat],
    children: <View style={st.originPin}><Text style={T.tag}>출발</Text></View>,
  });
  // 출발지가 없을 때는 대한민국 지도를 보여 주고, 요청은 사용자가 고른 좌표에서만 시작한다.
  const { width, height } = useWindowDimensions();
  const xs = line.map(([x]) => x), ys = line.map(([, y]) => y);
  const west = Math.min(...xs), east = Math.max(...xs), south = Math.min(...ys), north = Math.max(...ys);
  const center: LL = origin ? [(west + east) / 2, (south + north) / 2] : [127.8, 36.4];
  const xSpan = (east - west) / 360;
  const ySpan = (north - south) / (360 * Math.cos(center[1] * Math.PI / 180));
  const zoom = origin ? Math.max(5, Math.min(16, Math.log2(Math.min(width * 0.75 / (512 * xSpan), height * 0.23 / (512 * ySpan))))) : 6;
  const mapKey = [picking, origin?.lat, origin?.lng, ...stops.map((s) => s.spotId)].join('/');

  return (
    <KeyboardScreen style={st.page}>
      <View style={st.map}>
        <TownMap key={mapKey} mapStyle={townStyle} initialView={{ center, zoom, pitch: 15, bearing: 0 }}
          trail={line} trailColor={C.wine} markers={markers} dragPan minZoom={5} attributionBottom={4}
          onPress={([lng, lat]) => { if (picking) selectOrigin({ lat, lng, label: '지도에서 고른 위치' }); }}
          onReady={() => {}} onMove={() => {}} onIdle={() => {}} />
        <View style={{ position: 'absolute', top: ins.top + 8, left: LAYOUT.side - 4 }}><RoundButton kind="back" glass /></View>
      </View>
      <View style={st.sheet}>
        {picking ? (
          <OriginPicker select={selectOrigin} here={here} cancel={origin ? () => setChoosing(false) : undefined} />
        ) : (
          <>
            <ScrollView contentContainerStyle={st.content}>
              <View style={st.heading}>
                <View style={st.grow}><Text style={T.kicker}>산책 출발지</Text><Text style={T.section}>{origin.label}</Text></View>
                <PillTabs value={minutes} onChange={setMinutes} items={[{ key: '15', label: '15분' }, { key: '30', label: '30분' }]} />
              </View>
              <View style={st.heading}>
                <View style={st.grow}><Text style={T.cardTitle}>AI 추천 사용</Text><Text style={T.meta}>관심 키워드와 횟수, 주변 장소 후보를 AI에 보내요.</Text></View>
                <Switch accessibilityLabel="AI 추천 사용" value={useAi} onValueChange={setUseAi} trackColor={{ true: C.wine }} />
              </View>
              {error ? (
                <Pressable accessibilityRole="button" onPress={() => setOrigin({ ...origin })} style={st.card}>
                  <Text style={[T.meta, { color: C.danger }]}>{error}</Text><Text style={T.cardTitle}>다시 시도</Text>
                </Pressable>
              ) : course ? (
                <>
                  <Text style={T.cardTitle}>내가 남긴 기록 {course.recordCount}건</Text>
                  {course.keywords.length ? (
                    <View style={st.tags}>{course.keywords.map((k) => <Text key={k.keyword} style={st.tag}>{k.keyword} · {k.count}건</Text>)}</View>
                  ) : <Text style={T.meta}>발견을 기록하면 자주 남긴 키워드가 여기에 모여요.</Text>}
                  <View style={st.divider} />
                  <Text style={T.section}>{stops.length ? `${course.source === 'AI' ? 'AI' : '통계'} 추천 · ${stops.length}곳` : '이 시간 안에 추천할 장소가 없어요'}</Text>
                  <Text style={T.meta}>{course.reason}</Text>
                  {!!stops.length && <Text style={T.meta}>지점 간 직선거리 약 {fmt(course.distanceM)} · 예상 {course.estimatedMinutes}분</Text>}
                  {stops.map((s, i) => (
                    <Pressable key={s.spotId} accessibilityRole="button" accessibilityLabel={`${i + 1}번째 ${s.name} 장소 보기`} onPress={() => openSpot(s.spotId)} style={st.stop}>
                      <View style={st.pin}><Text style={st.pinText}>{i + 1}</Text></View>
                      <View style={st.grow}><Text style={T.cardTitle}>{s.name}</Text><Text style={T.meta}>{i ? '앞 장소' : '출발지'}에서 {fmt(s.legDistanceM)}{s.matchedKeywords.length ? ` · ${s.matchedKeywords.join(' · ')}` : ''}</Text></View>
                    </Pressable>
                  ))}
                </>
              ) : <Text style={T.meta} accessibilityLiveRegion="polite">기록과 주변 장소를 살펴보고 있어요…</Text>}
            </ScrollView>
            <BottomPair secondary={{ label: '출발지 변경', onPress: () => setChoosing(true) }}
              primary={{ label: here ? '이 코스로 걷기' : '첫 장소 보기', disabled: !stops.length, onPress: () => {
                if (!stops.length) return;
                if (!here) return openSpot(stops[0].spotId);
                useCourse.getState().start({ origin, stops });
                router.dismissTo('/map');
              } }} />
          </>
        )}
      </View>
    </KeyboardScreen>
  );
}

function OriginPicker({ select, here, cancel }: {
  select: (value: Origin) => void; here: { lat: number; lng: number } | null; cancel?: () => void;
}) {
  const [places, setPlaces] = useState<PlaceSummary[]>();
  const [error, setError] = useState<string>();
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError(undefined);
    repo.nearbyPlaces().then((p) => { if (active) setPlaces(p); }).catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [retry]);
  const term = query.trim();
  const matches = places?.filter((p) => p.name.includes(term) || p.dong.includes(term)).slice(0, 12);
  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[st.content, { paddingBottom: 40 }]}>
      <View style={st.heading}><Text style={[T.section, st.grow]}>어디서 출발할까요?</Text>{cancel && <Pressable accessibilityRole="button" hitSlop={10} onPress={cancel}><Text style={T.meta}>취소</Text></Pressable>}</View>
      <Text style={T.meta}>위 지도에서 출발점을 누르거나 등록된 장소를 검색하세요.</Text>
      {here && <Pressable accessibilityRole="button" style={st.row} onPress={() => select({ lat: here.lat, lng: here.lng, label: '현재 위치' })}><LocateFixed size={18} color={C.wine} /><Text style={T.cardTitle}>현재 위치에서 출발</Text></Pressable>}
      <View style={st.row}><Search size={18} color={C.inkSub} /><TextInput style={[T.body, st.grow]} value={query} onChangeText={setQuery} placeholder="장소나 동네 이름" accessibilityLabel="출발 장소 검색" /></View>
      {error ? <Pressable accessibilityRole="button" onPress={() => setRetry((n) => n + 1)}><Text style={T.meta}>{error} · 다시 시도</Text></Pressable>
        : !matches ? <Text style={T.meta}>장소를 불러오고 있어요…</Text>
        : !matches.length ? <Text style={T.meta}>등록된 장소가 없어요. 지도에서 출발점을 선택해 주세요.</Text>
        : matches.map((p) => <Pressable key={p.id} accessibilityRole="button" style={st.row} onPress={() => select({ lat: p.lat, lng: p.lng, label: p.name })}>
            <MapPin size={16} color={C.wine} /><View style={st.grow}><Text style={T.cardTitle}>{p.name}</Text><Text style={T.meta}>{p.dong}</Text></View>
          </Pressable>)}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.cream },
  map: { height: '38%', overflow: 'hidden' },
  sheet: { flex: 1, backgroundColor: C.cream },
  content: { paddingHorizontal: LAYOUT.side, paddingTop: 18, paddingBottom: 125, gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { ...T.tag, backgroundColor: C.wineTint, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10, color: C.wine },
  card: { gap: 7, padding: 14, borderRadius: 16, backgroundColor: C.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: C.line },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 2 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: C.surface },
  pin: { minWidth: 29, height: 29, borderRadius: 15, borderWidth: 2, borderColor: C.surface, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  pinText: { ...T.tag, color: '#fff' },
  originPin: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 9, backgroundColor: C.lime },
});
