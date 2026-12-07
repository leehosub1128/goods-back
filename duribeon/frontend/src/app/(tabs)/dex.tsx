// 나만의 두리번 도감: 담은 장소가 Sable식 3D 선반 위에서 돈다. 6종 도감별로 걸러 보고, 빈 도감은 힌트로 보인다.
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, ChevronRight, Flag, Play } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { ArcShelf, type ShelfItem } from '@/components/ArcShelf';
import { DexCard } from '@/components/DexCard';
import { SleeveOpen, type SleeveTarget } from '@/components/SleeveOpen';
import { StackDex } from '@/components/StackDex';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { CRITTERS, critterById } from '@/data/critters';
import { QuestRow } from '@/components/QuestRow';
import { ALL_QUESTS, isDone, progressOf } from '@/data/quests';
import { useQuests } from '@/lib/quests';
import { useMyPlaces } from '@/lib/myPlaces';
import { usePrefs } from '@/lib/prefs';
import type { LifeRecord } from '@/data/repo';
import { MascotView } from '@/components/MascotView';
import { ProfileButton } from '@/components/ProfileButton';
import { Backdrop, Chip, Segment, TabHeader } from '@/components/ui';
import { repo } from '@/data/repo';
import { CATEGORIES, categoryOf, type Category, type PlaceSummary } from '@/data/types';
import { useHere } from '@/lib/location';
import { useSession } from '@/store';
import { C, LAYOUT, R, T, no, shadowCard } from '@/theme';

type Cell = PlaceSummary & { found: boolean; myCount: number; newest: boolean };
type DexData = Awaited<ReturnType<typeof repo.dex>>;

