// 도감 펼치기: 책 한 권이 아래에서 날아와 똑바로 서고, 표지가 왼쪽 등을 축으로 열리고, 속지 두 장이 뒤따라 넘어간 뒤
// 펼친 책이 화면 가득 다가오며 사라진다. (레퍼런스: 책이 날아와 가운데가 펼쳐지는 3D 포트폴리오 히어로)
// 동작 줄이기 설정이면 바로 끝낸다.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';

import { C, EASE, T, no } from '@/theme';

const W = 210;
const H = 290;

export function VolumeOpen({ placeNo, title, sub, onDone }: { placeNo?: number; title: string; sub?: string; onDone: () => void }) {
  const reduce = useReducedMotion();
  const fly = useSharedValue(0); // 0 아래·기울어짐 → 1 제자리
  const cover = useSharedValue(0); // 표지 0 → 1(열림)
  const p1 = useSharedValue(0);
  const p2 = useSharedValue(0);
  const out = useSharedValue(0); // 화면 가득 다가오며 사라짐

  useEffect(() => {
    if (reduce) { onDone(); return; }
    fly.value = withSpring(1, { damping: 14, stiffness: 120, mass: 0.9 });
    cover.value = withDelay(520, withTiming(1, { duration: 760, easing: EASE }));
    p1.value = withDelay(700, withTiming(1, { duration: 640, easing: EASE }));
    p2.value = withDelay(820, withTiming(1, { duration: 600, easing: EASE }));
    out.value = withDelay(1450, withSequence(withTiming(1, { duration: 420, easing: Easing.in(Easing.cubic) }, (ok) => { if (ok) runOnJS(onDone)(); })));
  }, [reduce, onDone, fly, cover, p1, p2, out]);

  const stage = useAnimatedStyle(() => ({ opacity: 1 - out.value }));
  const book = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { translateY: (1 - fly.value) * 420 },
      { translateX: cover.value * (W / 2) }, // 열리면서 펼친 면이 가운데로
      { scale: (0.7 + fly.value * 0.3) * (1 + out.value * 1.6) },
      { rotateZ: `${(1 - fly.value) * -14}deg` },
      { rotateX: `${(1 - fly.value) * 28}deg` },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st.stage, stage]}>
      <Animated.View style={[{ width: W, height: H }, book]}>
        {/* 오른쪽 속지 묶음 */}
        <View style={[st.block, st.pagesBlock]}>
          <Text style={[T.kicker, { color: C.inkMute }]}>이 자리의 시간</Text>
          <View style={st.lineA} /><View style={st.lineB} /><View style={st.lineA} />
        </View>
        <Leaf v={p2} tint="#F4EADF" />
        <Leaf v={p1} tint="#F8F0E7" />
        {/* 표지 */}
        <Leaf v={cover} cover>
          <View style={st.coverIn}>
            <Text style={[T.tag, { color: C.lime }]}>두리번 도감{placeNo != null ? ` · ${no(placeNo)}` : ''}</Text>
            <View style={{ flex: 1 }} />
            <Text style={[T.display, { color: C.cream, fontSize: 26, lineHeight: 32 }]} numberOfLines={3}>{title}</Text>
            {sub ? <Text style={[T.meta, { color: 'rgba(251,244,238,0.75)' }]}>{sub}</Text> : null}
            <View style={st.band} />
          </View>
        </Leaf>
      </Animated.View>
    </Animated.View>
  );
}

/** 왼쪽 등을 축으로 넘어가는 한 장. 0 → 닫힘, 1 → 왼쪽으로 완전히 넘어감. */
function Leaf({ v, cover, tint, children }: { v: SharedValue<number>; cover?: boolean; tint?: string; children?: React.ReactNode }) {
  const s = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { translateX: -W / 2 }, { rotateY: `${-v.value * 172}deg` }, { translateX: W / 2 }],
    zIndex: v.value > 0.5 ? 0 : 2,
  }));
  return (
    <Animated.View style={[st.block, cover ? st.cover : { backgroundColor: tint }, { backfaceVisibility: 'hidden' }, s]}>
      {children}
    </Animated.View>
  );
}

const st = StyleSheet.create({
  stage: { backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  block: { position: 'absolute', left: 0, top: 0, width: W, height: H, borderTopRightRadius: 14, borderBottomRightRadius: 14, borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  pagesBlock: { backgroundColor: '#FFFBF6', padding: 20, gap: 10, boxShadow: '0 18px 40px rgba(60,10,16,0.18)' },
  cover: { backgroundColor: C.wine, boxShadow: '0 18px 40px rgba(60,10,16,0.28)' },
  coverIn: { flex: 1, padding: 20, gap: 6 },
  band: { position: 'absolute', left: 14, top: 0, bottom: 0, width: 6, backgroundColor: 'rgba(197,230,74,0.85)' },
  lineA: { height: 8, borderRadius: 4, backgroundColor: 'rgba(96,17,26,0.08)' },
  lineB: { height: 8, width: '60%', borderRadius: 4, backgroundColor: 'rgba(96,17,26,0.08)' },
});
