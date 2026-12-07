// 첫 홈 안내: 가입하고 처음 지도에 오면 한 번만, 두리가 '두리번은 이렇게 써요' 세 걸음을 알려 준다.
// 지도는 살짝 어두워지고 탭바의 카메라는 밝게 남아서, 첫 장면을 어디서 남기는지 눈에 들어온다. 계정마다 한 번.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { BookOpen, Camera, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriSays } from '@/components/DuriSays';
import { Button } from '@/components/ui';
import { userKey } from '@/lib/userKey';
import { useSession } from '@/store';
import { C, LAYOUT, R, T } from '@/theme';

const KEY = 'duribeon.firstSteps';
const STEPS = [
  { icon: MapPin, title: '내 동네를 둘러봐요', body: '위쪽 칩으로 공원·문화·이웃 장소·내 아지트를 골라 보고, 장소를 누르면 그 자리의 시간이 열려요.' },
  { icon: Camera, title: '마음에 남은 장면을 남겨요', body: '오른쪽 아래 카메라로 사진 한 장과 한 줄이면 돼요.' },
  { icon: BookOpen, title: '시간이 쌓여요', body: '아래 타임라인 탭에서 내 장면과 이웃의 장면을 해 순서로 넘겨 봐요.' },
];

export function FirstSteps() {
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const uid = useSession((s) => s.user?.id);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!uid) return;
    AsyncStorage.getItem(userKey(KEY)).then((v) => setShow(v == null)).catch(() => {});
  }, [uid]);

  const close = (then?: () => void) => {
    setShow(false);
    AsyncStorage.setItem(userKey(KEY), '1').catch(() => {});
    then?.();
  };

  if (!show) return null;
  const tabBottom = Math.max(inset.bottom - 4, 30);
  // 탭바(TabBar.tsx): 가운데 정렬된 [pill 296][간격 12][카메라 62] → 카메라 중심은 화면 가운데에서 오른쪽으로 154
  const camX = width / 2 + 154;
  return (
    <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, st.dim]} onPress={() => close()} accessibilityLabel="안내 닫기" />
      <Animated.View entering={FadeInDown.duration(420).delay(150).easing(Easing.bezier(0.23, 1, 0.32, 1)).reduceMotion(ReduceMotion.System)}
        style={[st.card, { top: inset.top + 70 }]}>
        <DuriSays mode="celebrate" size={64} text="반가워요! 두리번은 이렇게 써요" sub="동네의 장면을 모아 시간을 이어요" />
        <View style={{ gap: 14 }}>
          {STEPS.map((s, i) => (
            <Animated.View key={s.title} entering={FadeInDown.duration(380).delay(420 + i * 160).reduceMotion(ReduceMotion.System)} style={st.step}>
              <View style={st.num}><Text style={[T.tag, { color: C.wine, fontSize: 13 }]}>{i + 1}</Text></View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <s.icon size={16} color={C.wine} strokeWidth={2} />
                  <Text style={[T.cardTitle, { fontSize: 16, color: C.ink }]}>{s.title}</Text>
                </View>
                <Text style={[T.meta, { fontSize: 14, lineHeight: 20 }]}>{s.body}</Text>
              </View>
            </Animated.View>
          ))}
        </View>
        <View style={{ gap: 6 }}>
          <Button label="첫 장면 남기러 가기" onPress={() => close(() => router.push('/capture'))} />
          <Button tone="ghost" label="먼저 둘러볼게요" onPress={() => close()} />
        </View>
      </Animated.View>
      {/* 탭바의 카메라를 가리키는 빛: 카메라는 오른쪽 아래, 지름 62 */}
      <View pointerEvents="none" style={[st.camHint, { bottom: tabBottom + 72, right: Math.max(8, width - camX - 31) }]}>
        <Text style={[T.tag, { color: '#fff', fontSize: 13 }]}>여기서 장면을 남겨요</Text>
      </View>
      <Pulse bottom={tabBottom} left={camX - 35} />
    </Animated.View>
  );
}

/** 카메라 버튼 둘레로 퍼지는 라임 고리(동작 줄이기면 멈춘 고리) */
function Pulse({ bottom, left }: { bottom: number; left: number }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false, undefined, ReduceMotion.System); }, [v]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - v.value), transform: [{ scale: 1 + v.value * 0.6 }] }));
  return <Animated.View pointerEvents="none" style={[st.pulse, { bottom: bottom - 4, left }, ring]} />;
}

const st = StyleSheet.create({
  dim: { backgroundColor: 'rgba(30,6,10,0.55)' },
  card: { position: 'absolute', left: LAYOUT.side, right: LAYOUT.side, padding: 20, gap: 18, borderRadius: 28, borderCurve: 'continuous', backgroundColor: C.cream, boxShadow: '0 20px 40px rgba(20,4,8,0.35)' } as object,
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  camHint: { position: 'absolute', height: 32, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.wine, justifyContent: 'center' },
  pulse: { position: 'absolute', width: 70, height: 70, borderRadius: 35, borderWidth: 3, borderColor: C.lime },
});
