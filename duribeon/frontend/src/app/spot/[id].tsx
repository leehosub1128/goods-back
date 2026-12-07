// 탐험지점 안내(Figma 04): 지도 위로 올라오는 시트. 상태·거리, 설명, 이곳에서 찾을 수 있는 요소(유형 5종), 공동 미션, 길 안내·여기서 기록하기.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomPair, CATEGORY_ICON } from '@/components/Page';
import { RoundButton } from '@/components/ui';
import type { Mission } from '@/data/account';
import { publicPlaces } from '@/data/publicPlaces';
import { distanceM, repo } from '@/data/repo';
import { CATEGORIES, type DuriRecord, type PlaceSummary } from '@/data/types';
import { useHere } from '@/lib/location';
import { C, EASE, F, LAYOUT, R, T } from '@/theme';

const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);
const STATUS = { RECORDED: '기록 완료', VISITED: '방문', UNVISITED: '미발견' } as const;

export default function SpotGuide() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Guide key={id} id={id} />;
}

function Guide({ id }: { id: string }) {
  const inset = useSafeAreaInsets();
  const here = useHere();
  const [place, setPlace] = useState<PlaceSummary>();
  const [records, setRecords] = useState<DuriRecord[]>([]);
  const [mission, setMission] = useState<Mission>();
  const [error, setError] = useState<string>();
  const [gallery, setGallery] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);

  useFocusEffect(useCallback(() => {
    Promise.all([repo.place(id), repo.placeRecords(id), repo.missions(id)])
      .then(([p, rs, ms]) => { setPlace(p); setRecords(rs); setMission(ms.find((m) => !m.complete) ?? ms[0]); })
      .catch((e) => setError(e.message));
  }, [id]));

  const status = place?.status ?? (place?.foundByMe ? 'RECORDED' : 'UNVISITED');
  const pub = records.filter((r) => r.visibility === 'public');
  const count = (k: string) => pub.filter((r) => r.category === k).length;
  const found = CATEGORIES.filter((k) => count(k.key) > 0).length;
  const people = new Set(pub.map((r) => r.authorNick)).size;
  const available = (url: string) => !!url && !failed.includes(url);
  const official = place?.sources?.map(s => s.image).find(url => url && available(url));
  const recordPhoto = records.map(r => r.photo).find(p => p && available(String(typeof p === 'object' ? p.uri : p)));
  const fetchGallery = !!place?.sources?.some(s => s.source === 'TOUR') && !official && !recordPhoto;
  useEffect(() => {
    if (!fetchGallery) return;
    let active = true;
    publicPlaces.forSpot(id).then(d => {
      if (active && d) setGallery([d.place.image, d.place.thumbnail, ...d.images].filter((u): u is string => !!u));
    }).catch(() => {});
    return () => { active = false; };
  }, [fetchGallery, id]);
  const officialPhoto = official || gallery.find(available);
  const cover = officialPhoto ? { uri: officialPhoto } : recordPhoto;
  const photoKey = String(typeof cover === 'object' ? cover.uri : cover);
  const Icon = CATEGORY_ICON[place?.category ?? 'FACILITY'];

  return (
    <View style={{ flex: 1 }}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} accessibilityLabel="닫기" />
      <View style={{ position: 'absolute', top: inset.top + 8, left: LAYOUT.side - 4 }}><RoundButton kind="close" glass /></View>

      <Animated.View entering={SlideInDown.duration(420).easing(EASE).reduceMotion(ReduceMotion.System)} style={[st.sheet, { top: inset.top + 130 }]}>
        <LinearGradient colors={['rgba(251,244,238,0.92)', 'rgba(244,236,226,0.97)']} style={[StyleSheet.absoluteFill, { borderTopLeftRadius: 32, borderTopRightRadius: 32 }]} />
        <View style={st.handle} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: 140, gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={st.thumb}>
              <Icon size={32} color={C.wine} />
              {cover && <Image key={photoKey} source={cover} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setFailed(prev => [...prev, photoKey])} />}
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <View style={[st.tag, status === 'RECORDED' ? { backgroundColor: C.wine } : status === 'VISITED' ? { backgroundColor: C.lime } : { backgroundColor: 'rgba(96,17,26,0.08)' }]}>
                  <Text style={[T.tag, { fontSize: 11, color: status === 'RECORDED' ? '#fff' : C.wine }]}>{STATUS[status]}</Text>
                </View>
                {place && here && <View style={[st.tag, { backgroundColor: '#fff' }]}><Text style={[T.tag, { fontSize: 11, color: C.ink }]}>{place.dong} · {fmt(distanceM(here, place))}</Text></View>}
              </View>
              <Text style={[T.display, { fontSize: 26, lineHeight: 32 }]}>{place?.name ?? ' '}</Text>
            </View>
          </View>
          {officialPhoto && <Text style={T.meta}>사진 · 한국관광공사 (공공누리 제1유형)</Text>}
          {error && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
          {!!place?.description && <Text style={[T.body, { color: C.inkSub }]}>{place.description}</Text>}

          <Text style={T.section}>이곳에서 찾을 수 있는 요소 <Text style={[T.meta, { fontSize: 14 }]}>{found} / {CATEGORIES.length}</Text></Text>
          <View style={st.grid}>
            {CATEGORIES.map((k) => {
              const n = count(k.key);
              const Icon = CATEGORY_ICON[k.key];
              return (
                <View key={k.key} style={[st.el, n ? st.elOn : st.elOff]}>
                  <View style={[st.elIcon, n ? { backgroundColor: C.wine } : { backgroundColor: 'rgba(96,17,26,0.06)' }]}><Icon size={16} color={n ? C.lime : C.inkMute} strokeWidth={2} /></View>
                  <View>
                    <Text style={[T.tag, { fontSize: 13, color: n ? C.ink : C.inkSub }]}>{k.label}</Text>
                    <Text style={[T.meta, { fontSize: 11, lineHeight: 15 }]}>{n ? `발견 ${n}장` : '아직 없음'}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {mission && (
            <View style={st.mission}>
              <Text style={[T.meta, { fontSize: 12 }]}>공동 미션{people ? ` · 이웃 ${people}명` : ''}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={[T.cardTitle, { flex: 1 }]} numberOfLines={1}>{mission.title}</Text>
                <Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>{mission.progress}/{mission.target}</Text>
              </View>
              <View style={st.track}><View style={[st.fill, { width: `${(mission.progress / Math.max(1, mission.target)) * 100}%` }]} /></View>
            </View>
          )}

          {pub.length > 0 && (
            <Pressable onPress={() => router.replace(`/place/${id}`)} accessibilityRole="button" style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center' }}>
              <Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>이웃의 기억 {pub.length}개 모두 보기 ›</Text>
            </Pressable>
          )}
        </ScrollView>
        <BottomPair
          secondary={{ label: '길 안내', disabled: !place, onPress: () => place && Linking.openURL(`https://map.kakao.com/link/to/${encodeURIComponent(place.name)},${place.lat},${place.lng}`) }}
          primary={{ label: '여기서 기록하기', onPress: () => router.replace({ pathname: '/capture', params: { placeId: id } }) }}
        />
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  // 안드로이드는 블러가 없어 지도 글자가 비친다: 시트 바탕을 거의 불투명한 크림으로 깐다
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden', backgroundColor: 'rgba(251,246,240,0.97)', boxShadow: '0 -8px 30px rgba(60,10,16,0.12)' } as object,
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(96,17,26,0.18)', marginTop: 10, marginBottom: 14 },
  thumb: { width: 66, height: 66, borderRadius: 16, overflow: 'hidden', backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  tag: { height: 24, paddingHorizontal: 10, borderRadius: R.pill, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  el: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16 },
  elOn: { backgroundColor: '#fff', boxShadow: '0 1px 2px rgba(60,10,16,0.04), 0 6px 16px rgba(60,10,16,0.06)' } as object,
  elOff: { borderWidth: 1.2, borderColor: 'rgba(96,17,26,0.25)', borderStyle: 'dashed' },
  elIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  mission: { padding: 16, gap: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.75)' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(96,17,26,0.10)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.wine },
});
void F;
