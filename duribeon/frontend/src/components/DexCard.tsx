// 도감 카드: 수집한 장소를 한 장의 카드로. 위 띠에 도감 번호와 유형, 가운데 사진 창(없으면 유형 무늬),
// 아래에 이름·기억 수·처음 남긴 해, 모서리에 '수집' 도장과 '내가 만든 장소' 리본. 처음 나타날 때 살짝 뒤집히며 들어온다.
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { CATEGORY_ICON } from '@/components/Page';
import { categoryOf, type Category, type PhotoSrc } from '@/data/types';
import { GlassFill } from '@/components/ui';
import { C, F, T, no } from '@/theme';

export type DexCardData = {
  id: string; no: number; name: string; category: Category; photo?: PhotoSrc;
  count: number; since?: number; made?: boolean; collected?: boolean;
};

export function DexCard({ d, i = 0, width, onPress }: { d: DexCardData; i?: number; width: number; onPress?: () => void }) {
  const cat = categoryOf(d.category);
  const Icon = CATEGORY_ICON[d.category];
  const collected = d.collected ?? true;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 60).springify().damping(14).reduceMotion(ReduceMotion.System)}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${no(d.no)} ${d.name}, ${cat.label}, 기억 ${d.count}개`}
        style={({ pressed }) => [st.card, { width }, pressed && { transform: [{ scale: 0.97 }] }]}>
        <GlassFill radius={22} tone="clear" />
        {/* 머리 띠: 번호 · 유형 */}
        <View style={st.band}>
          <Text style={st.no}>{no(d.no)}</Text>
          <View style={st.type}><Icon size={11} color={C.wine} strokeWidth={2.4} /><Text style={st.typeTxt}>{cat.label}</Text></View>
        </View>
        {/* 사진 창 */}
        <View style={[st.window, { height: width * 0.78 }]}>
          {d.photo ? <Image source={d.photo} style={StyleSheet.absoluteFill} contentFit="cover" />
            : <View style={[StyleSheet.absoluteFill, { backgroundColor: cat.tint, alignItems: 'center', justifyContent: 'center' }]}><Hatch /><Icon size={width * 0.22} color={C.wine} strokeWidth={1.6} /></View>}
          {!collected && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(42,11,16,0.55)', alignItems: 'center', justifyContent: 'center' }]}><Text style={{ fontFamily: F.bold, fontSize: 34, color: '#fff' }}>?</Text></View>}
          {d.made && <View style={st.ribbon}><Text style={st.ribbonTxt}>내가 만든 장소</Text></View>}
        </View>
        {/* 이름과 기록 */}
        <View style={st.body}>
          <Text style={st.name} numberOfLines={1}>{collected ? d.name : '아직 모르는 장소'}</Text>
          <View style={st.stats}>
            <Text style={st.stat}>기억 <Text style={{ color: C.wine, fontFamily: F.bold }}>{d.count}</Text></Text>
            {d.since != null && <Text style={st.stat}>{d.since}~</Text>}
          </View>
        </View>
        {collected && <View style={st.stamp}><Text style={st.stampTxt}>수집</Text></View>}
      </Pressable>
    </Animated.View>
  );
}

function Hatch() {
  return (
    <Svg style={StyleSheet.absoluteFill} aria-hidden>
      <Defs>
        <Pattern id="dh" width={10} height={10} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={10} stroke="rgba(96,17,26,0.08)" strokeWidth={4} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#dh)" />
    </Svg>
  );
}

const st = StyleSheet.create({
  // 글래스: 흐린 사진 바탕 위에 뜨는 반투명 카드, 사진 창만 또렷하게
  card: { borderRadius: 22, overflow: 'hidden', boxShadow: '0 8px 22px rgba(60,10,16,0.10)' } as object,
  band: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, height: 32 },
  no: { fontFamily: F.bold, fontSize: 13, color: C.wine, letterSpacing: 0.5 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 7, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.7)' },
  typeTxt: { fontFamily: F.semibold, fontSize: 10.5, color: C.wine },
  window: { marginHorizontal: 8, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  ribbon: { position: 'absolute', left: 0, bottom: 8, paddingHorizontal: 8, height: 20, justifyContent: 'center', backgroundColor: C.lime, borderTopRightRadius: 10, borderBottomRightRadius: 10 },
  ribbonTxt: { fontFamily: F.bold, fontSize: 10, color: C.wine },
  body: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, gap: 4 },
  name: { fontFamily: F.bold, fontSize: 15, color: T.cardTitle.color as string },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { fontFamily: F.medium, fontSize: 12, color: C.inkSub },
  stamp: { position: 'absolute', right: 14, top: 42, height: 22, paddingHorizontal: 8, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(197,230,74,0.9)' },
  stampTxt: { fontFamily: F.bold, fontSize: 10.5, color: C.wine },
});
