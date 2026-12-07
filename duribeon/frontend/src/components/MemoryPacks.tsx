// 기억 팩 타임라인(레퍼런스: 홀로그램 팩을 3D로 넘기고 열면 카드가 나오는 화면).
// 해마다 기억 팩 하나. 가로로 넘기면 팩이 3D로 돌며 가운데로 오고, 누르면 다가오며 봉인이 빛으로 녹아 사라지고
// 그 해의 장면 카드가 하나씩 튀어나온다. 카드는 끌면 기울어지며 유리 빛이 지나가고, 누르면 뒤집혀 한 줄 이야기가 보인다.
// 팩 안 내용은 무작위가 아니라 그 해에 실제로 남긴 기록이다(뽑기 아님). 동작 줄이기 설정이면 큰 움직임을 끈다.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, ChevronRight, Play, Share2, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, Extrapolation, FadeIn, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withSequence, withSpring, withTiming, ZoomIn, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, GlassFill } from '@/components/ui';
import type { TimelineEntry } from '@/data/repo';
import { C, F, R, T } from '@/theme';

type Pack = { year: number; entries: TimelineEntry[]; cover?: TimelineEntry['photo'] };

export function MemoryPacks({ entries, onPlay, onShare }: { entries: TimelineEntry[]; onPlay: (index: number) => void; onShare?: (year: number) => void }) {
  const { width } = useWindowDimensions();
  const W = Math.min(250, width * 0.62);
  const H = W * 1.3;
  const GAP = 6;
  const SNAP = W + GAP;
  const packs = useMemo<Pack[]>(() => {
    const m = new Map<number, TimelineEntry[]>();
    entries.forEach((e) => m.set(e.observedYear, [...(m.get(e.observedYear) ?? []), e]));
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([year, es]) => ({ year, entries: es, cover: es.find((e) => e.photo)?.photo }));
  }, [entries]);
  const x = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState<number[]>([]);
  const [open, setOpen] = useState<Pack>();
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  const cur = packs[index];

  return (
    <View style={{ gap: 14 }}>
      <Animated.FlatList
        data={packs}
        horizontal
        keyExtractor={(p) => String(p.year)}
        showsHorizontalScrollIndicator={false}
        snapToInterval={SNAP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setIndex(Math.max(0, Math.min(packs.length - 1, Math.round(e.nativeEvent.contentOffset.x / SNAP))))}
        contentContainerStyle={{ paddingHorizontal: (width - W) / 2, gap: GAP, paddingVertical: 24 }}
        renderItem={({ item, index: i }) => (
          <PackView pack={item} i={i} x={x} snap={SNAP} w={W} h={H} fresh={!seen.includes(item.year)}
            onPress={() => { setSeen((s) => [...s, item.year]); setOpen(item); }} />
        )}
      />
      {cur && (
        <Animated.View key={cur.year} entering={FadeIn.duration(260)} style={{ alignItems: 'center', gap: 2 }}>
          <Text style={[T.cardTitle, { color: C.ink }]}>{cur.year}년의 기억 · {cur.entries.length}장면</Text>
          <Text style={T.meta}>{seen.includes(cur.year) ? '다시 열어 볼 수 있어요' : '눌러서 열어 보세요'}</Text>
        </Animated.View>
      )}
      {open && <PackOpen pack={open} all={entries} onClose={() => setOpen(undefined)} onPlay={onPlay} onShare={onShare} />}
    </View>
  );
}

