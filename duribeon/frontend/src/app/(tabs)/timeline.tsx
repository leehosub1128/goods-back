// 타임라인 탭. 동네 타임라인: 이웃들이 나눈 생활 장면(동네)과 내가 남긴 장면(나)을 관찰한 해 순서로 가로로 촤르륵 넘겨 본다.
// 카드는 오른쪽에서 튀어나오며 펼쳐지고, 같은 자리·같은 이웃으로 이어지는 장면에는 '같은 자리, N년 뒤' 같은 이어짐을 단다.
// "자동으로 감상"을 누르면 스토리처럼 몇 초씩 자동으로 넘어간다.
// 들어올 때 동네 도감 책이 펼쳐지며 시작한다(VolumeOpen). 내 동네를 등록했으면 그 반경의 기록만 모은다.
// 왼쪽 위 메뉴(≡)를 누르면 화면이 오른쪽으로 밀려나며 아래의 옆 패널(동네/나·순서·해별·장소별)이 드러나고, 아이콘은 |←로 바뀐다.
// 패널에서 해를 고르면 화면이 돌아오며 그 해로 넘어간다. 오른쪽 위는 스토리 감상.
// 보기를 '지도'로 바꾸면 같은 장면들이 해 순서대로 지도 위에 발자취 그래프로 자라난다(LifeMapReplay).
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AlignLeft, ArrowLeftToLine, AudioLines, ChevronRight, MapPin, Play } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { LifeCarousel } from '@/components/LifeTimeline';
import { MemoryPacks } from '@/components/MemoryPacks';
import { LifeMapReplay } from '@/components/LifeMapReplay';
import { PlaceBackdrop } from '@/components/PlaceBackdrop';
import { placeKind } from '@/components/PlaceMark';
import { addressOf } from '@/lib/location';
import { useMyPlaces } from '@/lib/myPlaces';
import type { PlaceSummary } from '@/data/types';
import { MascotView } from '@/components/MascotView';
import { VolumeOpen } from '@/components/VolumeOpen';
import { usePrefs } from '@/lib/prefs';
import { Segment } from '@/components/ui';
import { linkRecords, neighborhoodRecords, repo, type LifeRecord } from '@/data/repo';
import { useSession } from '@/store';
import { C, LAYOUT, R, T } from '@/theme';

type Source = 'town' | 'me';

