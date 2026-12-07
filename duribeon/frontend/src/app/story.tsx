// 타임라인 자동 감상(스토리): 장면을 한 장씩 화면 가득 보여 주고 몇 초 뒤 다음 장면으로 넘긴다.
// 위쪽 막대가 장면마다 차오른다. 왼쪽 1/3을 누르면 이전, 나머지를 누르면 다음, 길게 누르면 멈춘다. 끝나면 닫힌다.
// 사진은 천천히 다가오고(켄 번스), 예전 기억은 세피아. 사진 없는 기억은 와인 바탕의 큰 인용문으로.
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Pause, Quote, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, FadeIn, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ordered, whenLabel } from '@/components/LifeTimeline';
import { RecordPhoto } from '@/components/RecordCard';
import { ClipStory } from '@/components/ClipPlayer';
import { Avatar, GlassFill } from '@/components/ui';
import { neighborhoodRecords, repo, type TimelineEntry } from '@/data/repo';
import { usePrefs } from '@/lib/prefs';
import { groups } from '@/data/groups';
import { C, LAYOUT, R, T } from '@/theme';

const DURATION = 5000; // 한 장면 감상 시간(ms)

export default function Story() {
  const { place, source, start, order, group } = useLocalSearchParams<{ place?: string; source?: 'town' | 'me'; start?: string; order?: 'old' | 'new'; group?: string }>();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [list, setList] = useState<TimelineEntry[]>();
  const [title, setTitle] = useState(place ? '이 자리의 시간' : source === 'town' ? '동네 타임라인' : '나의 타임라인');
  const [i, setI] = useState(Number(start) || 0);
  const [paused, setPaused] = useState(false);
  const p = useSharedValue(0);
  const zoom = useSharedValue(0);

  useEffect(() => {
    const load = group
      ? groups.detail(group).then((d) => { setTitle(d.name); return d.records; })
      : place
      ? repo.placeTimeline(place).then((d) => { if (d.place) setTitle(d.place.name); return d.entries; })
      : source === 'town' ? usePrefs.getState().load().then(() => neighborhoodRecords(undefined, usePrefs.getState().home)).then((d) => d.records) : repo.myTimeline();
    load.then((e) => setList(ordered(e, order === 'new'))).catch(() => router.back());
  }, [place, source, order, group]);

  const next = useCallback(() => {
    if (!list) return;
    if (i >= list.length - 1) router.back();
    else setI(i + 1);
  }, [i, list]);
  const prev = () => setI((n) => Math.max(0, n - 1));

  const run = useCallback((from: number) => {
    p.value = withTiming(1, { duration: DURATION * (1 - from), easing: Easing.linear }, (done) => { if (done) runOnJS(next)(); });
    zoom.value = withTiming(1, { duration: DURATION * (1 - from), easing: Easing.linear });
  }, [p, zoom, next]);

  // 장면이 바뀔 때마다 막대를 비우고 다시 채운다
  useEffect(() => {
    if (!list) return;
    cancelAnimation(p); cancelAnimation(zoom);
    p.value = 0; zoom.value = 0;
    setPaused(false);
    if (!list[i]?.videoPath) run(0);
    return () => { cancelAnimation(p); cancelAnimation(zoom); };
  }, [i, list, p, zoom, run]);

  const pause = () => { cancelAnimation(p); cancelAnimation(zoom); setPaused(true); };
  const resume = () => { if (paused) { setPaused(false); run(p.value); } };
  const tap = (e: GestureResponderEvent) => (e.nativeEvent.locationX < width / 3 ? prev() : next());

  const e = list?.[i];
  const zoomStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + zoom.value * 0.08 }] }));

  const reactions = e && e.visibility !== 'private' && <Pressable accessibilityRole="button"
    onPress={()=>{pause(); router.replace(('/record/'+e.id) as `/record/${string}`);}}
    style={{position:'absolute',bottom:inset.bottom+6,right:16,padding:10,backgroundColor:C.wine,borderRadius:16}}>
    <Text style={[T.tag,{color:C.cream}]}>좋아요 · 댓글</Text>
  </Pressable>;
  if (e?.videoPath) return <View style={{flex:1}}><ClipStory key={e.id} path={e.videoPath} index={i} count={list?.length}
    title={`${e.mine ? '나' : e.authorNick} · ${e.placeName || title}`} caption={e.story}
    previous={i > 0 ? prev : undefined} next={next} close={() => router.back()} />{reactions}</View>;

  return (
    <View style={st.root}>
      {!e ? (
        <ActivityIndicator color={C.cream} style={{ flex: 1 }} />
      ) : (
        <Pressable style={StyleSheet.absoluteFill} onPress={tap} onLongPress={pause} delayLongPress={220} onPressOut={resume} accessibilityRole="button" accessibilityLabel="왼쪽은 이전 장면, 오른쪽은 다음 장면, 길게 누르면 멈춤">
          <Animated.View key={e.id} entering={FadeIn.duration(380)} style={StyleSheet.absoluteFill}>
            {e.photo ? (
              <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
                <RecordPhoto src={e.photo} memory={e.observedKind === 'memory'} strong style={[StyleSheet.absoluteFill, { borderRadius: 0 }]} />
              </Animated.View>
            ) : (
              <View style={[StyleSheet.absoluteFill, st.memoryBg]}>
                <Quote size={64} color={C.lime} />
              </View>
            )}
            <LinearGradient pointerEvents="none" colors={['rgba(20,5,8,0.55)', 'rgba(20,5,8,0)', 'rgba(20,5,8,0)', 'rgba(20,5,8,0.85)']} locations={[0, 0.22, 0.45, 1]} style={StyleSheet.absoluteFill} />

            <View pointerEvents="none" style={[st.text, { bottom: inset.bottom + 24 }]}>
              <GlassFill radius={30} tone="night" />
              <Text style={st.year}>{e.observedYear}</Text>
              <Text style={[T.tag, { color: C.lime, fontSize: 13 }]}>{whenLabel(e)}{place ? '' : ` · ${e.placeName}`}</Text>
              <Text style={st.story}>“{e.story}”</Text>
              <View style={st.who}>
                <Avatar nick={e.authorNick} me={e.mine} size={28} />
                <Text style={[T.meta, { color: 'rgba(251,244,238,0.85)' }]}>{e.mine ? '나' : e.authorNick}{[e.withWhom, e.why].filter(Boolean).length ? ` · ${[e.withWhom, e.why].filter(Boolean).join(' · ')}` : ''}</Text>
              </View>
            </View>
          </Animated.View>
        </Pressable>
      )}

      {reactions}
      {/* 진행 막대 + 머리 */}
      <View style={[st.top, { paddingTop: inset.top + 6 }]} pointerEvents="box-none">
        <View style={st.bars}>
          {(list ?? []).map((_, k) => <Bar key={k} k={k} i={i} p={p} />)}
        </View>
        <View style={st.head}>
          <View style={st.titlePill}><GlassFill radius={16} tone="night" /><Text style={[T.cardTitle, { color: C.cream }]} numberOfLines={1}>{title}</Text></View>
          <View style={{ flex: 1 }} />
          {paused && <Pause size={18} color={C.cream} fill={C.cream} />}
          <Text style={[T.meta, { color: 'rgba(251,244,238,0.8)' }]}>{list ? `${i + 1} / ${list.length}` : ''}</Text>
          <Pressable hitSlop={12} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="닫기" style={st.close}>
            <GlassFill radius={20} tone="night" />
            <X size={20} color={C.cream} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Bar({ k, i, p }: { k: number; i: number; p: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ width: `${(k < i ? 1 : k > i ? 0 : p.value) * 100}%` }));
  return (
    <View style={st.bar}>
      <Animated.View style={[st.barFill, fill]} />
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#14050A' },
  memoryBg: { backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  // 글래스: 사진 위 이야기는 밤 유리 카드에 올린다
  text: { position: 'absolute', left: 14, right: 14, bottom: 0, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, gap: 10, borderRadius: 30, overflow: 'hidden' },
  titlePill: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center', overflow: 'hidden', maxWidth: 220 },
  year: { fontFamily: 'Pretendard-Bold', fontSize: 56, lineHeight: 60, letterSpacing: -2.5, color: C.cream },
  story: { fontFamily: 'Pretendard-SemiBold', fontSize: 22, lineHeight: 32, letterSpacing: -0.5, color: C.cream },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 10, gap: 10 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: R.pill, backgroundColor: 'rgba(251,244,238,0.3)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: C.cream },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
