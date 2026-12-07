// 커뮤니티 지도 핀: 그 장소에 우리가 남긴 최근 사진을 동그랗게, 장면이 여러 개면 숫자. 커뮤니티마다 고유 색 테두리.
import { Image } from 'expo-image';
import { Users } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { PhotoSrc } from '@/data/types';
import { C, T } from '@/theme';

/** 커뮤니티 색: id로 고정(지도·칩·발자취에 같은 색) */
export const GROUP_COLORS = ['#60111A', '#2F6B4F', '#3B5BA5', '#B5562C', '#7A3E8F', '#1F7A8C'];
export const groupColor = (id: number | string) => GROUP_COLORS[Math.abs(Number(id) || 0) % GROUP_COLORS.length];

export function GroupPin({ photo, count, on, color = C.wine }: { photo?: PhotoSrc; count: number; on?: boolean; color?: string }) {
  const size = on ? 64 : 54;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[st.pin, { width: size, height: size, borderRadius: size / 2, borderColor: on ? C.lime : color }]}>
        {photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Users size={20} color={color} />}
      </View>
      {count > 1 && <View style={[st.count, { backgroundColor: on ? C.lime : color }]}><Text style={[T.tag, { fontSize: 11, color: on ? C.wine : '#fff' }]}>{count}</Text></View>}
      <View style={[st.tail, { borderTopColor: on ? C.lime : color }]} />
    </View>
  );
}

const st = StyleSheet.create({
  pin: { overflow: 'hidden', borderWidth: 3.5, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 12px rgba(60,10,16,0.25)' } as object,
  count: { position: 'absolute', top: -4, right: -6, minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  tail: { width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -1 },
});