export default function Timeline() {
  const inset = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const params = useLocalSearchParams<{ source?: Source; open?: string; view?: 'packs' | 'cards' | 'map' }>();
  const home = usePrefs((s) => s.home);
  const [opening, setOpening] = useState(params.open === '1');
  const opened = useCallback(() => setOpening(false), []);
  const [source, setSource] = useState<Source>(params.source === 'me' ? 'me' : 'town');
  const [order, setOrder] = useState<'old' | 'new'>('old');
  const [view, setView] = useState<'packs' | 'cards' | 'map'>(params.view === 'map' ? 'map' : params.view === 'cards' ? 'cards' : 'packs');
  const [places, setPlaces] = useState<PlaceSummary[]>();
  // 지도 보기를 처음 열 때 장소 좌표를 한 번 받아 온다(나의 기록은 동네 밖 장소도 있다)
  useEffect(() => {
    if (places) return; // 카드 뒤 배경 지도와 '지도에 그리기' 둘 다 장소 좌표를 쓴다
    repo.nearbyPlaces().then(setPlaces).catch(() => setPlaces([]));
  }, [view, places]);
  // 가운데 온 장면의 장소와 주소: 공공 장소는 공공데이터 주소, 아니면 좌표로 찾은 주소
  const mineIds = useMyPlaces((s) => s.ids);
  useEffect(() => { useMyPlaces.getState().load().catch(() => {}); }, []);
  const [cur, setCur] = useState<LifeRecord>();
  const curPlace = useMemo(() => (cur ? places?.find((p) => p.id === cur.placeId) : undefined), [cur?.placeId, places]); // eslint-disable-line react-hooks/exhaustive-deps
  const addrs = useRef(new Map<string, string>());
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    if (!curPlace) return;
    const hit = addrs.current.get(curPlace.id);
    if (hit) { setAddress(hit); return; }
    setAddress(undefined);
    let alive = true;
    repo.place(curPlace.id)
      .then((d) => d?.sources?.find((x) => x.address)?.address ?? addressOf(curPlace.lat, curPlace.lng))
      .catch(() => addressOf(curPlace.lat, curPlace.lng))
      .then((a) => { const v = a ?? `${curPlace.dong} 근처`; addrs.current.set(curPlace.id, v); if (alive) setAddress(v); });
    return () => { alive = false; };
  }, [curPlace?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [town, setTown] = useState<LifeRecord[]>();
  const [mine, setMine] = useState<LifeRecord[]>();
  const [zone, setZone] = useState('우리 동네');
  const [error, setError] = useState<string>();
  // 옆 패널
  const { width } = useWindowDimensions();
  const PANEL = Math.round(width * 0.74);
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const [menu, setMenu] = useState(false);
  const [jump, setJump] = useState<{ year: number; n: number }>();
  const toggle = (open = !menu) => {
    setMenu(open);
    p.value = reduce ? (open ? 1 : 0) : withTiming(open ? 1 : 0, { duration: 520, easing: Easing.bezier(0.23, 1, 0.32, 1) });
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (menu) { toggle(false); return true; } return false; });
    return () => sub.remove();
  }, [menu]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = useAnimatedStyle(() => ({ borderRadius: p.value * 34, transform: [{ translateX: p.value * PANEL }] }));
  const panel = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (1 - p.value) * -40 }] }));

  useFocusEffect(useCallback(() => {
    usePrefs.getState().load().then(() => {
      const h = usePrefs.getState().home;
      if (h) setZone(h.dong);
      return neighborhoodRecords(user, h).then((d) => { setTown(d.records); if (!h && d.places[0]) setZone(d.places[0].dong); setError(undefined); });
    }).catch((e) => setError(e.message));
    repo.myTimeline().then(setMine).catch(() => setMine([]));
  }, [user]));

  const records = (source === 'town' ? town : mine) ?? [];
  const loading = (source === 'town' ? town : mine) == null && !error;
  const years = records.map((r) => r.observedYear);
  const span = years.length ? `${Math.min(...years)} → ${Math.max(...years)}` : '';
  const people = new Set(records.map((r) => r.authorNick)).size;
  const play = (start: number) => router.push({ pathname: '/story', params: { source, start: String(start), order } });
  const byYear = useMemo(() => {
    const m = new Map<number, number>();
    records.forEach((r) => m.set(r.observedYear, (m.get(r.observedYear) ?? 0) + 1));
    const ys = [...m.entries()].sort((a, b) => (order === 'old' ? a[0] - b[0] : b[0] - a[0]));
    return { ys, max: Math.max(1, ...ys.map((y) => y[1])) };
  }, [records, order]);
  const byPlace = useMemo(() => {
    const m = new Map<string, { name: string; n: number }>();
    records.forEach((r) => m.set(r.placeId, { name: r.placeName, n: (m.get(r.placeId)?.n ?? 0) + 1 }));
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 6);
  }, [records]);
  const goYear = (year: number) => { toggle(false); setJump({ year, n: Date.now() }); };

  return (
    <View style={{ flex: 1, backgroundColor: PANEL_BG }}>
      {/* 아래에 깔린 옆 패널 */}
      <Animated.View style={[st.panel, { width: PANEL, paddingTop: inset.top + 14 }, panel]} pointerEvents={menu ? 'auto' : 'none'}>
        <ScrollView contentContainerStyle={{ paddingBottom: 60, gap: 18 }} showsVerticalScrollIndicator={false}>
          <Text style={[T.display, { fontSize: 26, lineHeight: 32 }]}>시간{'\n'}건너가기</Text>
          <View style={{ gap: 8 }}>
            <Segment value={source} onChange={setSource} items={[{ key: 'town', label: '동네' }, { key: 'me', label: '나' }]} />
            <Segment value={order} onChange={setOrder} items={[{ key: 'old', label: '오래된 순' }, { key: 'new', label: '최근 순' }]} />
            <Segment value={view} onChange={setView} items={[{ key: 'packs', label: '기억 팩' }, { key: 'cards', label: '카드' }, { key: 'map', label: '지도' }]} />
          </View>
          {byYear.ys.length > 0 && (
            <View style={{ gap: 4 }}>
              <Text style={st.panelHead}>해별 장면</Text>
              {byYear.ys.map(([y, n]) => (
                <Pressable key={y} onPress={() => goYear(y)} accessibilityRole="button" accessibilityLabel={`${y}년 장면 ${n}개로`} style={({ pressed }) => [st.yearRow, pressed && { backgroundColor: 'rgba(96,17,26,0.06)' }]}>
                  <Text style={st.yearTxt}>{y}</Text>
                  <View style={st.yearTrack}><View style={[st.yearFill, { width: `${(n / byYear.max) * 100}%` }]} /></View>
                  <Text style={[T.tag, { color: C.inkSub, width: 22, textAlign: 'right' }]}>{n}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {byPlace.length > 0 && (
            <View style={{ gap: 4 }}>
              <Text style={st.panelHead}>장소별</Text>
              {byPlace.map(([id, v]) => (
                <Pressable key={id} onPress={() => router.push({ pathname: '/lifeline/[id]', params: { id, book: '1', name: v.name } })} accessibilityRole="button" style={({ pressed }) => [st.placeRow, pressed && { backgroundColor: 'rgba(96,17,26,0.06)' }]}>
                  <Text style={[T.cardTitle, { flex: 1, fontSize: 15 }]} numberOfLines={1}>{v.name}</Text>
                  <Text style={[T.tag, { color: C.inkSub }]}>{v.n}</Text>
                  <ChevronRight size={16} color={C.inkMute} />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </Animated.View>

      {/* 위에 덮인 타임라인 화면: 메뉴를 누르면 오른쪽으로 밀려난다 */}
      <Animated.View style={[st.page, page]}>
      {/* 뒤에 깔린 동네 지도: 가운데 온 장면의 장소로 날아가 핀을 꽂는다(카드로 넘기기에서만) */}
      {view === 'cards' && records.length > 0 && curPlace && <PlaceBackdrop at={curPlace} kind={placeKind(curPlace, mineIds)} />}
      <ScrollView contentContainerStyle={{ paddingBottom: 150 }} scrollEnabled={!menu}>
        <View style={[st.topBar, { paddingTop: inset.top + 8 }]}>
          <Pressable onPress={() => toggle()} accessibilityRole="button" accessibilityLabel={menu ? '패널 닫기' : '타임라인 메뉴 열기'} style={st.roundBtn}>
            <MorphIcon p={p} />
          </Pressable>
          {records.length > 0 && (
            <Pressable onPress={() => play(0)} accessibilityRole="button" accessibilityLabel="스토리로 감상하기" style={st.roundBtn}>
              <AudioLines size={20} color={C.ink} />
            </Pressable>
          )}
        </View>
        <View style={st.intro}>
          <Text style={T.kicker}>{zone} · {source === 'town' ? '동네 타임라인' : '나의 타임라인'}</Text>
          <Text style={[T.display, { fontSize: 32, lineHeight: 42 }]}>
            {loading ? ' ' : records.length ? (source === 'town' ? `${span}\n이웃 ${people}명이 나눈 일상` : `${span}\n내가 지나온 장면들`) : '아직 나눈\n기억이 없어요'}
          </Text>
          <Text style={[T.body, { color: C.inkSub }]}>같은 장소가 누군가에게는 놀던 곳, 누군가에게는 출근길이었어요. 옆으로 넘겨 시간을 건너가요.</Text>
          {error && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
          {records.length > 0 && (
            <Pressable onPress={() => play(0)} accessibilityRole="button" style={st.story}>
              <Play size={16} color={C.lime} fill={C.lime} />
              <Text style={[T.button, { color: '#fff', fontSize: 15 }]}>스토리로 감상하기 · {records.length}장면</Text>
            </Pressable>
          )}
          {records.length > 0 && (
            <View style={{ marginTop: 6 }}>
              <Segment value={view} onChange={setView} items={[{ key: 'packs', label: '기억 팩' }, { key: 'cards', label: '카드' }, { key: 'map', label: '지도' }]} />
            </View>
          )}
        </View>

        {loading ? (
          <DuriLoading text="동네의 시간을 펼치고 있어요" />
        ) : records.length && view === 'map' ? (
          places ? <LifeMapReplay key={source} entries={records} places={places} jump={jump} /> : <DuriLoading text="지도를 펼치고 있어요" />
        ) : records.length && view === 'packs' ? (
          <MemoryPacks key={source} entries={records} onPlay={play} onShare={(y) => router.push({ pathname: '/moment', params: { year: String(y), source } })} />
        ) : records.length ? (
          <View style={{ gap: 10 }}>
          {curPlace && (
            <Pressable onPress={() => router.push({ pathname: '/lifeline/[id]', params: { id: curPlace.id, name: curPlace.name } })} accessibilityRole="button"
              accessibilityLabel={`${curPlace.name}${address ? `, ${address}` : ''}, 이 자리의 시간 보기`} style={st.where}>
              <View style={st.whereIcon}><MapPin size={16} color={C.lime} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[T.cardTitle, { fontSize: 15 }]} numberOfLines={1}>{curPlace.name}</Text>
                <Text style={[T.meta, { fontSize: 13 }]} numberOfLines={1} selectable>{address ?? '주소를 찾고 있어요'}</Text>
              </View>
              <ChevronRight size={18} color={C.inkSub} />
            </Pressable>
          )}
          <LifeCarousel
            onCurrent={setCur}
            key={source}
            entries={records}
            newestFirst={order === 'new'}
            showPlace
            links={source === 'town' ? linkRecords(records) : undefined}
            onPlay={play}
            jump={jump}
          />
          </View>
        ) : null}

        <View style={st.end}>
          <MascotView mode="look" style={{ width: 110, height: 110 }} />
          <Text style={[T.display, { textAlign: 'center', fontSize: 26, lineHeight: 34 }]}>당신의 기억이{'\n'}다음 장면이 돼요</Text>
          <Text style={[T.body, { textAlign: 'center', color: C.inkSub }]}>이 동네에서 보낸 하루를 한 줄로 남기면, 이웃의 타임라인에 이어져요.</Text>
          <Pressable onPress={() => router.push('/record/new')} style={st.cta} accessibilityRole="button">
            <Text style={[T.button, { color: '#fff' }]}>내 기억 남기기</Text>
          </Pressable>
        </View>
      </ScrollView>
      {menu && <Pressable style={StyleSheet.absoluteFill} onPress={() => toggle(false)} accessibilityLabel="패널 닫기" />}
      </Animated.View>
      {opening && <VolumeOpen title={home?.dong ?? zone} sub={source === 'town' ? '동네 타임라인' : '나의 타임라인'} onDone={opened} />}
    </View>
  );
}

/** ≡ → |← : 두 아이콘이 돌며 바뀐다 */
function MorphIcon({ p }: { p: SharedValue<number> }) {
  const a = useAnimatedStyle(() => ({ opacity: 1 - p.value, transform: [{ rotate: `${p.value * 90}deg` }, { scale: interpolate(p.value, [0, 1], [1, 0.6]) }] }));
  const b = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ rotate: `${(1 - p.value) * -90}deg` }, { scale: interpolate(p.value, [0, 1], [0.6, 1]) }] }));
  return (
    <View style={{ width: 22, height: 22 }}>
      <Animated.View style={[StyleSheet.absoluteFill, a]}><AlignLeft size={22} color={C.ink} /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, b]}><ArrowLeftToLine size={22} color={C.ink} /></Animated.View>
    </View>
  );
}

const PANEL_BG = '#ECE3D8';

const st = StyleSheet.create({
  where: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: LAYOUT.side, padding: 10, paddingRight: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.92)', boxShadow: '0 6px 16px rgba(60,10,16,0.10)' } as object,
  whereIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  page: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#F3EADF', overflow: 'hidden', boxShadow: '-12px 0 30px rgba(60,10,16,0.12)' } as object,
  panel: { position: 'absolute', left: 0, top: 0, bottom: 0, paddingHorizontal: LAYOUT.side },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 40 },
  panelHead: { ...T.tag, fontSize: 13, color: C.inkSub, marginBottom: 4 },
  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 8, borderRadius: 12 },
  yearTxt: { fontFamily: 'Pretendard-Bold', fontSize: 18, color: C.ink, width: 52 },
  yearTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(96,17,26,0.08)', overflow: 'hidden' },
  yearFill: { height: 6, borderRadius: 3, backgroundColor: C.wine },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 8, borderRadius: 12 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: LAYOUT.side - 4, marginBottom: 6 },
  roundBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FBF7F2', borderWidth: 1, borderColor: 'rgba(60,10,16,0.08)', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(60,10,16,0.06)' } as object,
  intro: { paddingHorizontal: LAYOUT.side, gap: 10, paddingBottom: 4 },
  end: { alignItems: 'center', gap: 10, paddingHorizontal: LAYOUT.side * 1.5, marginTop: 36 },
  story: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 44, paddingHorizontal: 18, borderRadius: R.pill, backgroundColor: C.wine, marginTop: 4 },
  cta: { height: 54, borderRadius: R.pill, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginTop: 6 },
});
