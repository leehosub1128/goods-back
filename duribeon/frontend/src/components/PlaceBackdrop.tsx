// 타임라인 뒤에 깔리는 동네 지도: 가운데 온 장면의 장소로 천천히 날아가 핀을 꽂는다.
// 지도는 배경이라 손가락을 받지 않고(카드 넘기기·스크롤이 먼저), 위아래는 크림색으로 흐려 글씨가 읽히게 한다.
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlaceMark, type PlaceKind } from '@/components/PlaceMark';
import { TownMap } from '@/components/map/TownMap';
import { makeTownStyle } from '@/components/map/style';
import type { TownMapHandle } from '@/components/map/types';
import { C } from '@/theme';

export function PlaceBackdrop({ at, kind }: { at?: { lat: number; lng: number; id: string }; kind?: PlaceKind }) {
  const map = useRef<TownMapHandle>(null);
  const [ready, setReady] = useState(false);
  const [style] = useState(() => makeTownStyle(false));
  const [start] = useState(() => at);
  useEffect(() => {
    if (ready && at) map.current?.easeTo({ center: [at.lng, at.lat], zoom: 16.2, duration: 1100 });
  }, [ready, at?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!start) return <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cream }]} />;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <TownMap ref={map} mapStyle={style} initialView={{ center: [start.lng, start.lat], zoom: 16.2, pitch: 45, bearing: -12 }}
        trail={[]} trailColor={C.wine} minZoom={10} attributionBottom={-40}
        markers={at ? [{ id: `here-${at.id}`, lngLat: [at.lng, at.lat], children: <PlaceMark kind={kind ?? 'resident'} /> }] : []}
        onReady={() => setReady(true)} onPress={() => {}} onMove={() => {}} onIdle={() => {}} />
      {/* 글씨가 읽히게: 위(제목)와 아래(끝 문구)는 크림, 가운데(카드)는 지도가 비친다 */}
      <LinearGradient colors={['rgba(251,244,238,0.96)', 'rgba(251,244,238,0.78)', 'rgba(251,244,238,0.25)', 'rgba(251,244,238,0.55)', 'rgba(251,244,238,0.96)']}
        locations={[0, 0.3, 0.55, 0.8, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}
