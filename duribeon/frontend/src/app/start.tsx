// 시작: 처음 온 사람이 '두리번은 이렇게 쓰는 거구나'를 느끼도록 다섯 장면으로 들려준다.
//  0 입체 로고가 조립되듯 등장(누르면 화살표가 한 바퀴) → 1 그 자리의 기억(벤치에 얽힌 한 줄) → 2 사진 한 장과 한 줄로 남기기 → 3 같은 자리에 쌓이는 이웃의 시간 → 4 지도 위에 자라는 발자취
// 옆으로 넘기거나 6초마다 저절로 넘어간다(손대면 멈춤). 장면은 화면에 들어올 때마다 처음부터 움직인다.
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeInUp, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/BrandMark';
import { BrandLogo3D } from '@/components/BrandLogo3D';
import { Button } from '@/components/ui';
import { C, F, LAYOUT, R, T } from '@/theme';

const PARK = require('../../assets/critters/ginkgo.png');
const SHRUB = require('../../assets/critters/dandelion.png');
const AUTUMN = require('../../assets/critters/sparrow.png');
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const AUTO_MS = 6000;

const BEATS = [
  { title: '동네를 새롭게 보다', body: '두리번은 동네에서 마주친 장면을 모아\n그 자리의 시간을 잇는 기록 앱이에요.' },
  { title: '그 자리, 기억나요?', body: '누군가에게는 친구를 기다리던 벤치,\n누군가에게는 매일 지나던 출근길이에요.' },
  { title: '마음에 남은 장면을\n사진 한 장과 한 줄로', body: '걷다가 눈에 들어온 곳에서 찍고,\n그때의 이야기를 한 줄 남겨요.' },
  { title: '같은 자리에\n이웃의 시간이 쌓여요', body: '1994년의 공터, 2012년의 놀이터, 오늘의 산책길.\n한 장소의 시간을 넘겨 볼 수 있어요.' },
  { title: '기록이 모여\n동네의 역사가 돼요', body: '이웃 한 사람 한 사람의 한 줄이 시간 순서로 이어져\n장소마다 시대의 흐름이 돼요. 당신의 장면이 다음 페이지예요.' },
];

export default function Start() {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const [held, setHeld] = useState(false); // 손으로 넘기기 시작하면 저절로 넘기기를 멈춘다
  const last = page === BEATS.length - 1;
  // 장면 그림 높이: 넘기는 영역에서 제목·설명(약 190)을 뺀 만큼. 키 작은 폰에서 설명이 잘리지 않게 실제 영역 높이로 잰다.
  const [area, setArea] = useState(0);
  const stage = Math.max(200, Math.min(440, (area || height * 0.62) - 196));

  const go = (i: number) => { scroller.current?.scrollTo({ x: i * width, animated: true }); setPage(i); };
  useEffect(() => {
    if (held || last) return;
    const t = setTimeout(() => go(page + 1), AUTO_MS);
    return () => clearTimeout(t);
  }, [page, held, last]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <View style={[st.head, { paddingTop: inset.top + 10 }]}>
        {page === 0 ? <View /> : <BrandLogo style={{ width: 92 }} />}
        {!last && <Pressable onPress={() => { setHeld(true); go(BEATS.length - 1); }} hitSlop={12} accessibilityRole="button"><Text style={[T.tag, { color: C.inkSub, fontSize: 14 }]}>건너뛰기</Text></Pressable>}
      </View>

      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScrollBeginDrag={() => setHeld(true)}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))} onLayout={(e) => setArea(e.nativeEvent.layout.height)} style={{ flex: 1 }}>
        {BEATS.map((b, i) => (
          <View key={i} style={{ width, paddingHorizontal: LAYOUT.side, gap: 22 }} accessibilityLabel={`${i + 1}/${BEATS.length}. ${b.title.replace('\n', ' ')}. ${b.body.replace('\n', ' ')}`}>
            <View style={{ height: stage, justifyContent: 'center' }}>
              {page === i && (i === 0 ? <BrandBeat h={stage} w={width - LAYOUT.side * 2} /> : i === 1 ? <BenchBeat h={stage} /> : i === 2 ? <CaptureBeat h={stage} /> : i === 3 ? <LayersBeat h={stage} /> : <HistoryBeat h={stage} w={width - LAYOUT.side * 2} reduce={!!reduce} />)}
            </View>
            {page === i && (
              <Animated.View entering={FadeInDown.duration(420).delay(120).reduceMotion(ReduceMotion.System)} style={{ gap: 10 }}>
                <Text style={[T.display, { fontSize: 28, lineHeight: 36 }]}>{b.title}</Text>
                <Text style={[T.body, { color: C.inkSub }]}>{b.body}</Text>
              </Animated.View>
            )}
          </View>
        ))}
      </ScrollView>

      <View style={[st.foot, { paddingBottom: Math.max(inset.bottom, LAYOUT.bottom) }]}>
        <View style={st.dots} accessibilityRole="adjustable" accessibilityLabel={`${page + 1}번째 장면, 모두 ${BEATS.length}장면`}>
          {BEATS.map((_, i) => (
            <Pressable key={i} onPress={() => { setHeld(true); go(i); }} hitSlop={8} accessibilityLabel={`${i + 1}번째 장면`}>
              <Dot on={i === page} run={i === page && !held && !last && !reduce} />
            </Pressable>
          ))}
        </View>
        <Button label={last ? '내 동네 정하러 가기' : '다음'} onPress={() => (last ? router.push('/onboard-town') : (setHeld(true), go(page + 1)))} />
        <Button tone="ghost" label="이미 계정이 있어요" onPress={() => router.push('/login')} />
      </View>
    </View>
  );
}

