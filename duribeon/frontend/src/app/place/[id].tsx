// 장소 이야기(기획 5·6): 같은 장소에 모인 여러 사람의 기록, 그리고 시기·시선 비교.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera, ChevronRight, History, MapPin, Navigation, Repeat, Share2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecordCard, RecordPhoto } from '@/components/RecordCard';
import { BottomBar, Button, Card, GlassFill, RoundButton, Segment } from '@/components/ui';
import { publicPlaces, type PublicPlaceDetail } from '@/data/publicPlaces';
import { repo, type PlaceSource } from '@/data/repo';
import { ERAS, eraOf, type DuriRecord, type PlaceSummary } from '@/data/types';
import { useSession } from '@/store';
import { C, F, LAYOUT, R, T, no } from '@/theme';

const DARK = '#1A090D';

/** 사진 빛깔로 은은하게 번지는 배경: 흐린 사진이 천천히 부풀었다 가라앉는다(Unplayed의 움직이는 앰비언트 글로우) */
function AmbientGlow({ src }: { src: NonNullable<DuriRecord['photo']> }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true, undefined, ReduceMotion.System); }, [v]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1.25 + v.value * 0.12 }, { translateY: 40 + v.value * 20 }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, a]}><Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={50} /></Animated.View>;
}

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const heroH = Math.round(useWindowDimensions().height * 0.5);
  const user = useSession((s) => s.user);
  const [place, setPlace] = useState<PlaceSummary>();
  const [records, setRecords] = useState<DuriRecord[]>([]);
  const [error, setError] = useState<string>();
  const [mode, setMode] = useState<'time' | 'people'>('time');
  const [official, setOfficial] = useState<PublicPlaceDetail>();
  const [sources, setSources] = useState<PlaceSource[]>([]);

  useFocusEffect(
    useCallback(() => {
      repo.place(id).then(setPlace).catch((e) => setError(e.message));
      repo.placeRecords(id).then(setRecords).catch((e) => setError(e.message));
      publicPlaces.forSpot(id).then(setOfficial).catch(() => setOfficial(undefined)); // 공공데이터는 없어도 된다
      repo.sources(id).then(setSources).catch(() => setSources([]));
    }, [id, user]),
  );

  const pub = records.filter((r) => r.visibility !== 'private');
  const years = records.map((r) => r.observedYear);
  const span = !years.length ? '–' : Math.min(...years) === Math.max(...years) ? `${years[0]}` : `${Math.min(...years)} – ${Math.max(...years)}`;
  const filled = ERAS.filter((e) => pub.some((r) => eraOf(r.observedYear)?.key === e.key));
  const empty = ERAS.filter((e) => !filled.includes(e));
  // 주민 사진이 먼저, 없으면 공공데이터 대표 사진
  const cover = records.find((r) => r.photo)?.photo ?? (official?.images[0] ? { uri: official.images[0] } : undefined);
  const authors = new Set(records.map((r) => r.authorNick)).size;

  // 비교 짝: 시기 = 가장 오래된 기록 vs 가장 최근 기록 / 시선 = 서로 다른 두 사람의 기록
  const byTime = [...records].sort((a, b) => a.observedYear - b.observedYear);
  const timePair = byTime.length >= 2 && byTime[0].observedYear !== byTime[byTime.length - 1].observedYear ? [byTime[0], byTime[byTime.length - 1]] : null;
  const other = records.find((r) => r.authorNick !== records[0]?.authorNick);
  const peoplePair = records[0] && other ? [records[0], other] : null;
  const clipPaths = records.flatMap(r => r.videoPath ?? []);
  const pair = mode === 'time' ? timePair : peoplePair;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} style={{ backgroundColor: C.cream }}>
        {/* Unplayed식 상세: 사진이 위를 채우고 사진 빛깔로 번지는 어두운 바탕 위에 이름·버튼·소개·정보 표 */}
        <View style={{ height: heroH }}>
          {cover ? (
            <>
              <AmbientGlow src={cover} />
              <Image source={cover} style={StyleSheet.absoluteFill} contentFit="cover" />
            </>
          ) : (
            <LinearGradient colors={['#3A1A1F', DARK]} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <MapPin size={64} color={C.lime} strokeWidth={1.6} />
            </LinearGradient>
          )}
          <LinearGradient colors={['rgba(20,6,9,0.35)', 'rgba(20,6,9,0)', 'rgba(26,9,13,0.35)', DARK]} locations={[0, 0.22, 0.62, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: inset.top + 4, left: LAYOUT.side - 4 }}><RoundButton glass /></View>
          <View style={st.heroText}>
            <Text style={st.heroName}>{place?.name ?? ' '}</Text>
            <Text style={st.heroSub}>{place ? `${place.kind ?? '동네 장소'} · ${place.dong}` : ' '}</Text>
            <Text style={st.heroMeta}>{records.length ? `기록 ${records.length}건 · 이웃 ${authors}명 · ${span}` : '아직 기록이 없는 장소'}</Text>
          </View>
        </View>
        <View style={st.dark}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => router.push({ pathname: '/capture', params: { placeId: id } })} accessibilityRole="button" style={st.glassBtn}>
              <GlassFill radius={22} tone="night" /><Camera size={16} color="#fff" /><Text style={[T.button, { color: '#fff', fontSize: 15 }]}>여기서 기록하기</Text>
            </Pressable>
            <Pressable onPress={() => place && Linking.openURL(`https://map.kakao.com/link/to/${encodeURIComponent(place.name)},${place.lat},${place.lng}`)} accessibilityRole="button" accessibilityLabel="길 안내" style={st.glassRound}>
              <GlassFill radius={22} tone="night" /><Navigation size={18} color="#fff" />
            </Pressable>
            <Pressable onPress={() => router.push({ pathname: '/moment', params: { placeId: id } })} accessibilityRole="button" accessibilityLabel="이 자리 이야기 공유" style={st.glassRound}>
              <GlassFill radius={22} tone="night" /><Share2 size={18} color="#fff" />
            </Pressable>
          </View>
          {!!(official?.overview || place?.description) && (
            <View>
              <Text style={st.desc} numberOfLines={3}>{official?.overview || place?.description}</Text>
              <LinearGradient colors={['rgba(26,9,13,0)', DARK]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 22 }} pointerEvents="none" />
            </View>
          )}
          <Text style={st.tableTitle}>장소 정보</Text>
          {[
            ['주소', sources.find((x) => x.address)?.address ?? place?.dong],
            ['종류', [...new Set([place?.kind, ...sources.map((x) => x.category)].filter(Boolean))].join(' · ') || undefined],
            ['시설', sources.find((x) => x.facilities)?.facilities ?? undefined],
            ['처음 남긴 해', years.length ? `${Math.min(...years)}년` : undefined],
            ['기억', `${records.length}개`],
            ['함께한 이웃', `${authors}명`],
            ['도감 번호', place ? no(place.no) : undefined],
            ['출처', official?.source ?? (sources.length ? (sources[0].source === 'PARK' ? '전국도시공원정보표준데이터' : '한국관광공사') : '주민 기록')],
          ].filter(([, v]) => v).map(([k, v]) => (
            <View key={k} style={st.row}>
              <Text style={st.rowK}>{k}</Text>
              <Text style={st.rowV} numberOfLines={2}>{v}</Text>
            </View>
          ))}
        </View>
        <LinearGradient colors={[DARK, C.cream]} style={{ height: 48 }} />

        {error && <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>}

        {/* 핵심: 이 자리에 쌓인 생활 장면을 시간 순서로 감상한다 */}
        <Pressable accessibilityRole="button" onPress={() => router.push(`/lifeline/${id}`)} style={({ pressed }) => [st.lifeline, pressed && { opacity: 0.9 }]}>
          <History size={22} color={C.wine} />
          <View style={{ flex: 1 }}>
            <Text style={[T.cardTitle, { color: C.wine }]}>이 자리의 시간 넘겨 보기</Text>
            <Text style={[T.meta, { color: C.wine }]}>{records.length ? `${span} · ${records.length}개의 장면을 해 순서로` : '첫 장면을 남기면 시간이 쌓여요'}</Text>
          </View>
          <ChevronRight size={20} color={C.wine} />
        </Pressable>

        <Card style={st.eras}>
          <View style={{ flex: 1 }}>
            <Text style={T.cardTitle}>시기 조각 {filled.length} / {ERAS.length}</Text>
            <Text style={T.meta}>{empty.length ? `${empty.map((e) => e.label).join('·')} 기억이 비어 있어요` : '모든 시기가 채워졌어요'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {ERAS.map((e) => (
              <View key={e.key} accessibilityLabel={`${e.label} ${filled.includes(e) ? '채움' : '비어 있음'}`} style={[st.dot, filled.includes(e) ? { backgroundColor: C.lime, borderColor: C.wine } : { backgroundColor: C.wineTint, borderColor: C.line }]} />
            ))}
          </View>
        </Card>

        {official && (
          <Pressable accessibilityRole="button" accessibilityLabel={`${official.place.title} 공공데이터 소개 보기`} onPress={() => router.push(`/public/${official.place.contentId}`)}>
            <Card style={st.official}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={T.cardTitle}>이곳 소개 · {official.place.typeLabel}</Text>
                <Text style={[T.tag, { color: C.wine }]}>자세히</Text>
              </View>
              {official.images.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {official.images.slice(0, 6).map((u) => <Image key={u} source={{ uri: u }} style={st.thumb} contentFit="cover" />)}
                </ScrollView>
              )}
              {!!official.overview && <Text style={T.meta} numberOfLines={3}>{official.overview}</Text>}
              {sources.length > 0 && (
                <View style={{ gap: 2 }}>
                  {/* 공원 데이터와 TourAPI가 같은 곳을 가리키면 종류는 모으고 주소는 한 번만 */}
                  <Text style={[T.meta, { color: C.ink }]}>
                    {[...new Set(sources.map((x) => x.category).filter(Boolean))].join(' · ')}
                    {sources.find((x) => x.facilities)?.facilities ? ` · 시설 ${sources.find((x) => x.facilities)!.facilities}` : ''}
                  </Text>
                  {!!sources.find((x) => x.address)?.address && <Text style={T.meta} numberOfLines={1}>{sources.find((x) => x.address)!.address}</Text>}
                </View>
              )}
              <Text style={[T.meta, { fontSize: 11 }]}>출처: {official.source}{sources[0]?.sourceUpdated ? ` · ${String(sources[0].sourceUpdated).slice(0, 4)}.${String(sources[0].sourceUpdated).replace(/-/g, '').slice(4, 6)} 기준` : ''}</Text>
            </Card>
          </Pressable>
        )}

        {/* 공공데이터 출처: 공원(전국도시공원정보표준데이터)·관광(한국관광공사) */}
        {!official && !!place?.sources?.length && (
          <Card style={st.official}>
            {place.sources.map((src, i) => (
              <View key={i} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={st.srcTag}><Text style={[T.tag, { fontSize: 11, color: C.wine }]}>{src.source === 'PARK' ? '공원' : src.category || '관광'}</Text></View>
                  <Text style={[T.cardTitle, { flex: 1 }]} numberOfLines={1}>{src.sourceName}</Text>
                </View>
                {!!src.address && <Text style={T.meta}>{src.address}</Text>}
                {!!src.facilities && <Text style={[T.meta, { fontSize: 12 }]} numberOfLines={2}>시설 · {src.facilities}</Text>}
                <Text style={[T.meta, { fontSize: 11 }]}>출처: {src.source === 'PARK' ? '전국도시공원정보표준데이터' : '한국관광공사'}</Text>
              </View>
            ))}
            {records.length === 0 && <Text style={[T.meta, { color: C.wine }]}>아직 이웃의 기억이 없는 곳이에요. 첫 장면을 남겨 보세요.</Text>}
          </Card>
        )}

        {/* 기획 6: 기록을 비교해 장소의 가치를 발견한다 */}
        <View style={{ paddingHorizontal: LAYOUT.side, marginTop: 24, gap: 12 }}>
          <Text style={T.section}>비교해 보기</Text>
          <Segment value={mode} onChange={setMode} items={[{ key: 'time', label: '그때와 지금' }, { key: 'people', label: '여러 사람의 시선' }]} />
          {records.filter((r) => r.photo).length >= 1 && (
            <Button tone="secondary" icon={<Repeat size={18} color={C.wine} />} label="옛 모습과 지금 겹쳐 보기" onPress={() => router.push({ pathname: '/compare/[id]', params: { id } })} />
          )}
          {pair ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {pair.map((r) => (
                <View key={r.id} style={st.cmp}>
                  {r.photo ? <RecordPhoto clipPaths={pair.flatMap(item => item.videoPath ?? [])} videoPath={r.videoPath} src={r.photo} memory={r.observedKind === 'memory'} strong style={{ height: 140 }} /> : <View style={[st.cmpEmpty]} />}
                  <Text style={[T.tag, { color: C.wine }]}>{mode === 'time' ? `${r.observedYear}` : r.authorNick}</Text>
                  <Text style={[T.meta, { color: C.ink }]} numberOfLines={3}>{r.story}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={T.meta}>{mode === 'time' ? '다른 시기의 기록이 하나 더 있으면 그때와 지금을 나란히 볼 수 있어요.' : '다른 사람의 기록이 하나 더 있으면 서로의 시선을 나란히 볼 수 있어요.'}</Text>
          )}
        </View>

        <View style={{ paddingHorizontal: LAYOUT.side, marginTop: 24, gap: 12 }}>
          <Text style={T.section}>이웃이 본 이 장소</Text>
          {records.length === 0 && <Text style={T.meta}>아직 기록이 없어요. 첫 이야기를 남겨 보세요.</Text>}
          {records.map((r) => <RecordCard clipPaths={clipPaths} key={r.id} record={r} mine={r.mine} />)}
        </View>
      </ScrollView>
      <BottomBar>
        <Button label="이 장소에 내 기록 더하기" onPress={() => router.push({ pathname: '/capture', params: { placeId: id } })} />
      </BottomBar>
    </View>
  );
}

