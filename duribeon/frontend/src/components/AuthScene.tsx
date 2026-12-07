// 처음 온 사람의 세 장(이야기 → 내 동네 → 탐험가 등록)과 로그인 화면이 함께 쓰는 무대.
// 동네 사진을 깊게 흐려 깔고(글래스 리디자인), 위에 장 진행 막대, 가운데 우윳빛 유리 시트에 내용을 올린다.
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { C, F } from '@/theme';

export const CHAPTERS = ['이야기', '내 동네', '탐험가 등록'] as const;
const PHOTO = require('../../assets/critters/ginkgo.png');

export function SceneBackdrop({ photo = PHOTO, veil = 0.5 }: { photo?: number; veil?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={photo} blurRadius={40} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(251,244,238,${veil})` }]} />
    </View>
  );
}

/** 장 진행: 지나온 장은 와인, 지금 장은 라임으로 차오르고, 남은 장은 비어 있다. step/steps로 지금 장 안의 진행을 채운다. */
export function ChapterBar({ at, step = 1, steps = 1 }: { at: number; step?: number; steps?: number }) {
  return (
    <View style={st.bar} accessibilityLabel={`${CHAPTERS.length}장 중 ${at + 1}장, ${CHAPTERS[at]}`}>
      {CHAPTERS.map((c, i) => (
        <View key={c} style={{ flex: 1, gap: 5 }}>
          <View style={st.track}>
            <Animated.View entering={FadeIn.reduceMotion(ReduceMotion.System)} style={[st.fill, {
              width: i < at ? '100%' : i === at ? `${Math.max(8, (step / steps) * 100)}%` : '0%',
              backgroundColor: i < at ? C.wine : C.lime,
            }]} />
          </View>
          <Text style={[st.label, i === at && { color: C.wine, fontFamily: F.bold }]}>{i + 1}. {c}</Text>
        </View>
      ))}
    </View>
  );
}

export function GlassSheet({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[st.sheet, style]}>{children}</View>;
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 6 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(96,17,26,0.12)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  label: { fontFamily: F.semibold, fontSize: 11, color: 'rgba(42,22,26,0.5)' },
  sheet: { borderRadius: 30, padding: 20, gap: 16, backgroundColor: 'rgba(251,244,238,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', boxShadow: '0 18px 40px rgba(60,10,16,0.10)' } as object,
});
