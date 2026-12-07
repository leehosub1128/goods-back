// Sable식 3D 선반: 도감 카드가 받침 위에서 호를 그리며 돈다. 누르면 카드 속으로 다이브하며 열린다.
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import type { PhotoSrc } from '@/data/types';
import { C, EASE, T } from '@/theme';

export type ShelfItem = { id: string; title: string; sub: string; label: string; tint: string; photo?: PhotoSrc; empty?: boolean; art?: ReactNode };

const CARD_W = 210;
const CARD_H = 290;
const GAP = 14;
const STEP = CARD_W + GAP;

export function ArcShelf({ items, onOpen }: { items: ShelfItem[]; onOpen: (item: ShelfItem) => void }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const diving = useSharedValue<string | null>(null);
  const dive = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  const pad = (width - CARD_W) / 2;

  const open = (item: ShelfItem) => {
    diving.value = item.id;
    dive.value = 0;
    dive.value = withTiming(1, { duration: 480, easing: EASE }, (done) => {
      if (done) runOnJS(onOpen)(item);
      dive.value = withTiming(0, { duration: 1 });
      diving.value = null;
    });
  };

  return (
    <View style={{ height: CARD_H + 90 }}>
      <View pointerEvents="none" style={[st.platter, { left: width * 0.08, right: width * 0.08 }]} />
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={STEP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 24, gap: GAP }}
      >
        {items.map((it, i) => <ShelfCard key={it.id} item={it} index={i} x={x} diving={diving} dive={dive} onPress={() => open(it)} />)}
      </Animated.ScrollView>
    </View>
  );
}

function ShelfCard({ item, index, x, diving, dive, onPress }: { item: ShelfItem; index: number; x: SharedValue<number>; diving: SharedValue<string | null>; dive: SharedValue<number>; onPress: () => void }) {
  const itemId = item.id; // 워크릿이 화면 요소(item.art)까지 붙잡지 않도록 id만 넘긴다
  const style = useAnimatedStyle(() => {
    const o = (index * STEP - x.value) / STEP; // 가운데 0, 양옆 ±1
    const a = Math.abs(o);
    const me = diving.value === itemId;
    const d = me ? dive.value : 0;
    return {
      zIndex: me ? 10 : Math.round(10 - a),
      opacity: me ? 1 - d * 0.6 : interpolate(a, [0, 2.2], [1, 0.35], Extrapolation.CLAMP),
      transform: [
        { perspective: 900 },
        { translateY: interpolate(a, [0, 1, 2], [0, 22, 70], Extrapolation.CLAMP) - d * 40 },
        { rotateY: `${interpolate(o, [-2, 0, 2], [46, 0, -46], Extrapolation.CLAMP) * (1 - d)}deg` },
        { rotateZ: `${interpolate(o, [-2, 0, 2], [-6, 0, 6], Extrapolation.CLAMP) * (1 - d)}deg` },
        { scale: interpolate(a, [0, 1, 2], [1, 0.86, 0.74], Extrapolation.CLAMP) + d * 2.4 },
      ],
    };
  });
  return (
    <Animated.View style={[{ width: CARD_W, height: CARD_H }, style]}>
      <Pressable onPress={onPress} style={[st.card, item.empty && st.emptyCard]} accessibilityRole="button" accessibilityLabel={`${item.label} ${item.title}`}>
        <View style={[st.art, { backgroundColor: item.tint }]}>
          {item.photo ? <Image source={item.photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : item.art}
          <View style={st.label}><Text style={[T.tag, { color: C.wine }]}>{item.label}</Text></View>
        </View>
        <View style={{ padding: 14, gap: 2 }}>
          <Text style={[T.cardTitle, item.empty && { color: C.inkSub }]} numberOfLines={1}>{item.title}</Text>
          <Text style={T.meta} numberOfLines={1}>{item.sub}</Text>
        </View>
        {/* 디스크 케이스처럼 왼쪽 가장자리 */}
        <View pointerEvents="none" style={st.spine} />
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  platter: { position: 'absolute', bottom: 18, height: 70, borderRadius: 999, backgroundColor: 'rgba(96,17,26,0.06)', borderWidth: 1, borderColor: 'rgba(96,17,26,0.08)' },
  card: { flex: 1, borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden', boxShadow: '0 2px 4px rgba(60,10,16,0.05), 0 18px 36px rgba(60,10,16,0.14)' },
  emptyCard: { backgroundColor: 'rgba(255,255,255,0.6)' },
  art: { height: CARD_H - 74, alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', left: 10, top: 10, height: 26, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.85)', justifyContent: 'center' },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: 'rgba(255,255,255,0.5)' },
});