/** 현재 장면 점은 길어지고, 저절로 넘어갈 때는 안쪽이 시간만큼 차오른다 */
function Dot({ on, run }: { on: boolean; run: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = 0; if (run) p.value = withTiming(1, { duration: AUTO_MS, easing: Easing.linear }); }, [run, p]);
  const fill = useAnimatedStyle(() => ({ width: `${(run ? p.value : on ? 1 : 0) * 100}%` }));
  return <View style={[st.dot, on && { width: 28 }]}><Animated.View style={[st.dotFill, fill]} /></View>;
}

/** 0. 입체 로고: 글자가 솟고 두리가 톡, 화살표가 돌아 자리 잡은 뒤 천천히 기울며 두리번거린다 */
function BrandBeat({ h, w }: { h: number; w: number }) {
  const size = Math.min(w, (h * 348) / 330, 340);
  return <View style={{ height: h, alignItems: 'center', justifyContent: 'center' }}><BrandLogo3D width={size} /></View>;
}

/** 1. 벤치 사진 위로 그 자리의 한 줄이 떠오른다(예시 장면) */
function BenchBeat({ h }: { h: number }) {
  return (
    <Animated.View entering={FadeIn.duration(500)} style={[st.photoCard, { height: h }]}>
      <Image source={PARK} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={st.shade} />
      <Animated.View entering={FadeInUp.duration(600).delay(700).easing(EASE_OUT).reduceMotion(ReduceMotion.System)} style={st.quote}>
        <Text style={[T.tag, { color: C.lime, fontSize: 13 }]}>2019년의 기억 · 동네 공원</Text>
        <Text style={st.quoteTxt}>“퇴근길에 이 벤치에 앉아{'\n'}노을을 보곤 했어요.”</Text>
      </Animated.View>
      <Text style={st.sample}>예시 장면</Text>
    </Animated.View>
  );
}

