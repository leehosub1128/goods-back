// 지도 핀(글래스 리디자인: 유리 링 안 사진 + 이름 알약). 예전 물방울 핀은 DROP으로 남겨 둔다.
// 지도 핀과 상태 말풍선(Figma 01 탐험지도): 말풍선에 상태 아이콘(? 미발견 · ○ 방문 · ✓ 기록 완료), 이름, 상태 · 거리.
// 퀘스트 목표에는 라임 빛기둥이 선다(포켓몬고식 목표 표시).
import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { GlassFill } from '@/components/ui';
import type { PhotoSrc } from '@/data/types';
import { C, F, T } from '@/theme';

export type SpotStatus = 'UNVISITED' | 'VISITED' | 'RECORDED';
const DROP = 'M15 35c-1-3.6-3.6-6.9-6.6-9.8C5.2 22.1 2 19 2 14.2 2 7 7.8 1.5 15 1.5S28 7 28 14.2c0 4.8-3.2 7.9-6.4 11-3 2.9-5.6 6.2-6.6 9.8z';
const STATUS_LABEL: Record<SpotStatus, string> = { UNVISITED: '미발견', VISITED: '방문 · 기록 전', RECORDED: '기록 완료' };

export function StatusIcon({ status, size = 20 }: { status: SpotStatus; size?: number }) {
  if (status === 'RECORDED') return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' }}><Check size={size * 0.6} color="#fff" strokeWidth={3} /></View>;
  if (status === 'VISITED') return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: C.wine, backgroundColor: '#fff' }} />;
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: C.inkSub, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: size * 0.55, color: C.inkSub }}>?</Text></View>;
}

export function SpotCallout({ name, status, distance, target, size = 40, dark, kind, photo, compact }: { name: string; status: SpotStatus; distance?: string; target?: boolean; size?: number; dark?: boolean; kind?: string; photo?: PhotoSrc; compact?: boolean }) {
  // 글래스 리디자인: 물방울 핀 대신 유리 링 안의 실제 사진(없으면 상태 아이콘). 이름은 작은 유리 알약.
  // 멀리서 볼 때(compact)는 이름 없이 작은 사진 원만, 목표 장소는 크게(Time Loupe식)
  const ring = target ? 84 : compact ? 40 : 54;
  return (
    <View style={{ alignItems: 'center' }}>
      {target && (
        <LinearGradient colors={['rgba(197,230,74,0)', 'rgba(197,230,74,0.7)']} style={{ position: 'absolute', bottom: ring * 0.7 + 30, width: 6, height: 90, borderRadius: 3 }} pointerEvents="none" />
      )}
      <View style={{ width: ring, height: ring, borderRadius: ring / 2, padding: 4, alignItems: 'center', justifyContent: 'center', opacity: status === 'UNVISITED' && !photo ? 0.9 : 1, boxShadow: '0 8px 18px rgba(60,10,16,0.18)' } as object}>
        <GlassFill radius={ring / 2} dark={dark} />
        {photo ? <Image source={photo} style={{ width: ring - 8, height: ring - 8, borderRadius: (ring - 8) / 2 }} contentFit="cover" />
          : <StatusIcon status={status} size={ring * 0.42} />}
        {status === 'RECORDED' && photo && <View style={{ position: 'absolute', right: -2, bottom: -2 }}><StatusIcon status="RECORDED" size={18} /></View>}
      </View>
      {!compact && <View style={{ marginTop: 5, paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center', maxWidth: 150 }}>
        <GlassFill radius={12} dark={dark} />
        <Text style={[T.tag, { fontSize: 11.5, color: dark ? '#fff' : C.ink }]} numberOfLines={1}>{name}{distance ? <Text style={{ fontFamily: F.medium, color: dark ? 'rgba(255,255,255,0.7)' : C.inkSub }}> · {distance}</Text> : null}</Text>
      </View>}
      {kind && !compact && <Text style={[T.tag, { fontSize: 9.5, fontFamily: F.medium, color: dark ? 'rgba(255,255,255,0.75)' : C.inkSub, marginTop: 2 }]} numberOfLines={1}>{kind} · {STATUS_LABEL[status]}</Text>}
    </View>
  );
}
