// 두리번 로고 3D: 브랜드 벡터(wordmark.ts·duriPaths.ts) 그대로, 같은 모양을 뒤로 여러 겹 밀어 두께를 만들고
// 윗면 음영과 왼쪽 위 테두리 빛을 얹은 무광 토이 느낌. 시안: ~/dev/duribeon-design-src/logo3d (build.mjs).
// 등장: 글자 셋이 차례로 솟고 → 두리가 톡 → 라임 화살표가 한 바퀴 돌아 자리 잡고 → 틱. 쉴 때: 천천히 기울어 입체가 드러나고,
// 두리가 두리번거리며 가끔 깜빡인다. 누르면 화살표가 한 바퀴 더 돈다. 동작 줄이기면 완성된 모습으로 멈춰 있다.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { DURI } from '@/components/duriPaths';
import { WORDMARK_LETTERS } from '@/components/wordmark';

const VB = { x: 0, y: 36, w: 348, h: 330 };
const VIEWBOX = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;
const EX = 0.42, EY = 0.62; // 두께가 밀리는 방향(빛은 왼쪽 위)
const pct = (x: number, y: number) => `${((x - VB.x) / VB.w) * 100}% ${((y - VB.y) / VB.h) * 100}%`;
const DURI_C = pct(174, 165), ARROW_C = pct(192, 135);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** 같은 모양을 뒤로 depth겹 밀어 옆면을 만들고, 윗면 + 왼쪽 위 테두리 빛(같은 모양을 조금 밀어 덮어 가장자리만 남김) */
function Solid({ d, id, top, side, depth, rule = 'nonzero', hi = 'rgba(255,255,255,0.28)' }: { d: string; id: string; top: string; side: string; depth: number; rule?: 'nonzero' | 'evenodd'; hi?: string }) {
  return (
    <G>
      {Array.from({ length: depth }, (_, k) => depth - k).map((i) => <Path key={i} d={d} fill={side} fillRule={rule} transform={`translate(${(EX * i).toFixed(2)} ${(EY * i).toFixed(2)})`} />)}
      <Path d={d} fill={top} fillRule={rule} />
      <G clipPath={`url(#${id})`}>
        <Path d={d} fill={hi} fillRule={rule} />
        <Path d={d} fill={top} fillRule={rule} transform="translate(1.1 1.5)" />
      </G>
    </G>
  );
}

function Grads() {
  return (
    <Defs>
      <LinearGradient id="wTop" x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor="#8A2333" /><Stop offset="0.55" stopColor="#651320" /><Stop offset="1" stopColor="#4E0C16" /></LinearGradient>
      <RadialGradient id="bTop" cx="38%" cy="22%" r="85%"><Stop offset="0" stopColor="#9A2E3E" /><Stop offset="0.45" stopColor="#6A1520" /><Stop offset="1" stopColor="#3C060E" /></RadialGradient>
      <LinearGradient id="lTop" x1="0" y1="0" x2="0.2" y2="1"><Stop offset="0" stopColor="#E6F890" /><Stop offset="1" stopColor="#AFCB36" /></LinearGradient>
      <RadialGradient id="eye" cx="45%" cy="40%" r="80%"><Stop offset="0" stopColor="#FFFDF9" /><Stop offset="1" stopColor="#EFE3DA" /></RadialGradient>
      <RadialGradient id="pup" cx="35%" cy="30%" r="80%"><Stop offset="0" stopColor="#7E2230" /><Stop offset="1" stopColor="#2E040A" /></RadialGradient>
      <RadialGradient id="shadow" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#3C060E" stopOpacity="0.3" /><Stop offset="1" stopColor="#3C060E" stopOpacity="0" /></RadialGradient>
      {(['du', 'ri', 'beon'] as const).map((k) => <ClipPath key={k} id={`c_${k}`}><Path d={WORDMARK_LETTERS[k]} fillRule="evenodd" /></ClipPath>)}
      <ClipPath id="c_body"><Path d={DURI.body} /></ClipPath>
      {DURI.arrows.map((d, i) => <ClipPath key={i} id={`c_a${i}`}><Path d={d} /></ClipPath>)}
      {DURI.ticks.map((d, i) => <ClipPath key={i} id={`c_t${i}`}><Path d={d} /></ClipPath>)}
      {DURI.eyes.map(([cx, cy, a, b, ang], i) => <ClipPath key={i} id={`c_e${i}`}><Ellipse cx={cx} cy={cy} rx={a} ry={b} rotation={ang} origin={`${cx}, ${cy}`} /></ClipPath>)}
    </Defs>
  );
}

