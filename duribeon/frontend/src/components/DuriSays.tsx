// 두리의 한마디: 알림·빈 화면·불러오는 중·완료 순간에 두리(브랜드 벡터)가 말풍선으로 짧게 알려 준다.
// 지도 위의 나는 3D 여행자이고, 두리는 이런 안내 자리에서만 나온다.
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { MascotView, type MascotMode } from '@/components/MascotView';
import { C, F } from '@/theme';

type Props = { text: string; sub?: string; mode?: MascotMode; size?: number; dark?: boolean; vertical?: boolean; style?: StyleProp<ViewStyle> };

export function DuriSays({ text, sub, mode = 'look', size = 72, dark, vertical, style }: Props) {
  return (
    <View style={[vertical ? st.col : st.row, style]} accessibilityRole="text" accessibilityLabel={`두리: ${text}${sub ? `. ${sub}` : ''}`}>
      <MascotView mode={mode} shadow={false} style={{ width: size, height: size }} />
      <Animated.View entering={ZoomIn.delay(150).springify().damping(13).reduceMotion(ReduceMotion.System)}
        style={[st.bubble, vertical ? st.bubbleCol : st.bubbleRow, dark && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
        {!vertical && <View style={[st.tail, dark && { borderRightColor: 'rgba(255,255,255,0.14)' }]} />}
        <Text style={[st.text, dark && { color: '#fff' }, vertical && { textAlign: 'center' }]}>{text}</Text>
        {!!sub && <Text style={[st.sub, dark && { color: 'rgba(255,255,255,0.7)' }, vertical && { textAlign: 'center' }]}>{sub}</Text>}
      </Animated.View>
    </View>
  );
}

/** 불러오는 중: 두리가 두리번거린다 */
export function DuriLoading({ text = '두리가 찾아보고 있어요', style }: { text?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeIn.delay(200)} style={[{ alignItems: 'center', gap: 6, paddingVertical: 24 }, style]}>
      <MascotView mode="scan" shadow={false} style={{ width: 84, height: 84 }} />
      <Text style={st.sub}>{text}</Text>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  col: { alignItems: 'center', gap: 10 },
  bubble: { backgroundColor: '#fff', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, gap: 2, boxShadow: '0 4px 12px rgba(60,10,16,0.08)' } as object,
  bubbleRow: { flex: 1, borderTopLeftRadius: 6 },
  bubbleCol: { maxWidth: 300 },
  tail: { position: 'absolute', left: -7, top: 10, width: 0, height: 0, borderTopWidth: 6, borderBottomWidth: 6, borderRightWidth: 8, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: '#fff' },
  text: { fontFamily: F.semibold, fontSize: 15, lineHeight: 21, color: C.ink },
  sub: { fontFamily: F.medium, fontSize: 12.5, lineHeight: 18, color: C.inkSub },
});
