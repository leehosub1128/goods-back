// 3D 앨범 스택 도감(레퍼런스: 앨범을 옆으로 눕혀 겹쳐 쌓고 스크롤하면 넘어가는 화면).
// 장소 카드가 위에서 아래로 겹쳐 쌓여 있고, 화면 가운데에 가까운 카드일수록 정면으로 서고,
// 위쪽 카드는 뒤로 눕고 아래쪽 카드는 앞으로 기울어진다. 카드 윗면 띠에 이름·번호. 누르면 꺼내 보기.
// 페이지 스크롤 값(sy)을 받아 각 카드 위치로 기울기를 계산한다. 동작 줄이기 설정이면 기울지 않는다.
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';

import { CATEGORY_ICON } from '@/components/Page';
import { categoryOf, type Category, type PhotoSrc } from '@/data/types';
import { C, F, no } from '@/theme';

export type StackItem = { id: string; no: number; name: string; category: Category; photo?: PhotoSrc; count: number };

export function StackDex({ items, sy, top, onOpen }: { items: StackItem[]; sy: SharedValue<number>; top: number; onOpen: (it: StackItem) => void }) {
  const { width, height } = useWindowDimensions();
  const W = Math.min(330, width - 56);
  const H = W * 0.62; // 앨범처럼 넓적한 판
  const STEP = H * 0.62; // 겹쳐 쌓이는 간격
  const [y0, setY0] = useState(top);
  return (
    <View onLayout={(e) => setY0(e.nativeEvent.layout.y)} style={{ alignItems: 'center', height: STEP * (items.length - 1) + H + 40, paddingTop: 10 }}>
      {items.map((it, i) => (
        <Slab key={it.id} it={it} i={i} w={W} h={H} step={STEP} sy={sy} y0={y0} focusY={height * 0.42} onPress={() => onOpen(it)} />
      ))}
    </View>
  );
}

function Slab({ it, i, w, h, step, sy, y0, focusY, onPress }: { it: StackItem; i: number; w: number; h: number; step: number; sy: SharedValue<number>; y0: number; focusY: number; onPress: () => void }) {
  const reduce = useReducedMotion();
  const cat = categoryOf(it.category);
  const Icon = CATEGORY_ICON[it.category];
  const a = useAnimatedStyle(() => {
    const center = y0 + i * step + h / 2 - sy.value; // 화면에서 이 판의 가운데
    const d = (center - focusY) / step; // 가운데 0, 위 −, 아래 +
    const tilt = reduce ? 0 : interpolate(d, [-4, -1, 0, 1, 4], [62, 38, 8, -30, -58], Extrapolation.CLAMP);
    return {
      zIndex: 100 - Math.round(Math.abs(d) * 10),
      opacity: interpolate(Math.abs(d), [0, 3, 5], [1, 0.95, 0.4], Extrapolation.CLAMP),
      transform: [
        { perspective: 900 },
        { rotateX: `${tilt}deg` },
        { scale: interpolate(Math.abs(d), [0, 4], [1, 0.9], Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', top: 10 + i * step, width: w, height: h }, a]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${no(it.no)} ${it.name}, ${cat.label}, 기억 ${it.count}개`} style={st.slab}>
        {it.photo ? <Image source={it.photo} style={StyleSheet.absoluteFill} contentFit="cover" />
          : <View style={[StyleSheet.absoluteFill, { backgroundColor: cat.tint, alignItems: 'center', justifyContent: 'center' }]}><Icon size={40} color={C.wine} strokeWidth={1.5} /></View>}
        {/* 윗면 띠: 앨범 옆면처럼 이름과 번호 */}
        <View style={st.band}>
          <Text style={st.bandName} numberOfLines={1}>{it.name}</Text>
          <Text style={st.bandNo}>{no(it.no)}</Text>
        </View>
        {/* 판 두께: 아래 가장자리 */}
        <View style={st.edge} />
        <View style={st.count}><Text style={st.countTxt}>{cat.label} · 기억 {it.count}</Text></View>
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  slab: { flex: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: '#2A1216', boxShadow: '0 14px 26px rgba(40,10,14,0.28)' } as object,
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(20,6,9,0.78)' },
  bandName: { fontFamily: F.bold, fontSize: 12.5, color: '#fff', maxWidth: '70%' },
  bandNo: { fontFamily: F.medium, fontSize: 11.5, color: 'rgba(255,255,255,0.75)' },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, backgroundColor: 'rgba(20,6,9,0.55)' },
  count: { position: 'absolute', right: 8, bottom: 12, height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.85)' },
  countTxt: { fontFamily: F.semibold, fontSize: 10.5, color: C.wine },
});
