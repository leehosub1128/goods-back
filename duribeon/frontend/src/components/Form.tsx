import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { C, R, T } from '@/theme';

export function Box({ on }: { on: boolean }) {
  return <View style={[formStyles.box, on && { backgroundColor: C.lime, borderColor: C.lime }]}>{on && <Check size={14} color={C.wine} strokeWidth={3} />}</View>;
}

export const formStyles = StyleSheet.create({
  // 글래스: 흐린 사진 바탕 위 반투명 칸
  input: { height: 54, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', backgroundColor: 'rgba(255,255,255,0.62)', paddingHorizontal: 16, ...T.body },
  allRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