const st = StyleSheet.create({
  heroText: { position: 'absolute', left: LAYOUT.side, right: LAYOUT.side, bottom: 18, gap: 2 },
  heroName: { fontFamily: F.bold, fontSize: 30, lineHeight: 38, letterSpacing: -1, color: '#fff' },
  heroSub: { fontFamily: F.semibold, fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  heroMeta: { fontFamily: F.medium, fontSize: 12, color: 'rgba(255,255,255,0.65)' },
  dark: { backgroundColor: DARK, paddingHorizontal: LAYOUT.side, paddingTop: 6, paddingBottom: 18, gap: 14 },
  glassBtn: { flex: 1, height: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  glassRound: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  desc: { fontFamily: F.medium, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.78)' },
  tableTitle: { fontFamily: F.bold, fontSize: 16, color: '#fff', marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.12)' },
  rowK: { fontFamily: F.semibold, fontSize: 11.5, letterSpacing: 0.4, color: 'rgba(255,255,255,0.55)' },
  rowV: { fontFamily: F.semibold, fontSize: 13.5, color: '#fff', flexShrink: 1, textAlign: 'right' },
  lifeline: { marginHorizontal: LAYOUT.side, marginTop: 16, padding: 16, borderRadius: R.card, backgroundColor: C.lime, flexDirection: 'row', alignItems: 'center', gap: 12 },
  eras: { marginHorizontal: LAYOUT.side, marginTop: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  cmp: { flex: 1, gap: 6, padding: 10, borderRadius: R.md, backgroundColor: C.surface },
  official: { marginHorizontal: LAYOUT.side, marginTop: 12, padding: 16, gap: 10 },
  srcTag: { height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: C.lime, justifyContent: 'center' },
  thumb: { width: 88, height: 66, borderRadius: R.sm, backgroundColor: C.wineTint },
  cmpEmpty: { height: 140, borderRadius: 14, backgroundColor: C.wineTint },
});
