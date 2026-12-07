// 자동 공유 카드 '모먼트'(레퍼런스: 사진 폴라로이드가 점선 길을 따라 핀으로 꽂히고 아래에 인용문이 떠오르는 카드).
// 한 장소(placeId) 또는 한 해(year)의 기록으로 공유 카드를 자동으로 만든다:
// 점선 발자취가 그려지고 → 폴라로이드가 시간 순서로 하나씩 내려와 핀에 꽂히고 → 장소 이름과 대표 한 줄이 떠오른다.
// '공유하기'는 휴대폰 공유창으로 장소·시기·대표 한 줄을 보낸다.
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { RotateCcw, Share2, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { DuriLoading } from '@/components/DuriSays';
import { Avatar, GlassFill } from '@/components/ui';
import { neighborhoodRecords, repo, type TimelineEntry } from '@/data/repo';
import { C, F, LAYOUT, R, T } from '@/theme';

const APath = Animated.createAnimatedComponent(Path);
const PIN = ['#C0392B', '#E0A800', '#60111A', '#2F6B4F'];

export default function Moment() {
  const { placeId, year, source } = useLocalSearchParams<{ placeId?: string; year?: string; source?: 'town' | 'me' }>();
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [list, setList] = useState<TimelineEntry[]>();
  const [run, setRun] = useState(0);

  useEffect(() => {
    const load = placeId
      ? repo.placeTimeline(placeId).then((d) => { setTitle(d.place?.name ?? '이 자리'); return d.entries; })
      : (source === 'me' ? repo.myTimeline() : neighborhoodRecords().then((d) => d.records)).then((es) => { setTitle(`${year}년의 동네`); return es.filter((e) => String(e.observedYear) === year); });
    load.then(setList).catch(() => setList([]));
  }, [placeId, year, source]);

  // 사진 있는 장면을 시간 순으로 최대 4장
  const picks = useMemo(() => (list ?? []).filter((e) => e.photo).slice(0, 4), [list]);
  const quote = useMemo(() => [...(list ?? [])].sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0) || b.story.length - a.story.length)[0], [list]);
  const years = (list ?? []).map((e) => e.observedYear);
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? `${years[0]}` : `${Math.min(...years)}–${Math.max(...years)}`) : '';
  const people = new Set((list ?? []).map((e) => e.authorNick)).size;

  // 카드 자리: 지그재그로 내려가며 살짝씩 기울인다
  const CW = width * 0.4;
  const slots = [
    { x: width * 0.52, y: 30, r: 6 }, { x: width * 0.08, y: 120, r: -7 },
    { x: width * 0.5, y: 250, r: 4 }, { x: width * 0.12, y: 350, r: -4 },
  ];
  const pathD = `M ${width * 0.55} -10 C ${width * 0.2} 80, ${width * 0.75} 160, ${width * 0.45} 260 S ${width * 0.2} 380, ${width * 0.5} 520`;
  const dash = useSharedValue(900);
  useEffect(() => { dash.value = 900; dash.value = withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System }); }, [dash, run, list]);
  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: dash.value }));

  const share = () => Share.share({
    message: `두리번 · ${title}${span ? ` (${span})` : ''}\n${quote ? `“${quote.story}” — ${quote.authorNick}` : ''}\n이웃 ${people}명이 남긴 ${list?.length ?? 0}개의 장면을 두리번에서 넘겨 보세요.`,
  });

  if (!list) return <View style={{ flex: 1, backgroundColor: '#F4F1EE', justifyContent: 'center' }}><DuriLoading text="공유 카드를 만들고 있어요" /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F1EE' }}>
      <View style={[st.top, { paddingTop: ins.top + 6 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="닫기" style={st.round}><GlassFill radius={22} /><X size={20} color={C.ink} /></Pressable>
        <Pressable onPress={() => setRun((r) => r + 1)} accessibilityRole="button" accessibilityLabel="다시 재생" style={st.round}><GlassFill radius={22} /><RotateCcw size={18} color={C.ink} /></Pressable>
      </View>

      {/* 카드 판: 점선 발자취 + 핀으로 꽂힌 폴라로이드 */}
      <View key={run} style={{ height: 520, marginTop: ins.top + 40 }}>
        <Svg width={width} height={520} style={StyleSheet.absoluteFill}>
          <APath d={pathD} stroke={C.wine} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="6 7" fill="none" animatedProps={pathProps} />
        </Svg>
        {picks.map((e, i) => {
          const s = slots[i];
          return (
            <Animated.View key={e.id} entering={ZoomIn.delay(500 + i * 420).springify().damping(11).stiffness(160).reduceMotion(ReduceMotion.System)}
              style={[st.polaroid, { left: s.x, top: s.y, width: CW, transform: [{ rotate: `${s.r}deg` }] }]}>
              <Image source={e.photo!} style={{ width: CW - 12, height: CW - 12, borderRadius: 4 }} contentFit="cover" />
              <View style={st.capRow}>
                <Avatar nick={e.authorNick} me={e.mine} size={18} />
                <Text style={st.cap} numberOfLines={1}>{e.observedYear} · {e.story}</Text>
              </View>
              <Animated.View entering={ZoomIn.delay(820 + i * 420).springify().damping(8).reduceMotion(ReduceMotion.System)} style={[st.pin, { backgroundColor: PIN[i % PIN.length] }]} />
            </Animated.View>
          );
        })}
        {picks.length === 0 && <Text style={[T.meta, { textAlign: 'center', marginTop: 200 }]}>사진이 있는 장면이 모이면 카드가 채워져요</Text>}
      </View>

      {/* 인용문 */}
      <Animated.View entering={FadeInUp.delay(600 + picks.length * 420).duration(600).reduceMotion(ReduceMotion.System)} style={st.quoteBox}>
        <Text style={st.place}>{title}</Text>
        {quote && <Text style={st.quote}>“{quote.story}”</Text>}
        <Text style={st.sign}>{quote ? `— ${quote.authorNick}${people > 1 ? ` 외 ${people - 1}명` : ''}` : ''}{span ? ` · ${span}` : ''}</Text>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(900 + picks.length * 420)} style={[st.bottom, { paddingBottom: Math.max(ins.bottom, 16) + 10 }]}>
        <Pressable onPress={share} accessibilityRole="button" style={st.share}>
          <Share2 size={18} color="#fff" /><Text style={[T.button, { color: '#fff' }]}>이 이야기 공유하기</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', left: LAYOUT.side - 4, right: LAYOUT.side - 4, zIndex: 5, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  polaroid: { position: 'absolute', padding: 6, paddingBottom: 8, borderRadius: 8, backgroundColor: '#fff', gap: 6, boxShadow: '0 12px 24px rgba(40,20,20,0.16)' } as object,
  capRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 2 },
  cap: { flex: 1, fontFamily: F.semibold, fontSize: 10.5, color: C.ink },
  pin: { position: 'absolute', top: -7, left: '46%', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: 'rgba(255,255,255,0.8)', boxShadow: '0 3px 4px rgba(0,0,0,0.25)' } as object,
  quoteBox: { alignItems: 'center', gap: 6, paddingHorizontal: LAYOUT.side + 10, marginTop: 4 },
  place: { fontFamily: F.bold, fontSize: 17, color: C.wine },
  quote: { fontFamily: F.semibold, fontSize: 16, lineHeight: 23, color: C.ink, textAlign: 'center' },
  sign: { fontFamily: F.medium, fontSize: 12.5, color: C.inkSub },
  bottom: { position: 'absolute', left: LAYOUT.side, right: LAYOUT.side, bottom: 0 },
  share: { height: 54, borderRadius: R.pill, backgroundColor: C.wine, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
