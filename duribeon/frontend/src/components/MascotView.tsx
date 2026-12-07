// 두리: the brand-book mascot (wine telescope, comma lens-eyes, lime look-around arrows), traced from the brand cover.
// 2.5D: only the body is shaded; eyes stay soft and flat. Motion is split into parts — the body sways or hops,
// the pupils look around, the lids blink, the ticks pulse, the arrows turn — all on the UI thread (Reanimated).
import { forwardRef, useEffect, useId, useImperativeHandle } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing, ReduceMotion, cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { DURI } from './duriPaths';

export type MascotMode = 'idle' | 'walk' | 'look' | 'scan' | 'celebrate' | 'sleep';
export type MascotHandle = { cheer: () => void };
type Props = {
  mode?: MascotMode;
  /** Walking direction in radians (map screen): Duri faces left when heading left. */
  turn?: number;
  style?: StyleProp<ViewStyle>;
  shadow?: boolean;
  /** Show the lime look-around arrows (default: on while looking around or celebrating). */
  arrows?: boolean;
  /** Kept from the old 3D API; ignored. */
  camera?: unknown;
};

const VB = '92 35 200 200'; // centre (192,135) is the arrows' centre, so the arrow layer rotates about its own middle
const WINE = '#60111A';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const ease = Easing.inOut(Easing.quad);
const RM = ReduceMotion.System;
const [P0, P1] = DURI.pupils;
const [E0, E1] = DURI.eyes;

function loop(v: SharedValue<number>, frames: [number, number][], delay = 0) {
  const [first, ...rest] = frames.map(([to, ms]) => withTiming(to, { duration: ms, easing: ease, reduceMotion: RM }));
  v.set(withDelay(delay, withRepeat(withSequence(first, ...rest), -1, false, undefined, RM)));
}