export default function Dex() {
  const user = useSession((s) => s.user)!;
  const here = useHere();
  const [data, setData] = useState<DexData>();
  const cells: Cell[] = data?.cells ?? [];
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [tab, setTab] = useState<'collect' | 'places' | 'quest'>('collect');
  const madeIds = useMyPlaces((s) => s.ids);
  const { width: winW } = useWindowDimensions();
  const cardW = (winW - LAYOUT.side * 2 - 12) / 2;
  const { state: qs, stamps, refresh } = useQuests();
  const [mineTl, setMineTl] = useState<LifeRecord[]>();
  useFocusEffect(useCallback(() => {
    repo.dex(user).then(setData).catch(() => {});
    refresh().catch(() => {});
    repo.myTimeline().then(setMineTl).catch(() => setMineTl([]));
    useMyPlaces.getState().load();
  }, [user, refresh]));
  // 나의 장소: 내 기억을 장소별로 묶는다. 내가 만든 장소가 먼저.
  const myPlaces = useMemo(() => {
    const m = new Map<string, LifeRecord[]>();
    (mineTl ?? []).forEach((r) => m.set(r.placeId, [...(m.get(r.placeId) ?? []), r]));
    return [...m.entries()].map(([id, rs]) => ({ id, name: rs[0].placeName, made: madeIds.includes(id), rs })).sort((a, b) => Number(b.made) - Number(a.made) || b.rs.length - a.rs.length);
  }, [mineTl, madeIds]);
  const pickTab = (t: typeof tab) => setTab(t);
  // 퀘스트 칸은 탐험 놀이를 켠 사람에게만(덧붙이는 기능)
  const playOn = usePrefs((s) => s.play);
  useEffect(() => { if (!playOn && tab === 'quest') setTab('collect'); }, [playOn, tab]);
  const quests = ALL_QUESTS().filter((q) => !q.open || q.open());
  const friends = CRITTERS.filter((c) => quests.some((q) => q.critter === c.id && stamps[q.id]));
  const ready = quests.filter((q) => !stamps[q.id] && isDone(q, qs));
  const going = quests.filter((q) => !stamps[q.id] && !isDone(q, qs));
  const doneQ = quests.filter((q) => stamps[q.id]);

  const mine = cells.filter((c) => c.found);
  const listed = mine.filter((c) => cat === 'all' || c.category === cat);
  const [sleeve, setSleeve] = useState<(SleeveTarget & { id: string })>();
  const [stacked, setStacked] = useState(true);
  const sy = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { sy.value = e.contentOffset.y; });
  const opened = useCallback(() => { if (sleeve) router.push({ pathname: '/lifeline/[id]', params: { id: sleeve.id, book: '0', name: sleeve.name } }); setTimeout(() => setSleeve(undefined), 400); }, [sleeve]);
  const shelf = useMemo<ShelfItem[]>(() => {
    const list = [...mine].filter((c) => cat === 'all' || c.category === cat).sort((a, b) => b.myCount - a.myCount).slice(0, 7);
    if (list.length)
      return list.map((c) => ({ id: c.id, title: c.name, sub: `${no(c.no)} · 내 기록 ${c.myCount} · 이웃 ${c.recordCount}`, label: `${categoryOf(c.category).label} 도감`, tint: categoryOf(c.category).tint, photo: c.coverPhoto, art: <MascotView mode="idle" style={{ width: 110, height: 110 }} /> }));
    // 아직 비었으면 도감 슬리브(빈 케이스)를 보여 준다
    return CATEGORIES.filter((k) => cat === 'all' || k.key === cat).map((k) => ({ id: `empty-${k.key}`, empty: true, title: '아직 비어 있어요', sub: k.desc, label: `${k.label} 도감`, tint: k.tint, art: <Hatch /> }));
  }, [mine, cat]);

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: 140 }}>
        <TabHeader kicker={`${here?.dong ?? '우리 동네'} 도감`} title={'현실 세계를\n모으는 중이에요'} right={<ProfileButton />} />
        <View style={{ paddingHorizontal: LAYOUT.side, marginTop: 10, gap: 12 }}>
          <Text style={T.meta}>담은 장소 {data?.spotCount ?? 0} / {data?.totalSpots ?? 0}곳 · 동네 친구 {friends.length} / {CRITTERS.length} · 내 기록 {mineTl?.length ?? 0}개</Text>
          <Segment value={tab} onChange={pickTab} items={[{ key: 'collect', label: '수집' }, { key: 'places', label: '내 아지트' }, ...(playOn ? [{ key: 'quest' as const, label: `퀘스트${ready.length ? ` ${ready.length}` : ''}` }] : [])]} />
        </View>

        {tab === 'places' && (
          <View style={{ paddingTop: 16, gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: LAYOUT.side }}>
              <Text style={[T.meta, { flex: 1 }]}>내가 만든 장소 {madeIds.length}곳 · 기억을 남긴 장소 {myPlaces.length}곳</Text>
              <Pressable onPress={() => router.push('/my-places')} accessibilityRole="button" style={[st.pill, { height: 36, backgroundColor: C.wine }]}>
                <Text style={[T.tag, { color: '#fff', fontSize: 13 }]}>장소 관리</Text>
              </Pressable>
            </View>
            {mineTl == null ? <DuriLoading /> : myPlaces.length === 0 ? (
              <Pressable onPress={() => router.push('/my-places')} style={[st.pill, { alignSelf: 'flex-start', marginHorizontal: LAYOUT.side, backgroundColor: C.wine }]} accessibilityRole="button">
                <Text style={[T.tag, { color: '#fff', fontSize: 14 }]}>나만의 장소 만들기</Text>
              </Pressable>
            ) : (
              <View style={st.cards}>
                {myPlaces.map((p, i) => (
                  <DexCard key={p.id} i={i} width={cardW} onPress={() => router.push({ pathname: '/lifeline/[id]', params: { id: p.id, book: '1', name: p.name } })}
                    d={{ id: p.id, no: Number(p.id), name: p.name, made: p.made, count: p.rs.length,
                      category: (p.rs.map((r) => r.category).filter(Boolean)[0] ?? 'GREENERY') as Category,
                      photo: p.rs.find((r) => r.photo)?.photo, since: Math.min(...p.rs.map((r) => r.observedYear)) }} />
                ))}
              </View>
            )}
          </View>
        )}

        {tab === 'quest' && (
          <View style={{ paddingHorizontal: LAYOUT.side, paddingTop: 16, gap: 12 }}>
            <Text style={T.section}>모은 동네 친구 {friends.length} / {CRITTERS.length}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {CRITTERS.map((c) => {
                const got = friends.includes(c);
                return (
                  <Pressable key={c.id} onPress={() => router.push('/critters')} style={st.friend} accessibilityRole="button" accessibilityLabel={got ? c.name : '아직 만나지 못한 친구'}>
                    <Image source={c.img} style={[{ width: 36, height: 36 }, !got && { opacity: 0.18, tintColor: C.wine }]} contentFit="contain" />
                  </Pressable>
                );
              })}
            </ScrollView>
            {[{ t: '받을 보상', list: ready }, { t: '진행 중', list: going }, { t: '완료', list: doneQ }].filter((g) => g.list.length).map((g) => (
              <View key={g.t} style={{ gap: 6 }}>
                <Text style={[T.tag, { color: C.inkSub, fontSize: 13 }]}>{g.t} {g.list.length}</Text>
                <View style={st.questList}>
                  {g.list.map((q, i) => (
                    <QuestRow key={q.id} first={i === 0} title={q.title} season={q.season} n={progressOf(q, qs)} total={q.steps.length} points={q.points}
                      img={q.critter ? critterById(q.critter).img : undefined} ready={g.t === '받을 보상'} claimed={!!stamps[q.id]}
                      onPress={() => router.push({ pathname: '/quest/[id]', params: { id: q.id } })} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'collect' && (<>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: LAYOUT.side, gap: 8, paddingTop: 16 }}>
          <Chip label={`전체 ${mine.length}`} selected={cat === 'all'} onPress={() => setCat('all')} />
          {CATEGORIES.map((k) => <Chip key={k.key} label={`${k.label} ${mine.filter((m) => m.category === k.key).length}`} selected={cat === k.key} onPress={() => setCat(k.key)} />)}
        </ScrollView>

        {/* 쇼케이스: 기록을 많이 남긴 장소 일곱 곳만 선반에서 돌려 본다 */}
        <Text style={[T.kicker, { paddingHorizontal: LAYOUT.side, marginTop: 14 }]}>내 선반 · 가장 아끼는 곳</Text>
        <ArcShelf items={shelf} onOpen={(it) => (it.empty ? router.push('/map') : router.push({ pathname: '/lifeline/[id]', params: { id: it.id, book: '1', name: it.title } }))} />

        {/* 전체 도감: 카드를 누르면 케이스에서 사진이 빠져나와 그 장소의 시간으로 다이브한다 */}
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text style={T.section}>{cat === 'all' ? '모든 도감' : `${categoryOf(cat).label} 도감`}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={T.meta}>{listed.length}장</Text>
              <Pressable onPress={() => setStacked(!stacked)} accessibilityRole="button" style={st.viewToggle}><Text style={[T.tag, { color: C.wine }]}>{stacked ? '카드로 보기' : '쌓아 보기'}</Text></Pressable>
            </View>
          </View>
          {listed.length === 0 || stacked ? (listed.length === 0 ? (
            <DuriSays mode="look" text={cat === 'all' ? '아직 담은 장소가 없어요' : `${categoryOf(cat).label} 도감이 비어 있어요`} sub="지도에서 장소를 찾아 첫 장면을 남기면 도감 카드가 생겨요" />
          ) : null) : (
            <View style={st.cards2}>
              {listed.map((c, i) => (
                <DexCard key={c.id} i={i} width={cardW}
                  d={{ id: c.id, no: c.no, name: c.name, category: c.category, photo: c.coverPhoto, count: c.myCount, made: madeIds.includes(c.id) }}
                  onPress={() => setSleeve({ id: c.id, no: c.no, name: c.name, category: c.category, photo: c.coverPhoto })} />
              ))}
            </View>
          )}
        </View>
        {/* 3D 앨범 스택: 스크롤하면 가운데 판이 서고 위아래 판이 눕는다 */}
        {stacked && listed.length > 0 && (
          <StackDex sy={sy} top={0} items={listed.map((c) => ({ id: c.id, no: c.no, name: c.name, category: c.category, photo: c.coverPhoto, count: c.myCount }))}
            onOpen={(c) => setSleeve({ id: c.id, no: c.no, name: c.name, category: c.category, photo: c.photo })} />
        )}
        </>)}
      </Animated.ScrollView>
      {sleeve && <SleeveOpen t={sleeve} onDone={opened} />}
    </View>
  );
}

function Hatch() {
  return (
    <Svg style={StyleSheet.absoluteFill} aria-hidden>
      <Defs>
        <Pattern id="h" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={8} stroke="rgba(96,17,26,0.10)" strokeWidth={3} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#h)" />
    </Svg>
  );
}

const st = StyleSheet.create({
  questList: { borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, padding: 14, gap: 4, borderRadius: R.md, backgroundColor: C.surface, ...shadowCard },
  viewToggle: { height: 28, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: C.wineTint, justifyContent: 'center' },
  cards2: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: LAYOUT.side },
  placeHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: LAYOUT.side, padding: 14, borderRadius: R.md, backgroundColor: C.surface },
  made: { height: 20, paddingHorizontal: 7, borderRadius: 10, backgroundColor: C.lime, justifyContent: 'center' },
  polaroid: { width: 132, padding: 7, paddingBottom: 10, gap: 4, borderRadius: 6, backgroundColor: '#fff', boxShadow: '0 6px 14px rgba(60,10,16,0.12)' } as object,
  pPhoto: { width: 118, height: 118, borderRadius: 3 },
  pMemo: { backgroundColor: C.wine, padding: 8, justifyContent: 'center' },
  friend: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 26, backgroundColor: C.surface },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, backgroundColor: C.surface, ...shadowCard },
  qIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: C.wineTint, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.lime },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: R.pill },
  dot: { width: 36, height: 36, borderRadius: 12, overflow: 'hidden', marginBottom: 4 },
});