/** 2. 사진 한 장이 찍히고, 한 줄이 한 글자씩 써진다 */
function CaptureBeat({ h }: { h: number }) {
  const line = '아이랑 처음 자전거 탄 길';
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x >= line.length ? x : x + 1)), 90);
    return () => clearInterval(t);
  }, []);
  return (
    <View style={{ height: h, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View entering={ZoomIn.duration(420).easing(EASE_OUT).reduceMotion(ReduceMotion.System)} style={[st.snap, { height: h * 0.92 }]}>
        <Image source={SHRUB} style={{ flex: 1, borderRadius: 18 }} contentFit="cover" />
        <View style={st.lineBox}>
          <Text style={[T.tag, { color: C.inkSub, fontSize: 12 }]}>한 줄</Text>
          <Text style={[T.cardTitle, { fontSize: 17, color: C.ink }]}>{line.slice(0, n)}<Text style={{ color: C.wine }}>{n < line.length ? '|' : ''}</Text></Text>
        </View>
      </Animated.View>
    </View>
  );
}

/** 3. 같은 자리의 세 시기가 겹겹이 펼쳐진다 */
function LayersBeat({ h }: { h: number }) {
  const cards = [
    { year: '1994', note: '공원이 생기기 전 공터에서 고무줄을 했어요', img: AUTUMN, x: -34, r: '-7deg' },
    { year: '2012', note: '아이와 그네를 타던 놀이터', img: SHRUB, x: 0, r: '0deg' },
    { year: '2026', note: '점심마다 커피 들고 한 바퀴', img: PARK, x: 34, r: '6deg' },
  ];
  return (
    <View style={{ height: h, alignItems: 'center', justifyContent: 'center' }}>
      {cards.map((c, i) => (
        <Animated.View key={c.year} entering={FadeInDown.duration(520).delay(200 + i * 380).easing(EASE_OUT).reduceMotion(ReduceMotion.System)}
          style={[st.layer, { height: h * 0.78, transform: [{ translateX: c.x }, { translateY: (i - 1) * 14 }, { rotate: c.r }], zIndex: i }]}>
          <Image source={c.img} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={st.shade} />
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16, gap: 4 }}>
            <Text style={st.layerYear}>{c.year}</Text>
            <Text style={[T.tag, { color: '#fff', fontSize: 13 }]} numberOfLines={2}>{c.note}</Text>
          </View>
        </Animated.View>
      ))}
      <Text style={[st.sample, { color: C.inkSub, right: 0, bottom: 0 }]}>예시 장면</Text>
    </View>
  );
}

/** 4. 동네 골목 위로 장소 점이 하나씩 내려앉고 발자취 선이 이어진다(홈·타임라인 지도와 같은 그래프 모양) */
/** 4장면: 이웃들의 기록 카드가 해 순서대로 시간의 줄기에 내려앉고, 줄기가 아래로 자라며 1994에서 지금까지 이어진다 */
const HISTORY = [
  { y: 1994, line: '공터에서 해 질 때까지 고무줄', who: '이웃 A', photo: SHRUB },
  { y: 2005, line: '폭포 앞 첫 데이트', who: '이웃 B', photo: PARK },
  { y: 2012, line: '새로 생긴 놀이터 미끄럼틀', who: '이웃 C', photo: AUTUMN },
  { y: 2019, line: '단풍길로 걷던 출근길', who: '이웃 D', photo: AUTUMN },
  { y: 2026, line: '오늘, 아이와 같은 자리에서', who: '나', photo: PARK },
];
function HistoryBeat({ h, w, reduce }: { h: number; w: number; reduce: boolean }) {
  const step = 460;
  const top = 18, rowH = (h - 60) / HISTORY.length;
  const axisX = w * 0.5;
  const grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) grow.value = withTiming(1, { duration: HISTORY.length * step, easing: Easing.inOut(Easing.cubic) }); }, [reduce, grow]);
  const stem = useAnimatedStyle(() => ({ height: (h - 60) * grow.value }));
  return (
    <View style={[st.histBox, { height: h }]}>
      {/* 시간의 줄기: 와인에서 라임으로(오래된 시간 → 지금) */}
      <View style={[st.stemTrack, { left: axisX - 2, top, height: h - 60 }]} />
      <Animated.View style={[st.stemFill, { left: axisX - 2, top }, stem]} />
      {HISTORY.map((r, i) => {
        const y = top + rowH * i + rowH / 2;
        const right = i % 2 === 0;
        return (
          <View key={r.y} pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View entering={ZoomIn.delay(i * step + 120).springify().damping(10).stiffness(220).reduceMotion(ReduceMotion.System)}
              style={[st.yearDot, { left: axisX - 7, top: y - 7 }, i === HISTORY.length - 1 && { backgroundColor: C.lime, borderColor: C.wine }]} />
            <Animated.Text entering={FadeIn.delay(i * step + 160).reduceMotion(ReduceMotion.System)}
              style={[st.year, right ? { right: w - axisX + 14, textAlign: 'right' } : { left: axisX + 14 }, { top: y - 11 }]}>{r.y}</Animated.Text>
            <Animated.View entering={(right ? FadeInDown : FadeInUp).delay(i * step + 220).duration(420).easing(EASE_OUT).reduceMotion(ReduceMotion.System)}
              style={[st.histCard, { top: y - 26, transform: [{ rotate: right ? '1.5deg' : '-1.5deg' }] }, right ? { left: axisX + 14 + 0 } : { right: w - axisX + 14 }, { width: axisX - 26 }, i === HISTORY.length - 1 && { borderColor: C.lime, borderWidth: 2 }]}>
              <Image source={r.photo} style={st.histThumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={st.histLine} numberOfLines={2}>{r.line}</Text>
                <Text style={st.histWho} numberOfLines={1}>{r.who}</Text>
              </View>
            </Animated.View>
          </View>
        );
      })}
      <Animated.View entering={FadeInUp.delay(HISTORY.length * step + 200).duration(480).reduceMotion(ReduceMotion.System)} style={st.histTag}>
        <Text style={[T.tag, { color: C.wine, fontSize: 12.5 }]}>노적봉공원의 역사 · 이웃 5명 · 32년</Text>
      </Animated.View>
    </View>
  );
}

