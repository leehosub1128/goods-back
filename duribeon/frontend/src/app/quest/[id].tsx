// 퀘스트 상세: 보상 친구(아직이면 실루엣), 걸을 장소를 잇는 작은 지도, 단계별 진행, 보상 받기.
// 단계를 누르면 홈 지도에서 그 장소를 보여 준다. 장소가 없는 퀘스트(필드)는 지금 할 일을 안내한다.
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Footprints, MapPin, Navigation, Stamp } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { CritterCard } from '@/components/CritterCard';
import { ToyWalker } from '@/components/ToyWalker';
import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import type { LL, MapMarker } from '@/components/map/types';
import { Backdrop, BottomBar, Button, RoundButton } from '@/components/ui';
import { critterById, josa } from '@/data/critters';
import { ALL_QUESTS, isDone, progressOf } from '@/data/quests';
import { distanceM, repo } from '@/data/repo';
import type { PlaceSummary } from '@/data/types';
import { useHere } from '@/lib/location';
import { useQuests } from '@/lib/quests';
import { C, EASE, LAYOUT, R, T } from '@/theme';

/** 받침이 있으면 '으로'(ㄹ 받침은 '로') */
const ro = (w: string) => { const c = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return c > 0 && c !== 8 ? '으로' : '로'; };
const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);

