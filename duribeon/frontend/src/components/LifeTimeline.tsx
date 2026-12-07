// 생활 타임라인(가로 캐러셀): 사람들이 남긴 장면 카드가 오른쪽에서 차례로 튀어나와 펼쳐지고, 가로로 촤르륵 넘겨 본다.
// 카드는 천천히 도는 3D 나선 위에 놓인다: 옆 카드는 원통을 따라 뒤로 돌아가며 작아지고, 한쪽으로 갈수록 조금씩 내려간다.
// 손을 떼고 있으면 나선이 숨 쉬듯 느리게 흔들린다(동작 줄이기 설정이면 평평한 카드로). 아래 연도 자는 지금 보는 해를 따라가고, 누르면 그 해로 간다.
// 카드는 사진을 꽉 채운 한 장면이다. 가운데로 오면 연도→빛줄→한 줄 이야기→사람→장소 순으로 차례로 떠올라 장면이 스스로 맞춰진다.
// 뒤에는 지금 보는 장면의 빛(예전 기억은 와인, 지금 본 장면은 라임)이 은은하게 번진다. 이어진 장면은 빛나는 점과 함께 이어짐을 적는다.
// 해와 해 사이가 벌어지면 카드에 "7년 뒤"를 적는다. "자동으로 감상"은 스토리처럼 몇 초씩 넘겨 주는 화면을 연다.
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Play, Quote } from 'lucide-react-native';
import { useMemo, useRef, useState, useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, Extrapolation, FadeInRight, interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue,
  withRepeat, withSequence, withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { RecordPhoto } from '@/components/RecordCard';
import { Avatar } from '@/components/ui';
import type { Link, TimelineEntry } from '@/data/repo';
import { C, F, LAYOUT, R, T } from '@/theme';

/** 장면의 때: 예전 기억은 "1998년의 기억", 지금 본 장면은 "2026년 11월 26일". */
export function whenLabel(e: TimelineEntry) {
  if (e.observedKind === 'memory') return `${e.observedYear}년의 기억`;
  const d = e.observedOn?.split('-').map(Number);
  return d && d.length === 3 ? `${d[0]}년 ${d[1]}월 ${d[2]}일 · 지금 본 장면` : '지금 본 장면';
}

export const ordered = (entries: TimelineEntry[], newestFirst?: boolean) => (newestFirst ? [...entries].reverse() : entries);

export function LifeCarousel({ entries, newestFirst, showPlace, links, onPlay, jump, onCurrent }: {
  entries: TimelineEntry[];
  links?: Map<string, Link>; // 동네 타임라인: '같은 자리, N년 뒤' 같은 이어짐
  newestFirst?: boolean;
  showPlace?: boolean; // 나의 타임라인: 카드마다 장소 이름, 누르면 그 자리의 시간으로
  onPlay: (index: number) => void;
  jump?: { year: number; n: number }; // 바깥(옆 패널)에서 고른 해로 넘긴다. n이 바뀔 때마다 다시 넘긴다.
  onCurrent?: (entry: TimelineEntry) => void; // 가운데 온 카드가 바뀔 때(배경 지도가 그 장소로 간다)
}) {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const CARD = Math.min(320, width * 0.76);
  const GAP = 14;
  const SNAP = CARD + GAP;
  const list = useMemo(() => ordered(entries, newestFirst), [entries, newestFirst]);
  const years = useMemo(() => [...new Set(list.map((e) => e.observedYear))], [list]);

  const x = useSharedValue(0);
  // 나선이 느리게 흔들리는 정도(-1~1). 카드 간격의 몇 %만 움직여 읽는 데 방해가 되지 않게 한다.
  const sway = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    sway.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const ref = useRef<Animated.FlatList<TimelineEntry>>(null);
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  useAnimatedReaction(() => Math.round(x.value / SNAP), (i, prev) => { if (i !== prev) runOnJS(setIndex)(Math.max(0, Math.min(list.length - 1, i))); }, [SNAP, list.length]);

  const current = list[index];
  useEffect(() => { if (current) onCurrent?.(current); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 은은한 빛: 지금 장면이 예전 기억이면 와인, 지금 본 장면이면 라임 쪽으로 천천히 바뀐다.
  const warm = useSharedValue(1);
  useEffect(() => { warm.value = withTiming(current?.observedKind === 'memory' ? 1 : 0, { duration: 900 }); }, [current?.observedKind]); // eslint-disable-line react-hooks/exhaustive-deps
  const glowWine = useAnimatedStyle(() => ({ opacity: 0.55 * warm.value, transform: [{ translateX: (sway.value - 0.5) * 30 }, { scale: 1 + sway.value * 0.08 }] }));
  const glowLime = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - warm.value) + 0.25, transform: [{ translateX: (0.5 - sway.value) * 40 }, { scale: 1.08 - sway.value * 0.08 }] }));
  const goYear = (y: number) => {
    const i = list.findIndex((e) => e.observedYear === y);
    if (i >= 0) ref.current?.scrollToOffset({ offset: i * SNAP, animated: true });
  };

  useEffect(() => { if (jump) setTimeout(() => goYear(jump.year), 120); }, [jump?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[st.glow, { left: width * 0.08, top: 40, width: width * 0.7, height: width * 0.7, borderRadius: width, boxShadow: `0 0 ${Math.round(width * 0.35)}px ${Math.round(width * 0.18)}px rgba(96,17,26,0.35)`, backgroundColor: 'rgba(96,17,26,0.35)' } as object, glowWine]} />
        <Animated.View style={[st.glow, { left: width * 0.3, top: 160, width: width * 0.55, height: width * 0.55, borderRadius: width, boxShadow: `0 0 ${Math.round(width * 0.3)}px ${Math.round(width * 0.15)}px rgba(197,230,74,0.4)`, backgroundColor: 'rgba(197,230,74,0.4)' } as object, glowLime]} />
      </View>
      <Animated.FlatList
        ref={ref}
        key={newestFirst ? 'new' : 'old'}
        data={list}
        horizontal
        keyExtractor={(e) => e.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={SNAP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: (width - CARD) / 2, gap: GAP, paddingVertical: 30 }}
        renderItem={({ item, index: i }) => (
          <Animated.View entering={reduce ? undefined : FadeInRight.springify().damping(13).stiffness(150).delay(Math.min(i, 5) * 80)}>
            <SceneCard entry={item} i={i} onOpenStory={() => onPlay(i)} x={x} sway={sway} flat={reduce} snap={SNAP} width={CARD} showPlace={showPlace}
              gap={i > 0 ? Math.abs(item.observedYear - list[i - 1].observedYear) : 0} link={newestFirst ? undefined : links?.get(item.id)?.label} />
          </Animated.View>
        )}
      />

      {/* 연도 자: 지금 보는 해가 와인으로 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.ruler}>
        {years.map((y) => {
          const on = current?.observedYear === y;
          return (
            <Pressable key={y} accessibilityRole="button" accessibilityLabel={`${y}년으로`} onPress={() => goYear(y)} style={[st.yearChip, on && st.yearOn]}>
              <Text style={[T.tag, { color: on ? C.cream : C.inkSub }]}>{y}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={st.playRow}>
        <Text style={T.meta}>{index + 1} / {list.length}번째 장면</Text>
        <Pressable accessibilityRole="button" onPress={() => onPlay(index)} style={({ pressed }) => [st.play, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Play size={16} color={C.wine} fill={C.wine} />
          <Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>자동으로 감상</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 장면 조각 k번째가 가운데에 가까워질수록(n: 0→1) 아래에서 떠오른다. */
function reveal(n: number, k: number) {
  'worklet';
  const v = interpolate(n, [k * 0.1, k * 0.1 + 0.5], [0, 1], Extrapolation.CLAMP);
  return { opacity: v, transform: [{ translateY: (1 - v) * 16 }] };
}

function SceneCard({ entry: e, i, x, sway, flat, snap, width, gap, link, showPlace, onOpenStory }: {
  onOpenStory: () => void;
  entry: TimelineEntry; i: number; x: SharedValue<number>; sway: SharedValue<number>; flat: boolean; snap: number; width: number; gap: number; link?: string; showPlace?: boolean;
}) {
  const memory = e.observedKind === 'memory';
  const height = Math.round(width * 1.38);
  const anim = useAnimatedStyle(() => {
    const d = (x.value - i * snap) / snap; // 가운데 0, 왼쪽 카드 +, 오른쪽 카드 −
    if (flat) {
      const a = Math.min(Math.abs(d), 1.5);
      return {
        opacity: interpolate(a, [0, 1, 1.5], [1, 0.75, 0.4], Extrapolation.CLAMP),
        transform: [{ translateY: interpolate(a, [0, 1], [0, 26], Extrapolation.CLAMP) }, { scale: interpolate(a, [0, 1], [1, 0.86], Extrapolation.CLAMP) }],
      };
    }
    // 원통 둘레에 카드를 놓는다. 한 칸에 38°, 원통 반지름은 옆 카드가 가운데 카드에 겹치지 않을 만큼.
    const t = d + (sway.value - 0.5) * 0.08;
    const STEP = 38;
    const deg = Math.max(-95, Math.min(95, t * STEP));
    const rad = (deg * Math.PI) / 180;
    const radius = (snap * 0.9) / Math.sin((STEP * Math.PI) / 180);
    const depth = Math.cos(rad); // 1 앞, 0 옆
    return {
      opacity: interpolate(Math.abs(t), [0, 1, 2, 2.4], [1, 0.9, 0.45, 0], Extrapolation.CLAMP),
      transform: [
        { perspective: 1000 },
        { translateX: t * snap - radius * Math.sin(rad) }, // 평평한 자리에서 원통 위 자리로 당긴다
        { translateY: t * 22 }, // 나선: 왼쪽은 아래로, 오른쪽은 위로
        { scale: 0.7 + 0.3 * depth },
        { rotateY: `${-deg}deg` },
      ],
    };
  });

  // 가운데 가까울수록 1. 장면 조각이 k번째 순서로 떠오른다.
  const near = useDerivedValue(() => (flat ? 1 : interpolate(Math.abs((x.value - i * snap) / snap), [0, 0.65], [1, 0], Extrapolation.CLAMP)));
  const p0 = useAnimatedStyle(() => reveal(near.value, 0));
  const p1 = useAnimatedStyle(() => ({ opacity: near.value, width: 8 + near.value * 34 }));
  const p2 = useAnimatedStyle(() => reveal(near.value, 2));
  const p3 = useAnimatedStyle(() => reveal(near.value, 3));
  const p4 = useAnimatedStyle(() => reveal(near.value, 4));
  const halo = useAnimatedStyle(() => ({ opacity: near.value }));

  // 누르면 장면이 살짝 떠오르며 커지고 글이 걷힌 뒤 기록 화면으로 넘어간다.
  const o = useSharedValue(0);
  const go = () => {
    router.push(`/record/${e.id}`);
    setTimeout(() => { o.value = 0; }, 600);
  };
  const open = () => {
    if (flat) return go();
    o.value = withSequence(
      withTiming(0.12, { duration: 90, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 340, easing: Easing.bezier(0.23, 1, 0.32, 1) }, (done) => { if (done) runOnJS(go)(); }),
    );
  };
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -o.value * 14 }, { scale: 1 + o.value * 0.05 }] }));
  const veil = useAnimatedStyle(() => ({ opacity: 1 - o.value * 0.9 }));

  const when = memory ? `${e.observedYear}년의 기억` : whenLabel(e).replace(' · 지금 본 장면', '');
  return (
    <Animated.View style={[{ width, height }, anim]}>
      <Animated.View style={[StyleSheet.absoluteFill, lift]}>
        {/* 장면 뒤로 번지는 빛 */}
        <Animated.View pointerEvents="none" style={[st.halo, { boxShadow: memory ? '0 24px 60px rgba(96,17,26,0.45)' : '0 24px 60px rgba(120,150,20,0.45)' } as object, halo]} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${whenLabel(e)}, ${e.authorNick}, ${e.story}`} onPress={open} style={st.card}>
          {e.photo ? (
            <RecordPhoto onOpenStory={onOpenStory} videoPath={e.videoPath} src={e.photo} memory={memory} style={[StyleSheet.absoluteFill, { borderRadius: 0 }]} />
          ) : (
            <LinearGradient colors={['#7A1B26', C.wine, '#2A070C']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill}>
              <Quote size={150} color="rgba(197,230,74,0.10)" style={{ position: 'absolute', right: -18, top: 36 }} />
            </LinearGradient>
          )}
          <LinearGradient pointerEvents="none" colors={['rgba(20,6,10,0.35)', 'rgba(20,6,10,0)', 'rgba(20,6,10,0.15)', 'rgba(20,6,10,0.86)']} locations={[0, 0.22, 0.45, 1]} style={StyleSheet.absoluteFill} />

          {/* 위: 때 · 이어짐 */}
          <Animated.View style={[st.top, veil]}>
            <View style={st.glass}><Text style={st.glassTxt}>{when}</Text></View>
            {(link || gap > 1) && (
              <View style={[st.glass, st.linkPill]}>
                <View style={st.node} />
                <Text style={st.glassTxt} numberOfLines={1}>{link ?? `${gap}년 뒤`}</Text>
              </View>
            )}
          </Animated.View>

          {/* 아래: 가운데로 오면 차례로 맞춰지는 장면 */}
          <Animated.View style={[st.bottom, veil]}>
            <Animated.Text style={[st.year, p0]}>{e.observedYear}</Animated.Text>
            <Animated.View style={[st.beam, p1]} />
            <Animated.Text style={[st.story, p2]} numberOfLines={4}>{e.story}</Animated.Text>
            <Animated.View style={[st.foot, p3]}>
              <Avatar nick={e.authorNick} me={e.mine} size={24} />
              <Text style={st.nick} numberOfLines={1}>{e.mine ? '나' : e.authorNick}</Text>
              <View style={{ flex: 1 }} />
              {e.withWhom && <View style={st.chip}><Text style={st.chipTxt}>{e.withWhom}</Text></View>}
              {e.why && <View style={st.chip}><Text style={st.chipTxt}>{e.why}</Text></View>}
            </Animated.View>
            {showPlace && (
              <Animated.View style={p4}>
                <Pressable hitSlop={8} accessibilityRole="link" onPress={() => router.push(`/lifeline/${e.placeId}`)} style={st.place}>
                  <Text style={st.placeTxt} numberOfLines={1}>{e.placeName}의 시간 ›</Text>
                </Pressable>
              </Animated.View>
            )}
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const CARD_R = 30;
const st = StyleSheet.create({
  glow: { position: 'absolute' },
  halo: { position: 'absolute', left: 14, right: 14, top: 30, bottom: 0, borderRadius: CARD_R },
  card: { flex: 1, borderRadius: CARD_R, overflow: 'hidden', backgroundColor: C.wineDeep, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  top: { position: 'absolute', left: 14, right: 14, top: 14, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  glass: { height: 28, paddingHorizontal: 11, borderRadius: R.pill, backgroundColor: 'rgba(20,6,10,0.32)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 },
  glassTxt: { fontFamily: F.semibold, fontSize: 12, color: 'rgba(251,244,238,0.92)' },
  linkPill: { flexShrink: 1 },
  node: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.lime, boxShadow: '0 0 8px 2px rgba(197,230,74,0.8)' } as object,
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 20, gap: 10 },
  year: { fontFamily: F.bold, fontSize: 64, lineHeight: 66, letterSpacing: -3, color: C.cream },
  beam: { height: 3, borderRadius: 2, backgroundColor: C.lime, boxShadow: '0 0 10px rgba(197,230,74,0.9)' } as object,
  story: { fontFamily: F.semibold, fontSize: 19, lineHeight: 28, letterSpacing: -0.5, color: C.cream },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
  nick: { fontFamily: F.medium, fontSize: 13, color: 'rgba(251,244,238,0.8)', flexShrink: 1 },
  chip: { height: 24, paddingHorizontal: 9, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center' },
  chipTxt: { fontFamily: F.semibold, fontSize: 11, color: C.cream },
  place: { alignSelf: 'flex-start', paddingVertical: 2 },
  placeTxt: { fontFamily: F.semibold, fontSize: 13, color: C.lime },
  ruler: { paddingHorizontal: LAYOUT.side, gap: 6 },
  yearChip: { height: 32, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(96,17,26,0.06)', justifyContent: 'center' },
  yearOn: { backgroundColor: C.wine },
  playRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: LAYOUT.side, marginTop: 14 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.lime },
});