function Edge({ a, b, delay, reduce }: { a: readonly [number, number]; b: readonly [number, number]; delay: number; reduce: boolean }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const s = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) s.value = withDelay(delay, withTiming(1, { duration: 480, easing: EASE_OUT })); }, [delay, reduce, s]);
  // 선은 a에서 b로 뻗는다: 왼쪽 끝을 a에 두고 길이를 늘린다
  const grow = useAnimatedStyle(() => ({ width: len * s.value }));
  return (
    <View style={{ position: 'absolute', left: a[0], top: a[1] - 1, width: len, height: 2, transform: [{ translateX: -len / 2 }, { rotate: `${angle}rad` }, { translateX: len / 2 }] }}>
      <Animated.View style={[{ height: 2, backgroundColor: C.wine, opacity: 0.55, borderRadius: 1 }, grow]} />
    </View>
  );
}

const st = StyleSheet.create({
  histBox: { borderRadius: 28, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  stemTrack: { position: 'absolute', width: 4, borderRadius: 2, backgroundColor: 'rgba(96,17,26,0.1)' },
  stemFill: { position: 'absolute', width: 4, borderRadius: 2, backgroundColor: C.wine },
  yearDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: C.wine, borderWidth: 2.5, borderColor: '#fff' },
  year: { position: 'absolute', fontFamily: F.bold, fontSize: 17, letterSpacing: -0.5, color: C.wine },
  histCard: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 7, padding: 5, paddingRight: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: '0 6px 14px rgba(60,10,16,0.10)' } as object,
  histThumb: { width: 40, height: 40, borderRadius: 9 },
  histLine: { fontFamily: F.semibold, fontSize: 11.5, lineHeight: 15, color: C.ink },
  histWho: { fontFamily: F.medium, fontSize: 10, color: C.inkSub, marginTop: 1 },
  histTag: { position: 'absolute', alignSelf: 'center', bottom: 12, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(197,230,74,0.9)', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: LAYOUT.side, paddingBottom: 8 },
  foot: { paddingHorizontal: LAYOUT.side, gap: 8, paddingTop: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(96,17,26,0.18)', overflow: 'hidden' },
  dotFill: { height: 8, borderRadius: 4, backgroundColor: C.wine },
  photoCard: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#ddd' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(30,6,10,0.28)' },
  quote: { position: 'absolute', left: 20, right: 20, bottom: 24, gap: 8 },
  quoteTxt: { fontFamily: F.bold, fontSize: 24, lineHeight: 33, letterSpacing: -0.6, color: '#fff' },
  sample: { position: 'absolute', right: 14, top: 12, fontFamily: F.semibold, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  snap: { width: '86%', padding: 10, gap: 10, borderRadius: 26, borderCurve: 'continuous', backgroundColor: C.surface, boxShadow: '0 14px 30px rgba(60,10,16,0.16)' } as object,
  lineBox: { paddingHorizontal: 8, paddingBottom: 6, gap: 2, minHeight: 50 },
  layer: { position: 'absolute', width: '62%', borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#ccc', borderWidth: 3, borderColor: '#fff', boxShadow: '0 12px 26px rgba(60,10,16,0.18)' } as object,
  layerYear: { fontFamily: F.bold, fontSize: 30, lineHeight: 34, letterSpacing: -1, color: '#fff' },
  mapBox: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#EFE6DA' },
  road: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.85)' },
  node: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: C.wine, borderWidth: 3, borderColor: '#fff', boxShadow: '0 4px 10px rgba(60,10,16,0.25)' } as object,
  you: { position: 'absolute', height: 26, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: C.lime, justifyContent: 'center' },
});
