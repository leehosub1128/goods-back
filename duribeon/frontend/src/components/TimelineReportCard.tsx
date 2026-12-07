// 타임라인 AI 리포트: 지도에 그려진 장면들(필터로 고른 것)을 서버가 시기별로 묶고 AI가 제목·요약·시기별 한 줄을 쓴다.
// 서버는 볼 수 있는 기록만 쓰고, 작성자·사진은 AI에 보내지 않는다. AI가 안 되면 규칙 문장으로 대신하고 그렇다고 밝힌다.
import { router } from 'expo-router';
import { RotateCcw, Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { ApiError, request } from '@/lib/api';
import { C, LAYOUT, R, T } from '@/theme';

export type TimelineReport = {
  recordCount: number;
  placeCount: number;
  peopleCount: number;
  firstYear?: number | null;
  lastYear?: number | null;
  title: string;
  summary: string;
  eras: { label: string; count: number; line: string; places: string[] }[];
  places: { spotId: number; name: string; count: number }[];
  source: 'AI' | 'RULE';
};

type State = { kind: 'loading' } | { kind: 'ok'; report: TimelineReport } | { kind: 'error'; message: string } | { kind: 'not-ready' };

export function TimelineReportCard({ ids, color = C.wine }: { ids: string[]; color?: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);
  const key = ids.join(',');

  // 필터를 이리저리 바꾸는 동안에는 기다렸다가, 멈추면 한 번 요청한다
  useEffect(() => {
    if (!ids.length) return;
    let alive = true;
    setState({ kind: 'loading' });
    const t = setTimeout(() => {
      request<TimelineReport>('/timeline/report', { method: 'POST', body: JSON.stringify({ ids, useAi: true }) })
        .then((report) => { if (alive) setState({ kind: 'ok', report }); })
        .catch((e) => {
          if (!alive) return;
          if (e instanceof ApiError && (e.status === 404 || e.status === 405)) setState({ kind: 'not-ready' });
          else setState({ kind: 'error', message: e instanceof Error ? e.message : '리포트를 만들지 못했어요.' });
        });
    }, 600);
    return () => { alive = false; clearTimeout(t); };
  }, [key, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={st.card} accessibilityLabel="타임라인 AI 리포트">
      <View style={st.head}>
        <View style={[st.icon, { backgroundColor: color }]}><Sparkles size={15} color={C.lime} /></View>
        <Text style={[T.tag, { fontSize: 14, color: C.ink, flex: 1 }]}>AI 리포트</Text>
        {state.kind === 'ok' && (
          <View style={[st.badge, state.report.source === 'AI' ? { backgroundColor: C.lime } : null]}>
            <Text style={[T.tag, { fontSize: 11, color: C.wine }]}>{state.report.source === 'AI' ? 'AI가 정리' : '기본 요약'}</Text>
          </View>
        )}
      </View>

      {!ids.length ? (
        <Text style={T.meta}>지도에 그린 장면이 있으면 여기서 정리해 드려요.</Text>
      ) : state.kind === 'loading' ? (
        <Animated.View entering={FadeIn} style={{ gap: 8 }}>
          <Text style={T.meta}>장면들을 읽고 정리하고 있어요</Text>
          {[0.9, 0.75, 0.82].map((w, i) => <View key={i} style={[st.skeleton, { width: `${w * 100}%` }]} />)}
        </Animated.View>
      ) : state.kind === 'not-ready' ? (
        <Text style={T.meta}>AI 리포트는 서버 준비 중이에요. 곧 여기에서 볼 수 있어요.</Text>
      ) : state.kind === 'error' ? (
        <View style={{ gap: 10 }}>
          <Text style={T.meta}>{state.message}</Text>
          <Pressable onPress={() => setRetry((x) => x + 1)} accessibilityRole="button" style={[st.retry, { borderColor: color }]}>
            <RotateCcw size={14} color={color} /><Text style={[T.tag, { color, fontSize: 13 }]}>다시 만들기</Text>
          </Pressable>
        </View>
      ) : (
        <Animated.View entering={FadeInDown.duration(320)} style={{ gap: 14 }}>
          <View style={{ gap: 6 }}>
            <Text style={[T.display, { fontSize: 22, lineHeight: 30 }]}>{state.report.title}</Text>
            <Text style={[T.body, { color: C.ink, lineHeight: 24 }]}>{state.report.summary}</Text>
          </View>
          <Text style={[T.tag, { color: C.inkSub, fontSize: 12 }]}>
            장면 {state.report.recordCount}개 · 장소 {state.report.placeCount}곳{state.report.peopleCount > 1 ? ` · 이웃 ${state.report.peopleCount}명` : ''}
          </Text>

          {/* 시기별 한 줄 */}
          <View style={{ gap: 10 }}>
            {state.report.eras.map((e) => (
              <View key={e.label} style={st.era}>
                <View style={[st.eraDot, { backgroundColor: color }]} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[T.tag, { color, fontSize: 13 }]}>{e.label} · {e.count}편</Text>
                  <Text style={[T.body, { color: C.ink, fontSize: 15, lineHeight: 22 }]}>{e.line}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* 장면이 많은 장소 */}
          {state.report.places.length > 1 && (
            <View style={{ gap: 8 }}>
              <Text style={[T.tag, { color: C.inkSub, fontSize: 12 }]}>장면이 많은 자리</Text>
              <View style={st.places}>
                {state.report.places.slice(0, 5).map((p) => (
                  <Pressable key={p.spotId} onPress={() => router.push({ pathname: '/lifeline/[id]', params: { id: String(p.spotId), name: p.name } })}
                    accessibilityRole="button" accessibilityLabel={`${p.name}, 장면 ${p.count}개`} style={st.place}>
                    <Text style={[T.tag, { fontSize: 13, color: C.ink }]} numberOfLines={1}>{p.name}</Text>
                    <Text style={[T.tag, { fontSize: 13, color }]}>{p.count}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {state.report.source === 'AI' && <Text style={[T.meta, { fontSize: 12 }]}>남겨진 기록만 읽고 AI가 쓴 요약이에요. 실제와 다를 수 있어요.</Text>}
        </Animated.View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: { marginHorizontal: LAYOUT.side, padding: 18, gap: 14, borderRadius: 24, backgroundColor: '#FBF7F2', borderWidth: 1, borderColor: 'rgba(60,10,16,0.08)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badge: { height: 24, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: C.wineTint, justifyContent: 'center' },
  skeleton: { height: 14, borderRadius: 7, backgroundColor: 'rgba(96,17,26,0.08)' },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1.5 },
  era: { flexDirection: 'row', gap: 10 },
  eraDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.wineTint, maxWidth: '100%' },
});
