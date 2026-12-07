// 같은 장소에 발견이 쌓임(흐름 03): 저장한 장면이 그 장소의 발견 묶음 맨 위로 날아와 얹히고, 라임 체크가 붙는다.
// 이웃의 앞선 발견들이 아래에 겹쳐 보이고, 기록이 두 시기 이상이면 '옛 모습과 지금 비교'(흐름 04)로 이어진다.
import { router, useLocalSearchParams } from 'expo-router';
import { Check, MapPin, Repeat } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriSays } from '@/components/DuriSays';
import { RecordPhoto } from '@/components/RecordCard';
import { Backdrop, Button } from '@/components/ui';
import { repo } from '@/data/repo';
import { categoryOf, type DuriRecord, type PlaceSummary } from '@/data/types';
import { useSession } from '@/store';
import { C, EASE, LAYOUT, R, T } from '@/theme';

export default function Done() {
  const { placeId, newId, newPlace } = useLocalSearchParams<{ placeId: string; newId?: string; newPlace?: string }>();
  const inset = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const [place, setPlace] = useState<PlaceSummary>();
  const [records, setRecords] = useState<DuriRecord[]>();

  useEffect(() => {
    repo.place(placeId).then(setPlace).catch(() => {});
    repo.placeRecords(placeId).then(setRecords).catch(() => setRecords([]));
  }, [placeId, user?.id]);

  // 새 발견을 맨 위에, 나머지는 최근 것부터
  const fresh = records?.find((r) => r.id === newId) ?? (newId ? undefined : records?.filter((r) => r.mine).at(-1));
  const others = (records ?? []).filter((r) => r.id !== fresh?.id).reverse();
  const clipPaths = [fresh, ...others].flatMap(r => r?.videoPath ?? []);
  const years = new Set((records ?? []).map((r) => r.observedYear));
  const canCompare = (records ?? []).filter((r) => r.photo).length >= 2 && years.size >= 2;

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 18, paddingHorizontal: LAYOUT.side, paddingBottom: 200, gap: 14 }}>
        <Animated.View entering={FadeIn.duration(300)} style={st.badge}>
          <View style={st.check}><Check size={12} color={C.wine} strokeWidth={3} /></View>
          <Text style={[T.tag, { color: C.wine }]}>{newPlace === '1' ? '새 장소에 첫 발견을 남겼어요' : '같은 장소에 발견이 쌓였어요'}</Text>
        </Animated.View>

        <View style={st.placeChip}>
          <MapPin size={20} color={C.wine} fill={C.lime} />
          <Text style={[T.display, { fontSize: 26, lineHeight: 32, flexShrink: 1 }]} numberOfLines={1}>{place?.name ?? ' '}</Text>
        </View>
        {records && <DuriSays mode="celebrate" size={64} text={newPlace === '1' ? '새 장소를 동네 지도에 올렸어요!' : records.length > 1 ? `이 자리에 이웃 기억이 ${records.length - 1}개 있었어요` : '이 자리의 첫 장면이에요!'} sub={newPlace === '1' ? '이웃도 이제 여기에 기억을 남길 수 있어요' : '같은 장소에 시간이 한 겹 더 쌓였어요'} />}
        <Text style={T.meta}>{records ? `이 자리에 발견 ${records.length}개 · 이웃 ${new Set(records.map((r) => r.authorNick)).size}명 · ${[...years].sort()[0] ?? ''}${years.size > 1 ? `–${[...years].sort().at(-1)}` : ''}` : ' '}</Text>

        {/* 방금 남긴 발견 */}
        {fresh && (
          <Animated.View entering={ZoomIn.delay(250).springify().damping(14).reduceMotion(ReduceMotion.System)} style={[st.card, st.cardNew]}>
            {fresh.photo ? <RecordPhoto clipPaths={clipPaths} videoPath={fresh.videoPath} src={fresh.photo} style={st.photo} /> : <View style={[st.photo, st.memo]}><Text style={[T.body, { color: C.cream }]}>“{fresh.story}”</Text></View>}
            <View style={st.cardFoot}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={T.cardTitle}>{categoryOf(fresh.category).label}</Text>
                <Text style={[T.meta, { fontSize: 13 }]} numberOfLines={1}>{fresh.story}</Text>
              </View>
              <Animated.View entering={ZoomIn.delay(750).springify().damping(9).reduceMotion(ReduceMotion.System)} style={st.tick}>
                <Check size={18} color={C.wine} strokeWidth={3} />
              </Animated.View>
            </View>
          </Animated.View>
        )}

        {/* 먼저 쌓인 이웃의 발견들 */}
        {others.map((r, i) => (
          <Animated.View key={r.id} entering={FadeInDown.delay(500 + i * 90).duration(360).easing(EASE).reduceMotion(ReduceMotion.System)} style={st.card}>
            <View style={st.row}>
              {r.photo ? <RecordPhoto clipPaths={clipPaths} videoPath={r.videoPath} src={r.photo} memory={r.observedKind === 'memory'} style={st.thumb} /> : <View style={[st.thumb, st.memo]} />}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[T.tag, { color: C.wine }]}>{r.observedYear} · {r.mine ? '나' : r.authorNick}</Text>
                <Text style={T.cardTitle}>{categoryOf(r.category).label}</Text>
                <Text style={[T.meta, { fontSize: 13 }]} numberOfLines={2}>{r.story}</Text>
              </View>
            </View>
          </Animated.View>
        ))}
      </ScrollView>

      <View style={[st.bottom, { paddingBottom: Math.max(inset.bottom, 16) + 8 }]}>
        {canCompare ? (
          <Button label="옛 모습과 지금 비교하기" icon={<Repeat size={18} color="#fff" />} onPress={() => router.replace({ pathname: '/compare/[id]', params: { id: placeId } })} />
        ) : (
          <Button label="장소 이야기 보기" onPress={() => router.replace(`/place/${placeId}`)} />
        )}
        <Button tone="ghost" label="계속 둘러보기" onPress={() => router.dismissTo('/map')} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  badge: { alignSelf: 'flex-start', height: 30, paddingLeft: 5, paddingRight: 12, borderRadius: R.pill, backgroundColor: C.wineTint, flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  placeChip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { borderRadius: 20, backgroundColor: '#fff', padding: 10, boxShadow: '0 8px 20px rgba(60,10,16,0.10)' } as object,
  cardNew: { borderWidth: 2, borderColor: C.lime, padding: 10 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 },
  memo: { backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center', padding: 14 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, paddingTop: 10, paddingBottom: 4 },
  tick: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 84, height: 84, borderRadius: 12 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: LAYOUT.side, paddingTop: 12, gap: 4, backgroundColor: 'rgba(251,244,238,0.96)' },
});