/** 한 겹: 같은 viewBox의 Svg를 겹쳐 쌓고, 겹마다 시차(z)만큼 기울기를 따라 움직인다 */
function Layer({ z, tx, ty, scale, style, children }: { z: number; tx: SharedValue<number>; ty: SharedValue<number>; scale: number; style?: React.ComponentProps<typeof Animated.View>['style']; children: React.ReactNode }) {
  const par = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() * z * scale }, { translateY: ty.get() * z * scale }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, par]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg width="100%" height="100%" viewBox={VIEWBOX}><Grads />{children}</Svg>
      </Animated.View>
    </Animated.View>
  );
}

export function BrandLogo3D({ width, style, onPress }: { width: number; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const reduce = useReducedMotion();
  const height = (width * VB.h) / VB.w;
  const k = width / VB.w; // viewBox 1 → 화면 pt
  const l0 = useSharedValue(reduce ? 1 : 0), l1 = useSharedValue(reduce ? 1 : 0), l2 = useSharedValue(reduce ? 1 : 0);
  const duri = useSharedValue(reduce ? 1 : 0);
  const spin = useSharedValue(reduce ? 0 : -220);
  const arrowsIn = useSharedValue(reduce ? 1 : 0);
  const ticks = useSharedValue(reduce ? 1 : 0);
  const tx = useSharedValue(0), ty = useSharedValue(0), look = useSharedValue(0), blink = useSharedValue(0), sway = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    const S = { damping: 11, stiffness: 140 };
    l0.set(withSpring(1, S)); l1.set(withDelay(120, withSpring(1, S))); l2.set(withDelay(240, withSpring(1, S)));
    duri.set(withDelay(520, withSpring(1, { damping: 9, stiffness: 160 })));
    arrowsIn.set(withDelay(760, withTiming(1, { duration: 250 })));
    spin.set(withDelay(760, withSpring(0, { damping: 10, stiffness: 70 })));
    ticks.set(withDelay(1100, withTiming(1, { duration: 350 })));
    const E = Easing.inOut(Easing.sin);
    // 쉬는 동안: 천천히 기울어 두께가 보이고, 두리번거리고, 가끔 깜빡인다
    tx.set(withDelay(1800, withRepeat(withSequence(withTiming(0.6, { duration: 3200, easing: E }), withTiming(-0.6, { duration: 3200, easing: E })), -1, true)));
    ty.set(withDelay(1800, withRepeat(withSequence(withTiming(-0.45, { duration: 4100, easing: E }), withTiming(0.35, { duration: 4100, easing: E })), -1, true)));
    look.set(withDelay(1800, withRepeat(withSequence(withTiming(-1, { duration: 700, easing: E }), withDelay(900, withTiming(1, { duration: 900, easing: E })), withDelay(700, withTiming(0, { duration: 600, easing: E })), withDelay(1200, withTiming(0, { duration: 1 }))), -1)));
    blink.set(withDelay(2600, withRepeat(withSequence(withDelay(3600, withTiming(1, { duration: 80 })), withTiming(0, { duration: 120 })), -1)));
    sway.set(withDelay(2000, withRepeat(withSequence(withTiming(5, { duration: 3400, easing: E }), withTiming(-5, { duration: 3400, easing: E })), -1, true)));
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const press = () => {
    if (!reduce) spin.set(withSequence(withTiming(spin.get() + 360, { duration: 900, easing: Easing.bezier(0.23, 1, 0.32, 1) }), withTiming(0, { duration: 0 })));
    onPress?.();
  };

  const tilt = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateX: `${-ty.get() * 10}deg` }, { rotateY: `${tx.get() * 12}deg` }] }));
  const shadow = useAnimatedStyle(() => ({ transform: [{ translateX: -tx.get() * 6 * k }], opacity: l0.get() }));
  const ls0 = useAnimatedStyle(() => ({ opacity: Math.min(1, l0.get() * 3), transform: [{ translateY: (1 - l0.get()) * 40 * k }] }));
  const ls1 = useAnimatedStyle(() => ({ opacity: Math.min(1, l1.get() * 3), transform: [{ translateY: (1 - l1.get()) * 40 * k }] }));
  const ls2 = useAnimatedStyle(() => ({ opacity: Math.min(1, l2.get() * 3), transform: [{ translateY: (1 - l2.get()) * 40 * k }] }));
  const ls = [ls0, ls1, ls2];
  const duriStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, duri.get() * 4), transform: [{ scale: 0.6 + 0.4 * duri.get() }] }));
  const arrowStyle = useAnimatedStyle(() => ({ opacity: arrowsIn.get(), transform: [{ rotate: `${spin.get() + sway.get()}deg` }] }));
  const tickStyle = useAnimatedStyle(() => ({ opacity: ticks.get() }));
  const [P0, P1] = DURI.pupils;
  const pp0 = useAnimatedProps(() => ({ cx: P0[0] + look.get() * 5, cy: P0[1] - Math.abs(look.get()) * 2 }));
  const pp1 = useAnimatedProps(() => ({ cx: P1[0] + look.get() * 5, cy: P1[1] - Math.abs(look.get()) * 2 }));
  const ph0 = useAnimatedProps(() => ({ cx: P0[0] + look.get() * 5 - P0[2] * 0.32, cy: P0[1] - Math.abs(look.get()) * 2 - P0[2] * 0.34 }));
  const ph1 = useAnimatedProps(() => ({ cx: P1[0] + look.get() * 5 - P1[2] * 0.32, cy: P1[1] - Math.abs(look.get()) * 2 - P1[2] * 0.34 }));
  const pp = [pp0, pp1], ph = [ph0, ph1];
  const lid = useAnimatedProps(() => ({ opacity: blink.get() }));

  return (
    <Pressable onPress={press} accessibilityRole="image" accessibilityLabel="두리번 로고" style={[{ width, height }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, tilt]}>
        <Layer z={0} tx={tx} ty={ty} scale={k} style={shadow}><Ellipse cx={174} cy={352} rx={150} ry={14} fill="url(#shadow)" /></Layer>
        {(['du', 'ri', 'beon'] as const).map((key, i) => (
          <Layer key={key} z={1.5} tx={tx} ty={ty} scale={k} style={ls[i]}>
            <Solid d={WORDMARK_LETTERS[key]} id={`c_${key}`} top="url(#wTop)" side="#3A0710" depth={9} rule="evenodd" />
          </Layer>
        ))}
        <Layer z={4} tx={tx} ty={ty} scale={k} style={tickStyle}>
          {DURI.ticks.map((d, i) => <Solid key={i} d={d} id={`c_t${i}`} top="url(#wTop)" side="#3A0710" depth={5} />)}
        </Layer>
        <Layer z={3} tx={tx} ty={ty} scale={k} style={[{ transformOrigin: DURI_C }, duriStyle]}>
          <Solid d={DURI.body} id="c_body" top="url(#bTop)" side="#2E050B" depth={8} hi="rgba(255,255,255,0.22)" />
          {DURI.eyes.map(([cx, cy, a, b, ang], i) => (
            <G key={i}>
              <Ellipse cx={cx + EX * 2} cy={cy + EY * 2} rx={a} ry={b} rotation={ang} origin={`${cx + EX * 2}, ${cy + EY * 2}`} fill="#3A0710" />
              <Ellipse cx={cx} cy={cy} rx={a} ry={b} rotation={ang} origin={`${cx}, ${cy}`} fill="url(#eye)" />
              <G clipPath={`url(#c_e${i})`}>
                <AnimatedCircle animatedProps={pp[i]} r={DURI.pupils[i][2]} fill="url(#pup)" />
                <AnimatedCircle animatedProps={ph[i]} r={DURI.pupils[i][2] * 0.2} fill="#FFFFFF" opacity={0.6} />
                <AnimatedRect animatedProps={lid} x={cx - 40} y={cy - 44} width={80} height={88} fill="#60111A" />
              </G>
            </G>
          ))}
        </Layer>
        <Layer z={6} tx={tx} ty={ty} scale={k} style={[{ transformOrigin: ARROW_C }, arrowStyle]}>
          {DURI.arrows.map((d, i) => <Solid key={i} d={d} id={`c_a${i}`} top="url(#lTop)" side="#7E9A1A" depth={6} hi="rgba(255,255,255,0.5)" />)}
        </Layer>
      </Animated.View>
      <View style={StyleSheet.absoluteFill} />
    </Pressable>
  );
}
