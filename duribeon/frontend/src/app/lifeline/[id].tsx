// 장소 타임라인(이 자리의 시간): 한 장소에 쌓인 사람들의 생활 장면을 관찰한 해 순서로 가로로 넘겨 본다.
// 예: 1998 친구를 기다리던 자리 → 2015 장 보고 쉬던 자리 → 지금. 도감에서 열면(book=1) 책이 펼쳐지며 시작한다.
// 빈 시기는 "이 시절을 기억하나요?"로 묻는다.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { LifeCarousel } from '@/components/LifeTimeline';
import { MascotView } from '@/components/MascotView';
import { VolumeOpen } from '@/components/VolumeOpen';
import { BottomBar, Button, Card, RoundButton, Segment } from '@/components/ui';
import { repo, type TimelineEntry } from '@/data/repo';
import { ERAS, eraOf, type PlaceSummary } from '@/data/types';
import { C, LAYOUT, T, no } from '@/theme';

export default function PlaceTimeline() {
  const { id, book, name, n } = useLocalSearchParams<{ id: string; book?: string; name?: string; n?: string }>();
  const inset = useSafeAreaInsets();
  const [place, setPlace] = useState<PlaceSummary>();
  const [entries, setEntries] = useState<TimelineEntry[]>();
  const [error, setError] = useState<string>();
  const [order, setOrder] = useState<'old' | 'new'>('old');
  const [opening, setOpening] = useState(book === '1');
  const opened = useCallback(() => setOpening(false), []);

  useFocusEffect(
    useCallback(() => {
      repo.placeTimeline(id).then((d) => { setPlace(d.place); setEntries(d.entries); setError(undefined); }).catch((e) => setError(e.message));
    }, [id]),
  );

  const list = entries ?? [];
  const years = list.map((e) => e.observedYear);
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? `${years[0]}` : `${Math.min(...years)} – ${Math.max(...years)}`) : '';
  const people = new Set(list.map((e) => e.authorNick)).size;
  const empty = ERAS.filter((era) => !list.some((e) => eraOf(e.observedYear)?.key === era.key));
  const addMemory = () => router.push({ pathname: '/record/new', params: { placeId: id } });
  const play = (start: number) => router.push({ pathname: '/story', params: { place: id, start: String(start), order } });

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <View style={[st.head, { paddingTop: inset.top + LAYOUT.topGap }]}>
          <RoundButton glass />
          <View style={{ gap: 4, marginTop: 12 }}>
            <Text style={T.kicker}>{place ? `${no(place.no)} · ${place.dong} · ${place.name}` : ' '}</Text>
            <Text style={T.display}>이 자리의 시간</Text>
            <Text style={T.body}>{list.length ? `${span}, ${people}명이 남긴 ${list.length}개의 장면이에요.` : ' '}</Text>
          </View>
          {list.length > 1 && (
            <View style={{ marginTop: 14 }}>
              <Segment value={order} onChange={setOrder} items={[{ key: 'old', label: '오래된 장면부터' }, { key: 'new', label: '최근 장면부터' }]} />
            </View>
          )}
        </View>

        {entries == null && !error ? (
          <DuriLoading text="이 자리의 시간을 넘기고 있어요" />
        ) : error ? (
          <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>
        ) : list.length === 0 ? (
          <View style={st.empty}>
            <MascotView mode="look" style={{ width: 180, height: 180 }} />
            <Text style={[T.section, { textAlign: 'center' }]}>아직 이 자리의 장면이 없어요</Text>
            <Text style={[T.meta, { textAlign: 'center' }]}>지금 본 모습이나 예전 기억을 처음으로 남겨 보세요.</Text>
          </View>
        ) : (
          !opening && <LifeCarousel entries={list} newestFirst={order === 'new'} onPlay={play} />
        )}

        {list.length > 0 && empty.length > 0 && (
          <Card style={st.ask}>
            <Text style={T.cardTitle}>{empty.map((e) => e.label).join(', ')}의 이 자리를 기억하나요?</Text>
            <Text style={T.meta}>사진이 없어도 괜찮아요. 그때 여기서 무엇을 했는지 한 줄이면 이 자리의 시간이 이어져요.</Text>
            <Button tone="secondary" label="그 시절 기억 남기기" onPress={addMemory} />
          </Card>
        )}
      </ScrollView>
      <BottomBar>
        <Button label="이 자리에 내 장면 더하기" onPress={addMemory} />
      </BottomBar>
      {opening && <VolumeOpen placeNo={n ? Number(n) : place?.no} title={name ?? place?.name ?? '이 자리의 시간'} sub="이 자리의 시간" onDone={opened} />}
    </View>
  );
}

const st = StyleSheet.create({
  head: { paddingHorizontal: LAYOUT.side, paddingBottom: 4 },
  ask: { marginHorizontal: LAYOUT.side, marginTop: 20, gap: 8 },
  empty: { alignItems: 'center', gap: 8, paddingHorizontal: LAYOUT.side * 2, marginTop: 24 },
});
