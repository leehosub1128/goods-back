// 지도 위의 나: 애니멀 크로싱풍 3D 여행자(와인 버킷햇·재킷, 크림 반바지, 갈색 부츠, 침낭 얹은 라임 배낭). three.js로 미리 렌더한 스프라이트를 넘겨 움직인다.
// walk(걷기, 3/4 오른쪽 — 왼쪽으로 갈 때는 뒤집는다), idle(숨쉬며 두리번), cheer(폴짝). 동작 줄이기 설정이면 첫 장면에 멈춘다.
// 원본: scratchpad toy/traveler.html → render.mjs (프레임 256px).
import { useEffect } from 'react';
import { Image, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

export type ToyMode = 'walk' | 'idle' | 'cheer';

const SHEETS = {
  walk: { src: require('../../assets/toy/toy-walk.png'), n: 12, fps: 14 },
  idle: { src: require('../../assets/toy/toy-idle.png'), n: 24, fps: 9 },
  cheer: { src: require('../../assets/toy/toy-cheer.png'), n: 14, fps: 16 },
} as const;

export function ToyWalker({ mode = 'idle', flip, size = 92 }: { mode?: ToyMode; flip?: boolean; size?: number }) {
  const reduce = useReducedMotion();
  const s = SHEETS[mode];
  const t = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(t);
    t.value = 0;
    if (reduce) return;
    t.value = withRepeat(withTiming(s.n, { duration: (s.n / s.fps) * 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [mode, reduce, s.n, s.fps, t]);

  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.floor(t.value % s.n) * size }] }));

  return (
    <View style={{ width: size, height: size, overflow: 'hidden', transform: [{ scaleX: flip ? -1 : 1 }] }} pointerEvents="none" accessibilityLabel="내 위치">
      <Animated.View style={[{ width: size * s.n, height: size }, strip]}>
        <Image source={s.src} style={{ width: size * s.n, height: size }} resizeMode="stretch" />
      </Animated.View>
    </View>
  );
}
