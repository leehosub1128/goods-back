// 도감 꺼내 보기(Scrolltide Sable의 '디스크가 케이스에서 굴러 나와 가운데로 다이브'를 도감에 맞게):
// 유형 색 케이스가 가운데로 떠오르고 → 폴라로이드 사진이 케이스 위로 쓱 빠져나오며 살짝 돌고 →
// 사진 속으로 화면 가득 다이브하면서 그 장소의 시간 화면으로 넘어간다. 동작 줄이기 설정이면 바로 넘어간다.
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { CATEGORY_ICON } from '@/components/Page';
import { categoryOf, type Category, type PhotoSrc } from '@/data/types';
import { C, EASE, F, no } from '@/theme';

export type SleeveTarget = { no: number; name: string; category: Category; photo?: PhotoSrc };

export function SleeveOpen({ t, onDone }: { t: SleeveTarget; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const W = Math.min(260, width * 0.66), H = W * 1.25;
  const rise = useSharedValue(0);   // 케이스 떠오름
  const pull = useSharedValue(0);   // 사진 빠져나옴
  const dive = useSharedValue(0);   // 사진 속으로
  const cat = categoryOf(t.category);
  const Icon = CATEGORY_ICON[t.category];

  useEffect(() => {
    if (reduce) { onDone(); return; }
    rise.value = withSpring(1, { damping: 14, stiffness: 140 });
    pull.value = withDelay(420, withSequence(withTiming(1, { duration: 520, easing: EASE })));
    dive.value = withDelay(1100, withTiming(1, { duration: 520, easing: Easing.in(Easing.cubic) }, (ok) => { if (ok) runOnJS(onDone)(); }));
  }, [reduce, onDone, rise, pull, dive]);

  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.value) * 0.92 }));
  const sleeve = useAnimatedStyle(() => ({
    opacity: 1 - dive.value,
    transform: [{ translateY: (1 - rise.value) * 260 + pull.value * 70 }, { scale: 0.85 + rise.value * 0.15 }, { rotateZ: `${(1 - rise.value) * -8}deg` }],
  }));
  const photo = useAnimatedStyle(() => {
    const k = 1 + dive.value * (Math.max(width, height) / (W * 0.8)) * 1.3;
    return {
      transform: [
        { translateY: (1 - rise.value) * 260 - pull.value * (H * 0.42) },
        { rotateZ: `${pull.value * -4 * (1 - dive.value)}deg` },
        { scale: (0.85 + rise.value * 0.15) * k },
      ],
    };
  });
  const label = useAnimatedStyle(() => ({ opacity: pull.value * (1 - dive.value) }));

  return (
    // 탭바까지 덮도록 모달로 띄운다
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent>
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B0A0D' }, veil]} />
      <View style={st.center}>
        {/* 폴라로이드: 케이스 뒤에서 위로 빠져나온다 */}
        <Animated.View style={[st.polaroid, { width: W * 0.8, position: 'absolute' }, photo]}>
          <View style={{ width: '100%', aspectRatio: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: cat.tint, alignItems: 'center', justifyContent: 'center' }}>
            {t.photo ? <Image source={t.photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon size={56} color={C.wine} />}
          </View>
          <Animated.Text style={[st.caption, label]} numberOfLines={1}>{t.name}</Animated.Text>
        </Animated.View>
        {/* 케이스 */}
        <Animated.View style={[st.sleeve, { width: W, height: H, backgroundColor: cat.tint }, sleeve]}>
          <View style={st.sleeveTop}><Text style={st.no}>{no(t.no)}</Text><Icon size={16} color={C.wine} /></View>
          <View style={st.slot} />
          <Text style={st.sleeveName} numberOfLines={2}>{t.name}</Text>
          <Text style={st.sleeveSub}>{cat.label} 도감</Text>
        </Animated.View>
      </View>
    </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sleeve: { borderRadius: 18, padding: 16, justifyContent: 'flex-end', gap: 4, borderWidth: 3, borderColor: 'rgba(255,255,255,0.6)', boxShadow: '0 20px 40px rgba(0,0,0,0.35)' } as object,
  sleeveTop: { position: 'absolute', top: 14, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  slot: { position: 'absolute', top: 44, left: 16, right: 16, height: 6, borderRadius: 3, backgroundColor: 'rgba(60,10,16,0.25)' },
  no: { fontFamily: F.bold, fontSize: 14, color: C.wine },
  sleeveName: { fontFamily: F.bold, fontSize: 20, color: C.wine },
  sleeveSub: { fontFamily: F.medium, fontSize: 12, color: 'rgba(96,17,26,0.7)' },
  polaroid: { padding: 8, paddingBottom: 26, borderRadius: 6, backgroundColor: '#fff', boxShadow: '0 12px 28px rgba(0,0,0,0.3)' } as object,
  caption: { position: 'absolute', left: 10, right: 10, bottom: 5, fontFamily: F.semibold, fontSize: 13, color: C.ink, textAlign: 'center' },
});