export const MascotView = forwardRef<MascotHandle, Props>(function MascotView({ mode = 'look', turn = 0, style, shadow = true, arrows }, ref) {
  // Gradient/clip ids must be unique per Duri: on web several Duris share one document.
  const u = 'd' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const sway = useSharedValue(0); // body rotation (deg)
  const lift = useSharedValue(0); // body translateY (viewBox units)
  const squash = useSharedValue(0); // 0..1 breathing squash
  const spin = useSharedValue(0); // cheer spin (deg)
  const look = useSharedValue(0); // pupils -1 (left-down) .. 1 (right-up)
  const blink = useSharedValue(0); // 0 open .. 1 closed
  const tick = useSharedValue(0);
  const ring = useSharedValue(0);
  const showArrows = arrows ?? (mode === 'look' || mode === 'scan' || mode === 'celebrate');

  useEffect(() => {
    [sway, lift, squash, spin, look].forEach((v) => { cancelAnimation(v); v.set(0); });
    if (mode === 'look') {
      loop(sway, [[-5, 650], [-5, 800], [4, 650], [4, 800], [0, 700]]);
      loop(look, [[-1, 650], [-1, 800], [1, 650], [1, 800], [0, 700]]);
    }
    if (mode === 'scan') loop(look, [[-1, 600], [1, 600]]);
    if (mode === 'walk') { loop(lift, [[0, 100], [-10, 220], [0, 220]]); loop(sway, [[-4, 270], [4, 270]]); }
    if (mode === 'celebrate') loop(lift, [[0, 700], [-18, 260], [0, 260], [0, 500]]);
    if (mode === 'sleep') loop(sway, [[-6, 1500], [-2, 1500]]);
    loop(squash, mode === 'scan' ? [[1, 600], [0, 600]] : [[1, 1500], [0, 1500]]);
    blink.set(withRepeat(withSequence(withTiming(0, { duration: 3600 }), withTiming(1, { duration: 90 }), withTiming(1, { duration: 70 }), withTiming(0, { duration: 110 })), -1, false, undefined, RM));
    loop(tick, mode === 'celebrate' ? [[1, 420], [0, 420]] : [[1, 720], [0, 720]]);
    ring.set(0);
    ring.set(withRepeat(withTiming(360, { duration: 6000, easing: Easing.linear, reduceMotion: RM }), -1, false, undefined, RM));
    return () => { [sway, lift, squash, spin, look, blink, tick, ring].forEach((v) => cancelAnimation(v)); };
  }, [mode, sway, lift, squash, spin, look, blink, tick, ring]);

  useImperativeHandle(ref, () => ({
    cheer: () => {
      spin.set(0);
      spin.set(withSequence(withTiming(-360, { duration: 900, easing: Easing.bezier(0.34, 1.3, 0.64, 1) }), withTiming(0, { duration: 0 })));
      lift.set(withSequence(withSpring(-30, { damping: 9 }), withSpring(0, { damping: 9 })));
    },
  }));

  const flip = mode === 'walk' && Math.sin(turn) < -0.2 ? -1 : 1;
  const bodyStyle = useAnimatedStyle(() => {
    const k = squash.get() * 0.035;
    return { transform: [{ translateY: `${lift.get() / 2}%` }, { rotate: `${sway.get() + spin.get()}deg` }, { scaleX: (1 + k) * flip }, { scaleY: 1 - k }] };
  });
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${ring.get()}deg` }] }));
  const shadowStyle = useAnimatedStyle(() => ({ opacity: 1 + lift.get() / 40, transform: [{ scaleX: 1 + lift.get() / 60 }] }));
  const tickStyle = useAnimatedStyle(() => ({ opacity: 0.65 + tick.get() * 0.35, transform: [{ scale: 0.92 + tick.get() * 0.16 }] }));
  // Pupils stay at the lens edge (the comma look) and move only a little: up to (-7,4) and (3,-2).
  const pr = mode === 'celebrate' ? 0.8 : 1;
  const p0 = useAnimatedProps(() => { const l = look.get(); return { cx: P0[0] + (l < 0 ? 7 * l : 3 * l), cy: P0[1] + (l < 0 ? -4 * l : -2 * l), r: P0[2] * pr }; });
  const p1 = useAnimatedProps(() => { const l = look.get(); return { cx: P1[0] + (l < 0 ? 7 * l : 3 * l), cy: P1[1] + (l < 0 ? -4 * l : -2 * l), r: P1[2] * pr }; });
  // Lids slide down over each eye (clipped to it): open sits 50 units above.
  const l0 = useAnimatedProps(() => ({ y: E0[1] - 74 + blink.get() * 50 }));
  const l1 = useAnimatedProps(() => ({ y: E1[1] - 74 + blink.get() * 50 }));

  return (
    <View style={[styles.box, style]} pointerEvents="none" accessibilityRole="image" accessibilityLabel="두리">
      {shadow && (
        <Animated.View style={[StyleSheet.absoluteFill, shadowStyle]}>
          <Svg width="100%" height="100%" viewBox={VB}>
            <Defs><RadialGradient id={`${u}f`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#3C060E" stopOpacity={0.3} /><Stop offset="1" stopColor="#3C060E" stopOpacity={0} /></RadialGradient></Defs>
            <Ellipse cx={135} cy={228} rx={32} ry={5.5} fill={`url(#${u}f)`} />
          </Svg>
        </Animated.View>
      )}
      {showArrows && (
        <Animated.View style={[StyleSheet.absoluteFill, ringStyle]}>
          <Svg width="100%" height="100%" viewBox={VB}>
            <Defs><LinearGradient id={`${u}l`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#E3F78A" /><Stop offset="1" stopColor="#A9C92E" /></LinearGradient></Defs>
            {DURI.arrows.map((d, i) => <Path key={i} d={d} fill={`url(#${u}l)`} stroke="#8FAE1E" strokeWidth={0.6} strokeOpacity={0.5} />)}
          </Svg>
        </Animated.View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, styles.pivot, bodyStyle]}>
        {mode !== 'sleep' && (
          <Animated.View style={[StyleSheet.absoluteFill, styles.tickPivot, tickStyle]}>
            <Svg width="100%" height="100%" viewBox={VB}>
              <Defs><LinearGradient id={`${u}t`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#8A2333" /><Stop offset="1" stopColor="#4A0A13" /></LinearGradient></Defs>
              {DURI.ticks.map((d, i) => <Path key={i} d={d} fill={`url(#${u}t)`} />)}
            </Svg>
          </Animated.View>
        )}
        <Svg width="100%" height="100%" viewBox={VB}>
          <Defs>
            <RadialGradient id={`${u}b`} cx="38%" cy="22%" r="85%"><Stop offset="0" stopColor="#9A2E3E" /><Stop offset="0.45" stopColor="#6A1520" /><Stop offset="1" stopColor="#3C060E" /></RadialGradient>
            <RadialGradient id={`${u}h`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient>
            <RadialGradient id={`${u}s`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#1E0206" stopOpacity={0.45} /><Stop offset="1" stopColor="#1E0206" stopOpacity={0} /></RadialGradient>
            <RadialGradient id={`${u}e`} cx="45%" cy="40%" r="80%"><Stop offset="0" stopColor="#FFFDF9" /><Stop offset="1" stopColor="#F6EEE8" /></RadialGradient>
            <ClipPath id={`${u}cb`}><Path d={DURI.body} /></ClipPath>
            {DURI.eyes.map(([cx, cy, a, b, ang], i) => (
              <ClipPath key={i} id={`${u}ce${i}`}><Ellipse cx={cx} cy={cy} rx={a * 0.97} ry={b * 0.97} transform={`rotate(${ang} ${cx} ${cy})`} /></ClipPath>
            ))}
          </Defs>
          <Path d={DURI.body} fill={`url(#${u}b)`} />
          <G clipPath={`url(#${u}cb)`}>
            <Ellipse cx={170} cy={112} rx={46} ry={20} transform="rotate(-24 170 112)" fill={`url(#${u}h)`} />
            <Ellipse cx={128} cy={150} rx={14} ry={30} transform="rotate(20 128 150)" fill={`url(#${u}h)`} opacity={0.6} />
            <Ellipse cx={225} cy={160} rx={40} ry={22} transform="rotate(-30 225 160)" fill={`url(#${u}s)`} />
            <Ellipse cx={140} cy={220} rx={22} ry={12} fill={`url(#${u}s)`} />
          </G>
          {DURI.eyes.map(([cx, cy, a, b, ang], i) => (
            <Ellipse key={i} cx={cx} cy={cy} rx={a * 0.97} ry={b * 0.97} transform={`rotate(${ang} ${cx} ${cy})`} fill={`url(#${u}e)`} />
          ))}
          {mode !== 'sleep' && <>
            <AnimatedCircle animatedProps={p0} fill="#5A0F18" />
            <AnimatedCircle animatedProps={p1} fill="#5A0F18" />
          </>}
          {DURI.eyes.map(([cx, cy, , , ang], i) => (
            <G key={i} clipPath={`url(#${u}ce${i})`}>
              {mode === 'sleep'
                ? <Rect x={cx - 40} y={cy - 44} width={80} height={44} fill={WINE} transform={`rotate(${ang - 28} ${cx} ${cy})`} />
                : <AnimatedRect animatedProps={i === 0 ? l0 : l1} x={cx - 40} width={80} height={50} fill={WINE} />}
            </G>
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  box: { aspectRatio: 1 },
  pivot: { transformOrigin: '18% 93.5%' }, // the tail tip (128,222)
  tickPivot: { transformOrigin: '54% 47.5%' }, // the head (200,130)
});
