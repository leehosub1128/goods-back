// 공공데이터 장소 상세(한국관광공사 TourAPI): 사진 여러 장, 소개, 이용 시간·쉬는 날·연락처. 여기서 내 기록을 남기면
// 같은 자리의 두리번 지점(30m 안)에 붙고, 없으면 그 자리에 지점이 생긴다.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomBar, Button, Card, RoundButton } from '@/components/ui';
import { publicPlaces, type PublicPlaceDetail } from '@/data/publicPlaces';
import { C, LAYOUT, R, T } from '@/theme';

export default function PublicPlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [d, setD] = useState<PublicPlaceDetail>();
  const [error, setError] = useState<string>();
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [going, setGoing] = useState(false);

  useEffect(() => {
    publicPlaces.detail(id).then(setD).catch((e) => setError(e.message));
  }, [id]);

  const record = async () => {
    if (!d) return;
    setGoing(true);
    try {
      const placeId = await publicPlaces.spotFor(d.place);
      router.push({ pathname: '/record/new', params: { placeId } });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGoing(false);
    }
  };

  const info = d && ([
    ['이용 시간', d.useTime],
    ['쉬는 날', d.restDate],
    ['전화', d.tel],
  ].filter(([, v]) => !!v) as [string, string][]);

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={st.hero}>
          {d?.images.length ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={StyleSheet.absoluteFill}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
              {d.images.map((u) => <Image key={u} source={{ uri: u }} style={{ width, height: 360 }} contentFit="cover" transition={200} accessibilityIgnoresInvertColors />)}
            </ScrollView>
          ) : <View style={[StyleSheet.absoluteFill, { backgroundColor: C.wineTint }]} />}
          <LinearGradient pointerEvents="none" colors={['rgba(251,244,238,0)', 'rgba(251,244,238,0.65)', C.cream]} locations={[0.35, 0.72, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: inset.top + 4, left: LAYOUT.side - 4 }}><RoundButton glass /></View>
          <View style={st.heroText} pointerEvents="none">
            <Text style={T.kicker}>{d ? `${d.place.typeLabel}${d.images.length > 1 ? ` · 사진 ${page + 1}/${d.images.length}` : ''}` : ' '}</Text>
            <Text style={T.display}>{d?.place.title ?? ' '}</Text>
            {!!d?.place.address && <Text style={T.meta}>{d.place.address}</Text>}
          </View>
        </View>

        {error && <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>}

        {!!info?.length && (
          <Card style={st.info}>
            {info.map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', gap: 12 }}>
                <Text style={[T.tag, { color: C.inkSub, width: 56, lineHeight: 20 }]}>{k}</Text>
                <Text style={[T.meta, { color: C.ink, flex: 1 }]}>{v}</Text>
              </View>
            ))}
            {!!d?.homepage && (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(d.homepage!)}>
                <Text style={[T.tag, { color: C.wine }]}>홈페이지 열기</Text>
              </Pressable>
            )}
          </Card>
        )}

        {!!d?.overview && (
          <View style={{ paddingHorizontal: LAYOUT.side, marginTop: 24, gap: 8 }}>
            <Text style={T.section}>이곳 소개</Text>
            <Text style={T.body} numberOfLines={more ? undefined : 5}>{d.overview}</Text>
            {d.overview.length > 150 && (
              <Pressable accessibilityRole="button" onPress={() => setMore((m) => !m)} hitSlop={8}>
                <Text style={[T.tag, { color: C.wine }]}>{more ? '접기' : '더 보기'}</Text>
              </Pressable>
            )}
          </View>
        )}

        {d && (
          <View style={[st.note]}>
            <Text style={T.cardTitle}>이곳에서의 내 이야기</Text>
            <Text style={T.meta}>소개는 모두가 보는 정보예요. 누구와 왔는지, 그날 어땠는지는 나만 남길 수 있어요.</Text>
          </View>
        )}

        {d && <Text style={[T.meta, { fontSize: 11, paddingHorizontal: LAYOUT.side, marginTop: 16 }]}>사진·정보 출처: {d.source} (공공누리)</Text>}
      </ScrollView>
      <BottomBar>
        <Button label="여기에 내 기록 남기기" loading={going} disabled={!d} onPress={record} />
      </BottomBar>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { height: 360, justifyContent: 'flex-end' },
  heroText: { paddingHorizontal: LAYOUT.side, gap: 4 },
  info: { marginHorizontal: LAYOUT.side, marginTop: 16, padding: 16, gap: 10 },
  note: { marginHorizontal: LAYOUT.side, marginTop: 24, padding: 16, gap: 4, borderRadius: R.md, backgroundColor: C.wineTint },
});
