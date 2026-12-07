// 두리번 brand lockup from the brand-book cover: the wordmark with Duri, the lime look-around arrows and the ticks.
// Flat brand colours, exact traced vectors. The wordmark bleeds off both sides like on the cover.
import { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';

import { COVER } from '@/components/coverScene';
import { WORDMARK, WORDMARK_LETTERS } from '@/components/wordmark';
import { DURI } from '@/components/duriPaths';
import { C, F } from '@/theme';

export const LOGO_BOX = { x: 0, y: 36, w: 348, h: 316 };

export function BrandLogo({ style, light }: { style?: StyleProp<ViewStyle>; light?: boolean }) {
  const ink = light ? '#FBF4EE' : C.wine;
  return (
    <Svg viewBox={`${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.w} ${LOGO_BOX.h}`} style={[{ width: '100%', aspectRatio: LOGO_BOX.w / LOGO_BOX.h }, style]} accessibilityLabel="두리번 로고">
      {DURI.arrows.map((d, i) => <Path key={'a' + i} d={d} fill={C.lime} />)}
      {DURI.ticks.map((d, i) => <Path key={'t' + i} d={d} fill={ink} />)}
      <Path d={WORDMARK} fill={ink} fillRule="evenodd" />
      <Path d={DURI.body} fill={ink} />
      <G>
        {DURI.eyes.map(([cx, cy, a, b, ang], i) => <Ellipse key={'e' + i} cx={cx} cy={cy} rx={a} ry={b} transform={`rotate(${ang} ${cx} ${cy})`} fill={light ? C.wine : '#FBF4EE'} />)}
        {DURI.pupils.map(([x, y, r], i) => <Ellipse key={'p' + i} cx={x} cy={y} rx={r} ry={r} fill={ink} />)}
      </G>
    </Svg>
  );
}

/* ---------- The brand-book cover, alive: login screen ---------- */
// Same layout as the cover: wordmark + Duri, the tagline with its lime underline, the lime road winding to the pin.
// Duri looks around (pupils), the arrows sway, the pin drops in. The town silhouette is a separate strip (CoverTown).
const CV = { x: 0, y: 36, w: 348, h: 424 };
const AC = [192, 135]; // centre of the look-around arrows
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function BrandCover({ width }: { width: number }) {
  const h = (width * CV.h) / CV.w;
  const look = useSharedValue(0), sway = useSharedValue(0), pin = useSharedValue(0);
  useEffect(() => {
    const E = Easing.inOut(Easing.sin);
    look.set(withRepeat(withSequence(withDelay(900, withTiming(-1, { duration: 700, easing: E })), withDelay(900, withTiming(1, { duration: 900, easing: E })), withDelay(700, withTiming(0, { duration: 600, easing: E }))), -1, false, undefined, ReduceMotion.System));
    sway.set(withRepeat(withSequence(withTiming(1, { duration: 1800, easing: E }), withTiming(-1, { duration: 1800, easing: E })), -1, true, undefined, ReduceMotion.System));
    pin.set(withDelay(700, withSpring(1, { damping: 9, stiffness: 140 })));
  }, [look, sway, pin]);
  const [P0, P1] = DURI.pupils;
  const p0 = useAnimatedProps(() => ({ cx: P0[0] + look.get() * 5, cy: P0[1] - Math.abs(look.get()) * 2 }));
  const p1 = useAnimatedProps(() => ({ cx: P1[0] + look.get() * 5, cy: P1[1] - Math.abs(look.get()) * 2 }));
  const arrows = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.get() * 7}deg` }] }));
  const pinS = useAnimatedStyle(() => ({ opacity: Math.min(1, pin.get() * 1.5), transform: [{ translateY: (1 - pin.get()) * -40 }] }));
  const vb = `${CV.x} ${CV.y} ${CV.w} ${CV.h}`;
  const origin = `${((AC[0] - CV.x) / CV.w) * 100}% ${((AC[1] - CV.y) / CV.h) * 100}%`;
  return (
    <View style={{ width, height: h }} accessibilityRole="image" accessibilityLabel="두리번, 동네를 새롭게 보다">
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: origin }, arrows]}>
        <Svg width="100%" height="100%" viewBox={vb}>{DURI.arrows.map((d, i) => <Path key={i} d={d} fill={C.lime} />)}</Svg>
      </Animated.View>
      <Svg width="100%" height="100%" viewBox={vb} style={StyleSheet.absoluteFill}>
        <Path d={COVER.road} fill={C.lime} fillRule="evenodd" />
      </Svg>
      {LETTERS.map((l, i) => <Letter key={l.key} d={WORDMARK_LETTERS[l.key]} i={i} vb={vb} origin={`${(l.x / CV.w) * 100}% ${((l.y - CV.y) / CV.h) * 100}%`} />)}
      <Svg width="100%" height="100%" viewBox={vb} style={StyleSheet.absoluteFill}>
        {DURI.ticks.map((d, i) => <Path key={'t' + i} d={d} fill={C.wine} />)}
        <Path d={DURI.body} fill={C.wine} />
        {DURI.eyes.map(([cx, cy, a, b, ang], i) => <Ellipse key={'e' + i} cx={cx} cy={cy} rx={a} ry={b} transform={`rotate(${ang} ${cx} ${cy})`} fill="#FBF4EE" />)}
        <AnimatedCircle animatedProps={p0} r={P0[2]} fill={C.wine} />
        <AnimatedCircle animatedProps={p1} r={P1[2]} fill={C.wine} />
        <SvgText x={340} y={342} textAnchor="end" fontFamily={F.heavy} fontSize={17.5} letterSpacing={0.4} fill={C.wine}>동네를 새롭게 보다</SvgText>
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, pinS]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox={vb}><Path d={COVER.pin} fill={C.wine} fillRule="evenodd" /></Svg>
      </Animated.View>
    </View>
  );
}

// 두 · 리 · 번 drop in one after another with a little bounce, then hop in a wave every few seconds.
const LETTERS = [{ key: 'du', x: 62, y: 335 }, { key: 'ri', x: 175, y: 325 }, { key: 'beon', x: 292, y: 318 }] as const;
function Letter({ d, i, vb, origin }: { d: string; i: number; vb: string; origin: string }) {
  const drop = useSharedValue(0), hop = useSharedValue(0);
  useEffect(() => {
    drop.set(withDelay(250 + i * 140, withSpring(1, { damping: 9, stiffness: 150, mass: 0.8 })));
    hop.set(withDelay(1800 + i * 110, withRepeat(withSequence(
      withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 7, stiffness: 220 }),
      withDelay(3600, withTiming(0, { duration: 1 })),
    ), -1, false, undefined, ReduceMotion.System)));
  }, [drop, hop, i]);
  const a = useAnimatedStyle(() => {
    const t = drop.get();
    return {
      opacity: Math.min(1, t * 2),
      transform: [{ translateY: (1 - t) * -46 - hop.get() * 7 }, { rotate: `${(1 - t) * (i % 2 ? 8 : -8)}deg` }, { scale: 0.7 + 0.3 * t + hop.get() * 0.03 }],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: origin }, a]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={vb}><Path d={d} fill={C.wine} fillRule="evenodd" /></Svg>
    </Animated.View>
  );
}

const TOWN = { y: 405, h: 101 };
export function CoverTown({ width }: { width: number }) {
  return (
    <Svg width={width} height={(width * TOWN.h) / CV.w} viewBox={`0 ${TOWN.y} ${CV.w} ${TOWN.h}`} pointerEvents="none">
      <Path d={COVER.town} fill={C.lime} fillRule="evenodd" />
    </Svg>
  );
}
