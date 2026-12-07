// 함께 채우기. 레이아웃은 'UI 리프레시' 아티팩트의 탐험 미션(와인 AI 카드 + 유리 목록),
// 채움 조각은 'UIUX 초안' 아티팩트의 함께 채우기(크림 쟁반 위 라임 체크 / 빈칸 ?)를 따른다.
// 공개된 확정 기록만 센다. 경쟁 없이 함께 채운 정도만 보여 준다.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Sparkles } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Bar, BottomPair, CATEGORY_ICON, GlassCard, IconDot, LimeButton, LimeTag, P, PageBackdrop, PageHeader, SUB, WineCard } from '@/components/Page';
import { account, useSignedIn, type Hint, type Mission } from '@/data/account';
import { publicPlaces, type PlaceMissionProgress } from '@/data/publicPlaces';
import { categoryOf } from '@/data/types';
import { useHere } from '@/lib/location';
import { C, F, LAYOUT } from '@/theme';

const today = () => {
  const d = new Date();
  const season = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'][d.getMonth()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 · ${season}`;
};

export default function Missions() {
  const { zoneId } = useLocalSearchParams<{ zoneId?: string }>();
  useSignedIn();
  const [missions, setMissions] = useState<Mission[]>();
  const [hint, setHint] = useState<Hint>();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const here = useHere();
  const [nearby, setNearby] = useState<PlaceMissionProgress[]>();
  // 위치가 100m쯤 바뀔 때만 다시 부른다(서버가 12시간 캐시하지만 화면 깜빡임을 줄인다).
  const hereKey = here ? `${here.lat.toFixed(3)},${here.lng.toFixed(3)}` : '';

  useFocusEffect(useCallback(() => {
    account.missions(zoneId ? Number(zoneId) : undefined).then(setMissions).catch((e) => setError(e.message));
  }, [zoneId]));

  useFocusEffect(useCallback(() => {
    if (!here) return;
    publicPlaces.missions(here.lat, here.lng).then(setNearby).catch(() => setNearby([]));
  }, [hereKey]));

  const focus = missions?.find((m) => !m.complete) ?? missions?.[0];
  const left = focus?.requirements.filter((r) => r.records < r.target) ?? [];

  const ask = async () => {
    if (!focus) return;
    setAsking(true);
    try {
      setHint(await account.hint(focus.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAsking(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <PageBackdrop />
      <PageHeader kicker={today()} title="함께 채우기" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: 130, gap: 8 }}>
        {focus && (
          <WineCard style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} color={C.lime} />
              <Text style={P.wineKicker}>{hint?.source === 'AI' ? '오늘의 AI 탐험 안내' : '협동 미션 · 경쟁 없음'}</Text>
            </View>
            <Text style={P.wineTitle}>{focus.complete ? '이웃과 함께\n다 채웠어요' : focus.title}</Text>
            <Text style={P.wineBody}>
              {hint?.hint ?? (left.length ? `남은 칸 · ${left.map((r) => `${categoryOf(r.category).label} ${r.target - r.records}곳`).join(', ')}` : '모든 칸이 찼어요. 고마워요!')}
            </Text>

            {/* 채움 조각 */}
            <View style={st.tray}>
              {focus.requirements.map((r) => {
                const done = r.records >= r.target;
                const Icon = CATEGORY_ICON[r.category];
                return (
                  <View key={r.category} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <View style={[st.piece, done ? st.pieceOn : st.pieceOff]}>
                      {done ? <Check size={22} color={C.wine} strokeWidth={2.6} /> : <Icon size={20} color="#6E5F5C" strokeWidth={1.8} />}
                    </View>
                    <Text style={[st.pieceTxt, done && { color: C.ink, fontFamily: F.semibold }]}>{categoryOf(r.category).label}</Text>
                  </View>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={P.wineMeta}>{focus.progress} / {focus.target} 채움</Text>
              {!hint && !focus.complete && <LimeButton label="어디서 찾지?" loading={asking} onPress={ask} />}
            </View>
          </WineCard>
        )}

        {error && <Text style={[P.small, { color: C.danger }]}>{error}</Text>}

        {focus && left.length > 0 && <Text style={P.section}>채울 칸</Text>}
        {focus?.requirements.filter((r) => r.records < r.target).map((r) => {
          const Icon = CATEGORY_ICON[r.category];
          return (
            <GlassCard key={r.category} radius={18} style={st.row}>
              <IconDot><Icon size={19} color={C.wine} strokeWidth={2.1} /></IconDot>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={P.rowTitle}>{categoryOf(r.category).label} 하나 기록하기</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Bar value={r.records / Math.max(1, r.target)} />
                  <Text style={P.small}>{r.records}/{r.target}</Text>
                </View>
              </View>
              <LimeTag label="미션 칸" />
            </GlassCard>
          );
        })}

        {/* 공공데이터(한국관광공사) 장소마다 유형에 맞춘 기록 미션. 완료는 그 자리 60m 안의 내 기록으로 센다. */}
        {!!nearby?.length && <Text style={[P.section, { marginTop: 8 }]}>가까운 장소 미션</Text>}
        {nearby?.map((m) => {
          const photo = m.place.thumbnail || m.place.image;
          const n = m.done.filter(Boolean).length;
          const complete = n === m.steps.length;
          return (
            <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.title}, ${n}/${m.steps.length} 완료`} onPress={() => router.push(`/public/${m.place.contentId}`)}>
              <GlassCard radius={18} style={st.placeRow}>
                {photo ? <Image source={{ uri: photo }} style={st.placeImg} contentFit="cover" /> : <View style={[st.placeImg, { backgroundColor: C.wineTint }]} />}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={P.small}>{m.place.typeLabel}{m.place.distanceM != null ? ` · ${m.place.distanceM < 1000 ? `${m.place.distanceM}m` : `${(m.place.distanceM / 1000).toFixed(1)}km`}` : ''}</Text>
                  <Text style={[P.rowTitle, { fontSize: 14 }]} numberOfLines={2}>{m.title}</Text>
                  <Text style={[P.small, { fontSize: 12 }]} numberOfLines={2}>{m.description}</Text>
                  {!!photo && <Text style={P.small}>사진 · 한국관광공사 (공공누리 제1유형)</Text>}
                  <View style={{ gap: 3, marginTop: 2 }}>
                    {m.steps.map((stp, i) => (
                      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={[st.tick, m.done[i] ? st.tickOn : st.tickOff]}>{m.done[i] && <Check size={10} color={C.wine} strokeWidth={3} />}</View>
                        <Text style={[P.small, { fontSize: 12 }, m.done[i] && { color: C.ink }]}>{stp.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                {complete ? <LimeTag label={m.reward} /> : <Text style={{ fontFamily: F.semibold, fontSize: 12, color: C.wine }}>{n}/{m.steps.length}</Text>}
              </GlassCard>
            </Pressable>
          );
        })}

        {missions && missions.length > 0 && <Text style={[P.section, { marginTop: 8 }]}>함께하는 미션</Text>}
        {missions?.map((m) => (
          <GlassCard key={m.id} radius={18} style={st.row}>
            <IconDot><Sparkles size={19} color={C.wine} strokeWidth={2.1} /></IconDot>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[P.rowTitle, { fontSize: 14 }]} numberOfLines={2}>{m.title}</Text>
              <View style={{ flexDirection: 'row' }}><Bar value={m.progress / Math.max(1, m.target)} /></View>
            </View>
            {m.complete ? <LimeTag label="완성" /> : <Text style={{ fontFamily: F.semibold, fontSize: 12, color: C.wine }}>{m.progress}/{m.target}</Text>}
          </GlassCard>
        ))}
        {missions && !missions.length && <Text style={P.small}>지금 열린 미션이 없어요.</Text>}

        <Text style={[P.small, { fontSize: 12, marginTop: 10 }]}>공개로 남긴 기록이 유형별로 모여요. 장소 사진·소개는 한국관광공사 TourAPI 공공데이터예요. 보상은 배지와 발걸음뿐이고, 뽑기나 유료 아이템은 없어요.</Text>
      </ScrollView>
      <BottomPair primary={{ label: '빈 칸 채우러 가기', onPress: () => router.dismissTo('/map') }} />
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  placeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12 },
  placeImg: { width: 64, height: 64, borderRadius: 12 },
  tick: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tickOn: { borderColor: C.wine, backgroundColor: C.lime },
  tickOff: { borderColor: '#CDBFB4', backgroundColor: 'transparent' },
  tray: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, backgroundColor: C.cream },
  piece: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  pieceOn: { borderColor: C.wine, backgroundColor: C.lime },
  pieceOff: { borderColor: '#CDBFB4', backgroundColor: '#EDE3DA' },
  pieceTxt: { fontFamily: F.medium, fontSize: 12, color: SUB },
});
