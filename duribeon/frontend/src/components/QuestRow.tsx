// 퀘스트 한 줄: 작은 아이콘 · 제목 · 'n/전체 · 발걸음 +점수' · 오른쪽에 진행 수 또는 '받기'.
// 퀘스트 화면과 도감의 퀘스트 칸이 같이 쓴다. 단계 목록과 보상 설명은 눌러서 여는 상세 화면에 있다.
import { Image } from 'expo-image';
import { Check, ChevronRight, Flag, Lock } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, F, R, T } from '@/theme';

export function QuestRow({ title, season, n, total, points, img, ready, claimed, locked, first, onPress, onClaim }: {
  title: string; season?: string; n: number; total: number; points: number; img?: number;
  ready?: boolean; claimed?: boolean; locked?: boolean; first?: boolean;
  onPress: () => void; onClaim?: () => void;
}) {
  const lit = ready || claimed;
  let right: ReactNode;
  if (ready && onClaim) right = <Pressable onPress={onClaim} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${title} 보상 받기`} style={st.claim}><Text style={[T.tag, { fontSize: 13, color: C.wine, fontFamily: F.bold }]}>받기</Text></Pressable>;
  else if (claimed) right = <View style={st.done}><Check size={14} color={C.wine} strokeWidth={3} /></View>;
  else right = <ChevronRight size={16} color={C.inkMute} />;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${locked ? '잠김' : `${n}/${total}`}${ready ? ', 보상 받을 수 있음' : ''}`}
      style={({ pressed }) => [st.row, !first && st.line, pressed && { backgroundColor: C.wineTint }]}>
      <View style={[st.icon, lit && { backgroundColor: 'rgba(197,230,74,0.45)' }]}>
        {locked ? <Lock size={14} color={C.inkMute} />
          : img ? <Image source={img} style={{ width: 24, height: 24, opacity: lit ? 1 : 0.3 }} tintColor={lit ? undefined : C.wine} contentFit="contain" />
          : <Flag size={14} color={C.wine} />}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[T.cardTitle, { fontSize: 15 }]} numberOfLines={1}>{season ? <Text style={{ color: C.wine }}>{season} · </Text> : null}{title}</Text>
        <Text style={[T.meta, { fontSize: 12, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>{locked ? '아직 잠겨 있어요' : claimed ? `받음 · 발걸음 +${points}` : `${n}/${total} · 발걸음 +${points}`}</Text>
      </View>
      {right}
    </Pressable>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 14 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  claim: { height: 28, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.lime, justifyContent: 'center' },
  done: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
});
