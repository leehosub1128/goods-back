// 장소 발견: 아직 내 도감에 없는 장소 40m 안에 들어오면 카드가 뒤집히며 나타난다.
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { MascotView } from '@/components/MascotView';
import { Button, GlassFill } from '@/components/ui';
import { categoryOf, type PlaceSummary } from '@/data/types';
import { C, EASE, R, T, no } from '@/theme';

export function Discovery({ place, onCollect, onLater }: { place: PlaceSummary; onCollect: () => void; onLater: () => void }) {
  const flip = useSharedValue(90);
  const lift = useSharedValue(40);
  const glow = useSharedValue(0);
  const cat = categoryOf(place.category);

  useEffect(() => {
    const rm = ReduceMotion.System;
    flip.value = withDelay(150, withSpring(0, { damping: 14, stiffness: 120, reduceMotion: rm }));
    lift.value = withDelay(150, withSpring(0, { damping: 16, reduceMotion: rm }));
    glow.value = withRepeat(withTiming(1, { duration: 2400, easing: EASE, reduceMotion: rm }), -1, true, undefined, rm);
  }, [flip, lift, glow]);

  const card = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { translateY: lift.value }, { rotateY: `${flip.value}deg` }],
    opacity: flip.value > 80 ? 0 : 1,
  }));
  const halo = useAnimatedStyle(() => ({ opacity: 0.35 + glow.value * 0.35, transform: [{ scale: 0.9 + glow.value * 0.15 }] }));

  return (
    <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
      <BlurView intensity={25} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(42,11,16,0.18)' }]} />
      <View style={st.center}>
        <Animated.View style={[st.halo, { backgroundColor: cat.tint }, halo]} />
        <Animated.View style={[st.card, card]}>
          <View style={[st.art, { backgroundColor: cat.tint }]}>
            {place.coverPhoto ? <Image source={place.coverPhoto} style={StyleSheet.absoluteFill} contentFit="cover" /> : <MascotView mode="look" style={{ width: 120, height: 120 }} />}
            <View style={st.badge}><Text style={[T.tag, { color: C.wine }]}>{cat.label} 도감 · {no(place.no)}</Text></View>
          </View>
          <View style={{ padding: 18, gap: 4 }}>
            <Text style={[T.tag, { color: C.wine }]}>새 장소 발견</Text>
            <Text style={T.display}>{place.name}</Text>
            <Text style={T.meta}>이웃 기록 {place.recordCount}건 · {place.distanceM}m 앞</Text>
          </View>
        </Animated.View>
        <View style={st.actions}>
          <Button label="내 도감에 담기" onPress={onCollect} />
          <View style={{ borderRadius: R.pill, overflow: 'hidden' }}>
            <GlassFill radius={R.pill} />
            <Button tone="ghost" label="나중에 할게요" onPress={onLater} />
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 22 },
  halo: { position: 'absolute', width: 360, height: 360, borderRadius: 180, filter: [{ blur: 50 }] } as object,
  card: { width: '100%', maxWidth: 330, borderRadius: 24, backgroundColor: C.surface, overflow: 'hidden', boxShadow: '0 20px 50px rgba(60,10,16,0.25)' },
  art: { height: 220, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: 12, top: 12, height: 28, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.85)', justifyContent: 'center' },
  actions: { alignSelf: 'stretch', gap: 8 },
});
