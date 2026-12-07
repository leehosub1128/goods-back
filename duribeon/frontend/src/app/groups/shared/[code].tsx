// 공유받은 도감: 다른 커뮤니티가 공유 코드로 보여 준 추억 지도와 도감을 읽기 전용으로 구경한다.
// 관찰 순서대로 장소 사이에 선을 그리고 각 장소의 사진 핀을 표시한다.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BookOpen, Check } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { GroupDex } from '@/components/GroupDex';
import { GroupPin } from '@/components/GroupPin';
import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import { fitView, footprintGraph } from '@/components/map/graphMotion';
import type { LL, MapMarker } from '@/components/map/types';
import { Backdrop, Button, RoundButton, Segment } from '@/components/ui';
import { groups, supportedDexEndpoints, type Group, type GroupRecord, type SharedGroup } from '@/data/groups';
import { C, LAYOUT, R, T } from '@/theme';

const SHARED_COLOR = '#3B5BA5'; // 남의 도감은 우리 색과 구분되는 파랑

export default function SharedDex() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const inset = useSafeAreaInsets();
  const [g, setG] = useState<SharedGroup>();
  const [error, setError] = useState<string>();
  const [tab, setTab] = useState<'map' | 'dex'>('map');
  const [mine, setMine] = useState<Group[]>([]);
  const [added, setAdded] = useState<number[]>([]);
  const [reveal, setReveal] = useState(0);
  const [mapReady, setMapReady] = useState(false); // 지도가 다 뜬 뒤에 자라나기 시작한다
  const win = useWindowDimensions();
  useEffect(() => { if (tab !== 'map' || !g) setMapReady(false); }, [tab, g]); // 지도가 내려가면 다음에 다시 기다린다

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setG(undefined); setError(undefined); setMine([]); setAdded([]);
    groups.shared(code, signal).then(data => {
      if (!signal.aborted) { setReveal(0); setG(data); }
    }).catch(e => { if (!signal.aborted) setError(e.message); });
    supportedDexEndpoints().then(async ({ follow }) => {
      if (!follow || signal.aborted) return;
      const rooms = await groups.list(signal);
      if (!signal.aborted) setMine(rooms);
    }).catch(() => {});
    return () => controller.abort();
  }, [code]));

  // 시간 순서대로 하나씩
  useEffect(() => {
    const n = g?.records.length ?? 0;
    if (!n || tab !== 'map' || !mapReady) return;
    let i = 0;
    const t = setInterval(() => { i += 1; setReveal(i); if (i >= n) clearInterval(t); }, Math.max(380, Math.min(700, 6000 / n))); // 점이 날아가 앉는 게 보이게
    return () => clearInterval(t);
  }, [g, tab, mapReady]);
  const shown = useMemo(() => (g?.records ?? []).slice(0, reveal), [g, reveal]);
  const still = useReducedMotion();
  const graph = useMemo(() => footprintGraph(shown, `shared-${code}`, SHARED_COLOR, still), [shown, code, still]);
  const spots = useMemo(() => {
    const m = new Map<string, GroupRecord[]>();
    shown.forEach((r) => m.set(r.placeId, [...(m.get(r.placeId) ?? []), r]));
    return [...m.values()];
  }, [shown]);

  if (error) return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <View style={[st.center, { paddingTop: inset.top }]}>
        <DuriSays vertical mode="sleep" size={110} text={error} />
        <Button tone="secondary" label="내 방 목록" onPress={() => router.canGoBack() ? router.back() : router.replace('/groups')} />
      </View>
    </View>
  );
  if (!g) return <View style={{ flex: 1, backgroundColor: C.cream, justifyContent: 'center' }}><DuriLoading text="다른 동네의 도감을 펼치고 있어요" /></View>;

  const all = g.records;
  const view = fitView(all.map((r) => [r.lng, r.lat] as LL), win.width - LAYOUT.side * 2, 360, 44, 16, 10);
  const newest = shown[shown.length - 1];
  const markers: MapMarker[] = spots.map((rs) => ({
    id: rs[0].placeId, lngLat: [rs[0].lng, rs[0].lat],
    onPress: () => router.push({ pathname: '/lifeline/[id]', params: { id: rs[0].placeId, name: rs[0].placeName } }),
    children: <Animated.View entering={ZoomIn.delay(420).springify().damping(9).reduceMotion(ReduceMotion.System)}><GroupPin photo={[...rs].reverse().find((r) => r.photo)?.photo} count={rs.length} color={SHARED_COLOR} on={rs.includes(newest!) && reveal < all.length} /></Animated.View>,
  }));

  const follow = async (id: number) => {
    try { await groups.follow(String(id), g.shareCode); setAdded((xs) => [...xs, id]); } catch (e) { setError((e as Error).message); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: 60, gap: 16 }}>
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 6 }}>
          <RoundButton kind="back" glass />
          <View style={st.badge}><BookOpen size={13} color="#fff" /><Text style={[T.tag, { color: '#fff', fontSize: 12 }]}>공유받은 도감 · 구경만 할 수 있어요</Text></View>
          <Text style={T.display}>{g.name}의{'\n'}우리 도감</Text>
          <Text style={T.meta}>친구 {g.memberCount}명 · 장면 {g.recordCount}개 · 코드 {g.shareCode}</Text>
        </View>

        <View style={{ paddingHorizontal: LAYOUT.side }}>
          <Segment value={tab} onChange={next => { if (next !== tab) { setReveal(0); setTab(next); } }} items={[{ key: 'map', label: '추억 지도' }, { key: 'dex', label: '도감' }]} />
        </View>

        {tab === 'map' ? (
          <View style={{ gap: 8 }}>
            <View style={st.mapBox}>
              <TownMap key={g.shareCode} mapStyle={townStyle} initialView={{ center: view.center, zoom: view.zoom, pitch: 0, bearing: 0 }}
                trail={[]} trailColor={SHARED_COLOR} graph={graph} markers={markers} dragPan minZoom={10} attributionBottom={8}
                onReady={() => setMapReady(true)} onPress={() => {}} onMove={() => {}} onIdle={() => {}} />
              {newest && reveal < all.length && (
                <Animated.View key={newest.id} entering={FadeIn} style={st.now}><Text style={[T.tag, { color: '#fff' }]}>{newest.observedYear} · {newest.placeName}</Text></Animated.View>
              )}
            </View>
            <Text style={[T.meta, { paddingHorizontal: LAYOUT.side }]}>{g.name}이(가) 걸어온 순서대로 발자취가 이어져요. 핀을 누르면 그 자리의 시간을 볼 수 있어요.</Text>
          </View>
        ) : <GroupDex records={g.records} emptyText="아직 공유된 장면이 없어요" />}

        {/* 내 커뮤니티에 담기 */}
        {mine.length > 0 && (
          <View style={{ paddingHorizontal: LAYOUT.side, gap: 8 }}>
            <Text style={T.section}>내 커뮤니티에 이 도감 담기</Text>
            {mine.map((m) => {
              const done = added.includes(m.id);
              return (
                <Pressable key={m.id} disabled={done} onPress={() => follow(m.id)} accessibilityRole="button" style={[st.row, done && { backgroundColor: 'rgba(197,230,74,0.35)' }]}>
                  <Text style={[T.cardTitle, { flex: 1 }]} numberOfLines={1}>{m.name}</Text>
                  {done ? <Animated.View entering={ZoomIn}><Check size={20} color={C.wine} strokeWidth={3} /></Animated.View> : <Text style={[T.tag, { color: C.wine }]}>담기</Text>}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: SHARED_COLOR, marginTop: 4 },
  mapBox: { height: 360, marginHorizontal: LAYOUT.side, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F3ECE3' },
  now: { position: 'absolute', left: 10, top: 10, height: 30, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: SHARED_COLOR, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.85)' },
});