/** 팩 하나: 가운데에서 멀어질수록 Y축으로 돌고 작아지며 뒤로 물러난다(커버 플로우) */
function PackView({ pack, i, x, snap, w, h, fresh, onPress }: { pack: Pack; i: number; x: SharedValue<number>; snap: number; w: number; h: number; fresh: boolean; onPress: () => void }) {
  const a = useAnimatedStyle(() => {
    const d = (x.value - i * snap) / snap; // 가운데 0
    return {
      zIndex: Math.round(10 - Math.abs(d) * 4),
      opacity: interpolate(Math.abs(d), [0, 1, 2], [1, 0.85, 0.45], Extrapolation.CLAMP),
      transform: [
        { perspective: 900 },
        { translateX: interpolate(d, [-2, -1, 0, 1, 2], [-snap * 0.9, -snap * 0.35, 0, snap * 0.35, snap * 0.9], Extrapolation.CLAMP) },
        { rotateY: `${interpolate(d, [-1, 0, 1], [-48, 0, 48], Extrapolation.CLAMP)}deg` },
        { scale: interpolate(Math.abs(d), [0, 1], [1, 0.82], Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <Animated.View style={[{ width: w, height: h }, a]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${pack.year}년 기억 팩, 장면 ${pack.entries.length}개, 열기`} style={{ flex: 1 }}>
        <PackFace pack={pack} w={w} h={h} fresh={fresh} />
      </Pressable>
    </Animated.View>
  );
}

/** 팩 겉면: 그 해 대표 사진이 은은하게 비치는 유리 봉투, 위아래 톱니 봉인, 큰 연도 */
function PackFace({ pack, w, h, fresh }: { pack: Pack; w: number; h: number; fresh?: boolean }) {
  return (
    <View style={[st.pack, { width: w, height: h }]}>
      {pack.cover ? <Image source={pack.cover} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={6} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: C.wineTint }]} />}
      {/* 홀로그램 유리: 크림·라임·와인빛이 비스듬히 번진다 */}
      <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(197,230,74,0.28)', 'rgba(255,214,230,0.30)', 'rgba(255,255,255,0.5)']} locations={[0, 0.35, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={[StyleSheet.absoluteFill, { opacity: 0.6 }]} />
      <Crimp top />
      <Crimp />
      <View style={st.packBody}>
        <Text style={st.packYear}>{pack.year}</Text>
        <Text style={st.packSub}>기억 {pack.entries.length}장면</Text>
      </View>
      {fresh && <View style={st.freshDot} />}
    </View>
  );
}

function Crimp({ top }: { top?: boolean }) {
  return (
    <View style={[st.crimp, top ? { top: 0 } : { bottom: 0 }]}>
      {Array.from({ length: 22 }, (_, k) => <View key={k} style={st.crimpLine} />)}
    </View>
  );
}

/** 팩 열기: 다가오며 커지고 → 봉인이 빛으로 녹아 사라지고 → 카드가 차례로 나온다 */
function PackOpen({ pack, all, onClose, onPlay, onShare }: { pack: Pack; all: TimelineEntry[]; onClose: () => void; onPlay: (index: number) => void; onShare?: (year: number) => void }) {
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const W = Math.min(300, width * 0.76), H = W * 1.32;
  const grow = useSharedValue(reduce ? 1 : 0);
  const melt = useSharedValue(reduce ? 1 : 0);
  const [phase, setPhase] = useState<'pack' | 'cards'>(reduce ? 'cards' : 'pack');
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reduce) return;
    grow.value = withSpring(1, { damping: 13, stiffness: 140 });
    melt.value = withDelay(650, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }, (ok) => { if (ok) runOnJS(setPhase)('cards'); }));
  }, [reduce, grow, melt]);
  const packA = useAnimatedStyle(() => ({
    opacity: 1 - melt.value,
    transform: [{ perspective: 900 }, { scale: 0.7 + grow.value * 0.45 + melt.value * 0.15 }, { rotateY: `${(1 - grow.value) * 30}deg` }],
  }));
  const flash = useAnimatedStyle(() => ({ opacity: interpolate(melt.value, [0, 0.35, 1], [0, 0.9, 0]) }));
  const e = pack.entries[k];

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={st.stage}>
        {pack.cover && <Image source={pack.cover} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,6,9,0.72)' }]} />
        <View style={[st.openTop, { paddingTop: ins.top + 8 }]}>
          <View style={st.pill}><GlassFill radius={16} tone="night" /><Text style={[T.cardTitle, { color: '#fff' }]}>{pack.year}년의 기억</Text></View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" style={st.round}><GlassFill radius={22} tone="night" /><X size={20} color="#fff" /></Pressable>
        </View>

        <View style={st.center}>
          {phase === 'pack' ? (
            <Animated.View style={packA}><PackFace pack={pack} w={W} h={H} /></Animated.View>
          ) : e ? (
            <Animated.View key={e.id} entering={reduce ? undefined : ZoomIn.springify().damping(12).stiffness(170)}>
              <MemoryCard e={e} w={W} h={H} />
            </Animated.View>
          ) : null}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st.flash, flash]} />
        </View>

        {phase === 'cards' && (
          <Animated.View entering={FadeIn.delay(150)} style={[st.openBottom, { paddingBottom: ins.bottom + 20 }]}>
            <View style={st.navRow}>
              <Pressable disabled={k === 0} onPress={() => setK(k - 1)} accessibilityRole="button" accessibilityLabel="이전 장면" style={[st.round, k === 0 && { opacity: 0.35 }]}><GlassFill radius={22} tone="night" /><ChevronLeft size={20} color="#fff" /></Pressable>
              <Text style={[T.meta, { color: 'rgba(255,255,255,0.85)' }]}>{k + 1} / {pack.entries.length} · 눌러서 뒤집기</Text>
              <Pressable disabled={k >= pack.entries.length - 1} onPress={() => setK(k + 1)} accessibilityRole="button" accessibilityLabel="다음 장면" style={[st.round, k >= pack.entries.length - 1 && { opacity: 0.35 }]}><GlassFill radius={22} tone="night" /><ChevronRight size={20} color="#fff" /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => { onClose(); onPlay(Math.max(0, all.indexOf(e!))); }} accessibilityRole="button" style={[st.action, { backgroundColor: C.lime }]}>
                <Play size={16} color={C.wine} fill={C.wine} /><Text style={[T.button, { color: C.wine }]}>스토리로 보기</Text>
              </Pressable>
              {onShare && (
                <Pressable onPress={() => { onClose(); onShare(pack.year); }} accessibilityRole="button" style={st.action}>
                  <GlassFill radius={26} tone="night" /><Share2 size={16} color="#fff" /><Text style={[T.button, { color: '#fff' }]}>공유</Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

/** 장면 카드: 끌면 기울고 유리 빛이 지나가며, 누르면 뒤집혀 한 줄 이야기가 보인다 */
function MemoryCard({ e, w, h }: { e: TimelineEntry; w: number; h: number }) {
  const tx = useSharedValue(0), ty = useSharedValue(0), flip = useSharedValue(0);
  const [back, setBack] = useState(false);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => { tx.value = Math.max(-1, Math.min(1, g.dx / 140)); ty.value = Math.max(-1, Math.min(1, g.dy / 180)); },
    onPanResponderRelease: () => { tx.value = withSpring(0, { damping: 10 }); ty.value = withSpring(0, { damping: 10 }); },
  }), [tx, ty]);
  const turn = () => { const to = back ? 0 : 1; setBack(!back); flip.value = withSequence(withTiming(to, { duration: 520, easing: Easing.inOut(Easing.cubic) })); };
  const tilt = useAnimatedStyle(() => ({ transform: [{ perspective: 1000 }, { rotateY: `${tx.value * 16 + flip.value * 180}deg` }, { rotateX: `${-ty.value * 14}deg` }] }));
  const sheen = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value * w * 0.8 }, { rotate: '20deg' }], opacity: 0.35 + Math.abs(tx.value) * 0.4 }));
  const frontA = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 1 : 0 }));
  const backA = useAnimatedStyle(() => ({ opacity: flip.value >= 0.5 ? 1 : 0, transform: [{ rotateY: '180deg' }] }));
  return (
    <Pressable onPress={turn} accessibilityRole="button" accessibilityLabel={back ? '카드 앞면 보기' : '카드 뒤집어 이야기 보기'}>
      <Animated.View {...pan.panHandlers} style={[{ width: w, height: h }, tilt]}>
        <Animated.View style={[StyleSheet.absoluteFill, st.card, frontA]}>
          {e.photo ? <Image source={e.photo} style={[StyleSheet.absoluteFill, { borderRadius: 14, margin: 10 }]} contentFit="cover" /> : <View style={[StyleSheet.absoluteFill, st.memo]}><Text style={[T.body, { color: C.cream, textAlign: 'center' }]}>“{e.story}”</Text></View>}
          <View style={st.cardFoot}><Text style={[T.tag, { color: C.ink }]} numberOfLines={1}>{e.placeName}</Text><Text style={[T.tag, { color: C.inkSub }]}>{e.observedYear}</Text></View>
          <Animated.View pointerEvents="none" style={[st.sheen, sheen]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(197,230,74,0.25)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, st.card, st.cardBack, backA]}>
          <Text style={st.backYear}>{e.observedYear}</Text>
          <Text style={[T.tag, { color: C.lime }]}>{e.placeName}</Text>
          <Text style={st.backStory}>“{e.story}”</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 'auto' }}>
            <Avatar nick={e.authorNick} me={e.mine} size={28} />
            <Text style={[T.meta, { color: 'rgba(251,244,238,0.85)', flexShrink: 1 }]} numberOfLines={2}>{e.mine ? '나' : e.authorNick}{[e.withWhom, e.why].filter(Boolean).length ? ` · ${[e.withWhom, e.why].filter(Boolean).join(' · ')}` : ''}</Text>
          </View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  pack: { borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', boxShadow: '0 18px 36px rgba(60,10,16,0.22)' } as object,
  crimp: { position: 'absolute', left: 0, right: 0, height: 16, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.35)' },
  crimpLine: { width: 2, height: 9, borderRadius: 1, backgroundColor: 'rgba(96,17,26,0.18)' },
  packBody: { position: 'absolute', left: 18, right: 18, bottom: 30, gap: 2 },
  packYear: { fontFamily: F.bold, fontSize: 48, lineHeight: 52, letterSpacing: -2, color: '#fff', textShadowColor: 'rgba(60,10,16,0.35)', textShadowRadius: 10 },
  packSub: { fontFamily: F.semibold, fontSize: 13, color: '#fff', textShadowColor: 'rgba(60,10,16,0.35)', textShadowRadius: 8 },
  freshDot: { position: 'absolute', top: 24, right: 16, width: 12, height: 12, borderRadius: 6, backgroundColor: C.lime, borderWidth: 2, borderColor: '#fff' },
  stage: { flex: 1, backgroundColor: '#14050A' },
  openTop: { position: 'absolute', top: 0, left: 16, right: 16, zIndex: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', overflow: 'hidden' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flash: { backgroundColor: '#FFF8E6' },
  openBottom: { paddingHorizontal: 20, gap: 14 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 26, overflow: 'hidden' },
  card: { borderRadius: 22, backgroundColor: '#FFFDF9', overflow: 'hidden', boxShadow: '0 24px 50px rgba(0,0,0,0.35)' } as object,
  cardBack: { backgroundColor: C.wine, padding: 22, gap: 8 },
  memo: { margin: 10, borderRadius: 14, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center', padding: 20 },
  cardFoot: { position: 'absolute', left: 16, right: 16, bottom: 14, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.85)' },
  sheen: { position: 'absolute', top: -40, bottom: -40, left: '30%', width: 90 },
  backYear: { fontFamily: F.bold, fontSize: 52, lineHeight: 56, letterSpacing: -2, color: C.cream },
  backStory: { fontFamily: F.semibold, fontSize: 19, lineHeight: 28, letterSpacing: -0.4, color: C.cream },
});
