// 동네 친구 카드: 생물 도감의 상세, 또는 퀘스트 보상으로 새 친구가 오는 순간(라임 빛살이 돌고 두리가 축하).
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { MascotView } from '@/components/MascotView';
import { Button } from '@/components/ui';
import { CRITTERS, KIND_LABEL, critterById, josa } from '@/data/critters';
import { C, F, R, T } from '@/theme';

type Props = { id: string | null; reward?: number; met?: string; onClose: () => void; primary: { label: string; onPress: () => void } };

export function CritterCard({ id, reward, met, onClose, primary }: Props) {
  const sway = useSharedValue(0);
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!id) return;
    sway.value = withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1100, easing: Easing.inOut(Easing.sin) })), -1, true, undefined, ReduceMotion.System);
    spin.value = withRepeat(withTiming(360, { duration: 14000, easing: Easing.linear }), -1, false, undefined, ReduceMotion.System);
  }, [id, sway, spin]);
  const swayS = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * 3}deg` }, { translateY: -Math.abs(sway.value) * 3 }] }));
  const spinS = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  if (!id) return null;
  const c = critterById(id);
  const no = String(CRITTERS.findIndex((x) => x.id === id) + 1).padStart(2, '0');
  const isNew = reward != null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <BlurView tint="light" intensity={30} style={StyleSheet.absoluteFill} />
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(42,11,16,0.35)' }]} onPress={onClose} accessibilityLabel="닫기" />
      <View style={st.wrap} pointerEvents="box-none">
        <Animated.View entering={ZoomIn.springify().damping(13).reduceMotion(ReduceMotion.System)} style={st.card}>
          {isNew && <MascotView mode="celebrate" shadow={false} style={{ position: 'absolute', left: 6, top: 6, width: 64, height: 64 }} />}
          <View style={st.stage}>
            {isNew ? (
              <Animated.View style={[st.rays, spinS]}>
                <Svg width={240} height={240} viewBox="-120 -120 240 240">
                  {Array.from({ length: 10 }).map((_, i) => {
                    const a = (i * Math.PI) / 5, w = 0.17;
                    const p = (r: number, t: number) => `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`;
                    return <Path key={i} d={`M0 0 L${p(118, a - w)} L${p(118, a + w)} Z`} fill={C.lime} opacity={0.55} />;
                  })}
                </Svg>
              </Animated.View>
            ) : <View style={st.glow} />}
            <Animated.View style={swayS}><Image source={c.img} style={{ width: 180, height: 180 }} contentFit="contain" /></Animated.View>
          </View>
          <View style={st.tag}><Text style={[T.tag, { color: '#fff', fontSize: 11 }]}>{isNew ? `새 친구 · ${KIND_LABEL[c.kind]}` : `${KIND_LABEL[c.kind]} · No.${no}`}</Text></View>
          <Text style={st.name}>{isNew ? `${c.name}${josa(c.name)} 왔어요!` : c.name}</Text>
          <Text style={[T.body, { color: C.inkSub, textAlign: 'center' }]}>{c.desc}</Text>
          {isNew ? <Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>발걸음 +{reward}</Text> : met ? <Text style={T.meta}>처음 만난 날 · {met.slice(0, 10).replace(/-/g, '.')}</Text> : null}
          <View style={st.btns}>
            <Button tone="secondary" label={isNew ? '계속하기' : '닫기'} onPress={onClose} style={{ flex: 1, height: 50 }} />
            <Button label={primary.label} onPress={primary.onPress} style={{ flex: 1.3, height: 50 }} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, borderRadius: 32, backgroundColor: 'rgba(251,244,238,0.97)', padding: 20, alignItems: 'center', gap: 8, boxShadow: '0 30px 60px rgba(30,10,14,0.35)' } as object,
  stage: { width: 240, height: 210, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute' },
  glow: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(197,230,74,0.3)' },
  tag: { backgroundColor: C.wine, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4 },
  name: { fontFamily: F.bold, fontSize: 26, letterSpacing: -0.8, color: C.ink },
  btns: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 8 },
});
