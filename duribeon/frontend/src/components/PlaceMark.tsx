// 홈 지도의 장소 표시: 종류마다 색과 아이콘이 다른 작은 핀. 이름은 핀을 누르면 열리는 장소 시트에서 보여 지도를 조용하게 둔다.
// 종류: 공원(공공데이터 공원) · 문화·관광(관광지·문화시설) · 이웃 장소(주민이 만든 곳) · 내 아지트(내가 만든 곳).
// 내가 장면을 남긴 곳은 라임 체크가 붙는다.
import { Check, Landmark, Star, Trees, Users, type LucideIcon } from 'lucide-react-native';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';

import type { PhotoSrc, PlaceSummary } from '@/data/types';
import { C, F } from '@/theme';

export type PlaceKind = 'park' | 'culture' | 'resident' | 'mine';
export const PLACE_KINDS: { key: PlaceKind; label: string; color: string; Icon: LucideIcon }[] = [
  { key: 'park', label: '공원', color: '#3E7A52', Icon: Trees },
  { key: 'culture', label: '문화·관광', color: '#3B5BA5', Icon: Landmark },
  { key: 'resident', label: '이웃 장소', color: '#B5562C', Icon: Users },
  { key: 'mine', label: '내 아지트', color: C.wine, Icon: Star },
];
export const KIND = Object.fromEntries(PLACE_KINDS.map((k) => [k.key, k])) as Record<PlaceKind, (typeof PLACE_KINDS)[number]>;

/** 공공데이터 종류(kind)가 없으면 주민이 만든 곳, 그중 이 기기에서 내가 만든 곳은 내 아지트 */
export function placeKind(p: PlaceSummary, mine: string[]): PlaceKind {
  if (mine.includes(p.id)) return 'mine';
  if (!p.kind) return 'resident';
  return p.kind.endsWith('공원') ? 'park' : 'culture';
}

export function PlaceMark({ kind, recorded }: { kind: PlaceKind; recorded?: boolean }) {
  const k = KIND[kind];
  const mine = kind === 'mine';
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[st.pin, { backgroundColor: k.color }, mine && st.mine]}>
        <k.Icon size={mine ? 18 : 16} color={mine ? C.lime : '#fff'} fill={mine ? C.lime : 'none'} strokeWidth={2.2} />
        {recorded && <View style={st.check}><Check size={10} color={C.wine} strokeWidth={3.5} /></View>}
      </View>
      <View style={[st.tail, { borderTopColor: k.color }]} />
    </View>
  );
}

const st = StyleSheet.create({
  pin: { width: 34, height: 34, borderRadius: 17, borderWidth: 2.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 8px rgba(42,11,16,0.28)' } as object,
  mine: { width: 40, height: 40, borderRadius: 20, borderColor: C.lime },
  check: { position: 'absolute', right: -5, top: -5, width: 18, height: 18, borderRadius: 9, backgroundColor: C.lime, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  tail: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -1 },
});

/** 사진 스티커 표시(레퍼런스: Time Loupe의 사진 원 + 스티커 지도). 사진을 두꺼운 흰 테두리 원에 담고 아래에 작은 꼬리를 달아
 *  그 자리를 가리킨다. label이 있으면 흰 스티커 이름표를 원 위에 살짝 기울여 붙인다(내 아지트). 사진이 없으면 종류 색 원에 아이콘.
 *  size: 멀리서는 작게(이름표 없이), 가까이서는 크게. 처음 나타날 때 톡 튀어 붙는다. */
export function PhotoSticker({ kind, photo, label, size = 52, recorded }: { kind: PlaceKind; photo?: PhotoSrc; label?: string; size?: number; recorded?: boolean }) {
  const k = KIND[kind];
  const ring = Math.max(2.5, size * 0.06);
  return (
    <Animated.View entering={label ? ZoomIn.springify().damping(11).stiffness(220).reduceMotion(ReduceMotion.System) : undefined} style={{ alignItems: 'center' }}>
      {!!label && (
        <View style={[sk.label, { marginBottom: -size * 0.16, transform: [{ rotate: '-6deg' }] }]}>
          <Text style={[sk.labelTxt, { color: k.color }]} numberOfLines={1}>{label}</Text>
        </View>
      )}
      <View style={[sk.disc, { width: size, height: size, borderRadius: size / 2, borderWidth: ring, backgroundColor: photo ? '#fff' : k.color }]}>
        {photo ? <Image source={photo} style={{ width: '100%', height: '100%', borderRadius: size / 2 }} contentFit="cover" />
          : <k.Icon size={size * 0.42} color="#fff" strokeWidth={2.2} />}
      </View>
      {/* 꼬리: 흰 마름모 반쪽이 원 아래로 */}
      <View style={[sk.tail, { width: size * 0.22, height: size * 0.22, marginTop: -size * 0.13 }]} />
      {recorded && (
        <View style={[sk.check, { top: (label ? 16 : 0) + size * 0.02, right: -2 }]}><Check size={11} color={C.wine} strokeWidth={3.2} /></View>
      )}
    </Animated.View>
  );
}

const sk = StyleSheet.create({
  disc: { borderColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 6px 14px rgba(30,10,14,0.28)' } as object,
  tail: { backgroundColor: '#fff', transform: [{ rotate: '45deg' }], borderRadius: 2, zIndex: -1, boxShadow: '2px 2px 4px rgba(30,10,14,0.18)' } as object,
  label: { zIndex: 2, maxWidth: 140, paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: '#fff', borderWidth: 2, borderColor: '#fff', boxShadow: '0 3px 8px rgba(30,10,14,0.22)' } as object,
  labelTxt: { fontFamily: F.bold, fontSize: 12.5, letterSpacing: -0.2 },
  check: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: C.lime, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
