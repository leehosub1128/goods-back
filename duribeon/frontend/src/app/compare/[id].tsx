// 옛 모습과 지금을 비교(흐름 04): 화면 가득 '지금의 모습'을 깔고, 가운데 액자 안에 '기록 속 모습'을 겹친다.
// 액자 안을 좌우로 끌면 그때와 지금이 경계선을 따라 갈린다. 아래 해 칩으로 어느 시기의 기록과 비교할지 고르고,
// '지금 찍어서 비교'로 이 자리에서 바로 찍은 사진을 지금의 모습으로 쓸 수 있다(이 사진은 저장하지 않는다).
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ChevronsLeftRight, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { RecordPhoto } from '@/components/RecordCard';
import { repo } from '@/data/repo';
import type { DuriRecord, PhotoSrc, PlaceSummary } from '@/data/types';
import { C, LAYOUT, R, T } from '@/theme';

export default function Compare() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [place, setPlace] = useState<PlaceSummary>();
  const [records, setRecords] = useState<DuriRecord[]>();
  const [oldId, setOldId] = useState<string>();
  const [shot, setShot] = useState<string>();
  const frameW = width - LAYOUT.side * 2 - 24;
  const [cut, setCut] = useState(frameW * 0.55);

  useEffect(() => {
    repo.place(id).then(setPlace).catch(() => {});
    repo.placeRecords(id).then((rs) => { const p = rs.filter((r) => r.photo); setRecords(p); setOldId(p[0]?.id); }).catch(() => setRecords([]));
  }, [id]);

  const old = records?.find((r) => r.id === oldId);
  // 지금의 모습: 방금 찍은 사진 > 가장 최근 기록
  const latest = records?.filter((r) => r.id !== oldId).at(-1);
  const nowSrc: PhotoSrc | undefined = shot ? { uri: shot } : latest?.photo;
  const nowYear = shot ? new Date().getFullYear() : latest?.observedYear;

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => setCut(Math.max(0, Math.min(frameW, e.nativeEvent.locationX))),
    onPanResponderMove: (e) => setCut(Math.max(0, Math.min(frameW, e.nativeEvent.locationX))),
  }), [frameW]);

  const shoot = async () => {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) setShot(r.assets[0].uri);
  };

  if (!records) return <View style={[st.root, { justifyContent: 'center' }]}><DuriLoading text="그때의 사진을 꺼내고 있어요" /></View>;

  return (
    <View style={st.root}>
      {/* 배경: 지금의 모습 */}
      {nowSrc ? <Image source={nowSrc} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={2} /> : null}
      <LinearGradient colors={['rgba(20,5,8,0.65)', 'rgba(20,5,8,0.15)', 'rgba(20,5,8,0.75)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />

      <View style={[st.top, { paddingTop: inset.top + 6 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[T.tag, { color: C.lime }]}>옛 모습과 지금</Text>
          <Text style={[T.section, { color: '#fff' }]} numberOfLines={1}>{place?.name ?? ''}</Text>
        </View>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="닫기" style={st.close}><X size={22} color="#fff" /></Pressable>
      </View>

      {!old || !nowSrc ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
          <DuriSays vertical dark mode="scan" size={110} text="비교할 옛 사진이 아직 없어요" sub="지금 여기서 한 장 찍어 두면, 다음 이웃이 그때와 지금을 겹쳐 볼 수 있어요" />
          <Pressable onPress={shoot} style={st.shoot} accessibilityRole="button"><Camera size={18} color={C.wine} /><Text style={[T.button, { color: C.wine }]}>지금 찍어서 비교</Text></Pressable>
        </View>
      ) : (
        <>
          <Animated.View entering={FadeIn.delay(200)} style={st.nowChip}><Text style={[T.tag, { color: C.wine }]}>지금의 모습 · {nowYear}</Text></Animated.View>

          {/* 액자: 왼쪽은 기록 속 모습, 오른쪽은 지금 */}
          <Animated.View entering={ZoomIn.duration(420).reduceMotion(ReduceMotion.System)} style={[st.frame, { width: frameW + 24 }]}>
            <View style={{ width: frameW, aspectRatio: 3 / 4, borderRadius: 22, overflow: 'hidden' }} {...pan.panHandlers}>
              <Image source={nowSrc} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={[StyleSheet.absoluteFill, { width: cut, overflow: 'hidden' }]} pointerEvents="none">
                <RecordPhoto src={old.photo!} memory strong style={{ width: frameW, height: '100%', borderRadius: 0 }} />
              </View>
              <View pointerEvents="none" style={[st.divider, { left: cut - 1 }]} />
              <View pointerEvents="none" style={[st.knob, { left: cut - 20 }]}><ChevronsLeftRight size={20} color={C.wine} /></View>
              <View pointerEvents="none" style={st.oldChip}><Text style={[T.tag, { color: C.wine }]}>기록 속 모습 · {old.observedYear}</Text></View>
            </View>
          </Animated.View>

          <View style={st.caption}>
            <Text style={[T.body, { color: '#fff' }]} numberOfLines={2}>“{old.story}”</Text>
            <Text style={[T.meta, { color: 'rgba(255,255,255,0.75)' }]}>{old.mine ? '나' : old.authorNick}의 {old.observedYear}년 기록{latest && !shot ? ` · 지금은 ${latest.mine ? '나' : latest.authorNick}의 ${latest.observedYear}년 사진` : shot ? ' · 지금은 방금 찍은 사진' : ''}</Text>
          </View>
        </>
      )}

      <View style={[st.bottom, { paddingBottom: Math.max(inset.bottom, 16) + 10 }]}>
        {records.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: LAYOUT.side }}>
            {records.slice(0, -1).map((r) => (
              <Pressable key={r.id} onPress={() => setOldId(r.id)} accessibilityRole="radio" accessibilityState={{ selected: r.id === oldId }} style={[st.year, r.id === oldId && st.yearOn]}>
                <Text style={[T.tag, { color: r.id === oldId ? C.wine : '#fff' }]}>{r.observedYear}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {old && (
          <Pressable onPress={shoot} style={[st.shoot, { marginHorizontal: LAYOUT.side }]} accessibilityRole="button">
            <Camera size={18} color={C.wine} />
            <Text style={[T.button, { color: C.wine }]}>{shot ? '다시 찍어서 비교' : '지금 이 자리에서 찍어 비교'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#14050A' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: LAYOUT.side, gap: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  nowChip: { alignSelf: 'flex-end', marginRight: LAYOUT.side, marginTop: 14, height: 32, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.92)', justifyContent: 'center' },
  frame: { alignSelf: 'center', marginTop: 10, padding: 12, borderRadius: 34, backgroundColor: '#1B0A0D', borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)' },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#fff' },
  knob: { position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  oldChip: { position: 'absolute', left: 12, bottom: 12, height: 30, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.92)', justifyContent: 'center' },
  caption: { paddingHorizontal: LAYOUT.side + 4, marginTop: 14, gap: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 12 },
  year: { height: 34, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', justifyContent: 'center' },
  yearOn: { backgroundColor: C.lime, borderColor: C.lime },
  shoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: R.pill, backgroundColor: C.lime, paddingHorizontal: 20 },
});