export default function QuestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ins = useSafeAreaInsets();
  const here = useHere();
  const { state, stamps, refresh, claim } = useQuests();
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [reward, setReward] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => {});
    repo.nearbyPlaces(here ?? { lat: 37.31, lng: 126.83 }).then(setPlaces).catch(() => {});
  }, [refresh])); // eslint-disable-line react-hooks/exhaustive-deps

  const q = ALL_QUESTS().find((x) => x.id === id);
  const stops = useMemo(() => (q?.steps ?? []).map((s) => ({ s, p: places.find((p) => p.name === s.place) })), [q, places]);
  if (!q) return <View style={{ flex: 1, backgroundColor: C.cream }} />;

  const locked = q.open ? !q.open() : false;
  const n = locked ? 0 : progressOf(q, state);
  const claimed = !!stamps[q.id];
  const ready = !claimed && !locked && isDone(q, state);
  const critter = q.critter ? critterById(q.critter) : undefined;
  const route = stops.filter((x) => x.p).map((x) => x.p!);
  const next = stops.find((x) => !x.s.done(state));

  const markers: MapMarker[] = [
    ...stops.filter((x) => x.p).map((x, i) => ({
      id: `q-${i}`, lngLat: [x.p!.lng, x.p!.lat] as LL, anchor: 'center' as const,
      children: <View style={[st.num, x.s.done(state) && { backgroundColor: C.lime }]}>{x.s.done(state) ? <Check size={14} color={C.wine} strokeWidth={3} /> : <Text style={[T.tag, { color: '#fff' }]}>{q.steps.indexOf(x.s) + 1}</Text>}</View>,
    })),
    ...(here ? [{ id: 'me', lngLat: [here.lng, here.lat] as LL, anchor: 'center' as const, children: <ToyWalker mode="idle" size={50} /> }] : []),
  ];
  const center = route.length ? route.reduce((a, p) => [a[0] + p.lng / route.length, a[1] + p.lat / route.length], [0, 0]) as LL : here ? [here.lng, here.lat] as LL : [126.83, 37.31] as LL;

  const onClaim = async () => { await claim(q.id); if (q.critter) setReward(q.critter); };
  const goStep = (p?: PlaceSummary) => { if (p) router.navigate({ pathname: '/map', params: { focus: p.id } }); };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 8, paddingBottom: 150, gap: 16 }}>
        <View style={{ paddingHorizontal: LAYOUT.side }}><RoundButton kind="back" glass /></View>

        {/* 보상 친구 */}
        <View style={st.hero}>
          <View style={st.glow} />
          {critter ? <Hidden img={critter.img} shown={claimed} /> : <Stamp size={72} color={C.wine} />}
          <Text style={[T.tag, { color: C.wine }]}>{q.season ?? (q.steps.some((s) => s.place) ? '스페셜 퀘스트' : '오늘의 퀘스트')}</Text>
          <Text style={[T.display, { fontSize: 26, lineHeight: 34, textAlign: 'center' }]}>{q.title}</Text>
          <Text style={[T.body, { color: C.inkSub, textAlign: 'center' }]}>{q.desc}</Text>
        </View>

        {/* 진행 */}
        <View style={st.prog}>
          <View style={st.track}><View style={[st.fill, { width: `${(n / q.steps.length) * 100}%` }]} /></View>
          <Text style={[T.tag, { color: C.wine }]}>{locked ? q.hint ?? '아직 열리지 않았어요' : `${n} / ${q.steps.length}`}</Text>
        </View>

        {/* 길 지도 */}
        {route.length > 0 && (
          <View style={st.mapBox}>
            <TownMap mapStyle={townStyle} initialView={{ center, zoom: route.length > 1 ? 12.3 : 14.5, pitch: 0, bearing: 0 }}
              trail={route.map((p) => [p.lng, p.lat] as LL)} trailColor={C.wine} areas={[]} markers={markers} minZoom={10} attributionBottom={8}
              onReady={() => {}} onPress={() => {}} onMove={() => {}} onIdle={() => {}} />
          </View>
        )}

        {!claimed && (
          <DuriSays style={{ marginHorizontal: LAYOUT.side }} mode={ready ? 'celebrate' : 'walk'} size={60}
            text={ready ? '다 채웠어요! 보상을 받아 볼까요?' : next?.p ? `다음은 ${next.p.name}이에요` : '어디서든 할 수 있는 퀘스트예요'}
            sub={ready ? undefined : next?.s.label} />
        )}

        {/* 단계 */}
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 10 }}>
          <Text style={T.section}>할 일</Text>
          {stops.map(({ s, p }, i) => {
            const done = s.done(state);
            const isNext = next?.s === s;
            return (
              <Animated.View key={i} entering={FadeInDown.delay(i * 70).duration(320).easing(EASE).reduceMotion(ReduceMotion.System)}>
                <Pressable onPress={() => goStep(p)} disabled={!p} accessibilityRole="button" style={[st.step, isNext && st.stepNext]}>
                  <View style={[st.dot, done ? { backgroundColor: C.lime } : isNext ? { backgroundColor: C.wine } : null]}>
                    {done ? <Check size={14} color={C.wine} strokeWidth={3} /> : <Text style={[T.tag, { color: isNext ? '#fff' : C.wine }]}>{i + 1}</Text>}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[T.cardTitle, done && { color: C.inkSub, textDecorationLine: 'line-through' }]}>{s.label}</Text>
                    <Text style={[T.meta, { fontSize: 12 }]}>{done ? '완료했어요' : p && here ? `${fmt(distanceM(here, p))} · 지도에서 보기` : p ? '지도에서 보기' : '어디서든 할 수 있어요'}</Text>
                  </View>
                  {p && !done && <MapPin size={18} color={C.wine} />}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {/* 보상 */}
        <View style={st.reward}>
          <Text style={T.section}>보상</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {critter && <RewardChip label={claimed ? critter.name : '숨은 친구'} icon={<Image source={critter.img} style={[{ width: 28, height: 28 }, !claimed && { tintColor: C.wine, opacity: 0.3 }]} contentFit="contain" />} />}
            <RewardChip label={q.reward} icon={<Stamp size={18} color={C.wine} />} />
            <RewardChip label={`발걸음 ${q.points}`} icon={<Footprints size={18} color={C.wine} />} />
          </View>
        </View>
      </ScrollView>

      <BottomBar>
        {claimed ? <Button tone="secondary" label="생물 도감에서 보기" onPress={() => router.push('/critters')} />
          : ready ? <Button label={critter ? `${critter.name}${josa(critter.name)} 기다려요 · 보상 받기` : '보상 받기'} onPress={onClaim} />
          : next?.p ? <Button label={`${next.p.name}${ro(next.p.name)} 가기`} icon={<Navigation size={18} color="#fff" />} onPress={() => goStep(next.p)} />
          : <Button label="사진 찍고 한 줄 남기기" onPress={() => router.push('/capture')} />}
        {!claimed && !ready && next?.p && (
          <Button tone="ghost" label="길 안내 열기" onPress={() => Linking.openURL(`https://map.kakao.com/link/to/${encodeURIComponent(next.p!.name)},${next.p!.lat},${next.p!.lng}`)} />
        )}
      </BottomBar>
      <CritterCard id={reward} reward={q.points} onClose={() => setReward(null)} primary={{ label: '도감에서 보기', onPress: () => { setReward(null); router.push('/critters'); } }} />
    </View>
  );
}

/** 보상 친구: 받기 전엔 와인 실루엣으로 살짝 흔들린다 */
function Hidden({ img, shown }: { img: number; shown: boolean }) {
  const r = useSharedValue(0);
  useEffect(() => { r.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(-1, { duration: 900 })), -1, true, undefined, ReduceMotion.System); }, [r]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 4}deg` }] }));
  return (
    <Animated.View style={a}>
      <Image source={img} style={[{ width: 150, height: 150 }, !shown && { tintColor: C.wine, opacity: 0.22 }]} contentFit="contain" />
      {!shown && <Text style={st.q}>?</Text>}
    </Animated.View>
  );
}

function RewardChip({ label, icon }: { label: string; icon: React.ReactNode }) {
  return <View style={st.chip}>{icon}<Text style={[T.tag, { color: C.wine, fontSize: 12, textAlign: 'center' }]} numberOfLines={2}>{label}</Text></View>;
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingHorizontal: LAYOUT.side + 8 },
  glow: { position: 'absolute', top: 0, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(197,230,74,0.35)', filter: [{ blur: 24 }] } as object,
  q: { position: 'absolute', alignSelf: 'center', top: 44, fontFamily: 'Pretendard-Bold', fontSize: 54, color: C.wine, opacity: 0.55 },
  prog: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: LAYOUT.side },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: C.wineTint, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: C.lime },
  mapBox: { height: 220, marginHorizontal: LAYOUT.side, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F3ECE3' },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.wine, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.8)' },
  stepNext: { borderWidth: 1.5, borderColor: C.wine, backgroundColor: '#fff' },
  dot: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  reward: { paddingHorizontal: LAYOUT.side, gap: 10 },
  chip: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 6, borderRadius: R.md, backgroundColor: '#fff' },
});
