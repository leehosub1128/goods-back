// 우리 동네(기획 5·7): 장소별 기록을 동네 단위로 둘러보고, 공개 기록이 지역 자료가 되는 것을 보여 준다. 순위는 두지 않는다.
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Flag, MapPin, Sparkles, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Pin } from '@/components/Pin';
import { ProfileButton } from '@/components/ProfileButton';
import { Card, TabHeader } from '@/components/ui';
import { repo, type Mission } from '@/data/repo';
import { usePrefs } from '@/lib/prefs';
import { categoryOf } from '@/data/types';
import { C, LAYOUT, R, T, no } from '@/theme';

type Towns = Awaited<ReturnType<typeof repo.town>>;

export default function TownScreen() {
  const [towns, setTowns] = useState<Towns>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [error, setError] = useState<string>();
  useFocusEffect(useCallback(() => {
    repo.town().then(setTowns).catch((e) => setError(e.message));
    repo.missionsAll().then(setMissions).catch(() => {});
  }, []));
  const t = towns[0];
  const home = usePrefs((s) => s.home);
  const homeCount = usePrefs((s) => s.homes.length);
  useFocusEffect(useCallback(() => { usePrefs.getState().load(); }, []));

  return (
    <ScrollView style={{ backgroundColor: C.cream }} contentContainerStyle={{ paddingBottom: 140, gap: 16 }}>
      <TabHeader kicker={t?.dong ?? '우리 동네'} title={'흩어진 기억을\n한 동네에 모아요'} right={<ProfileButton />} />
      {/* 동네에서 할 수 있는 것: 친구방 · 함께 채우기 · 추천 코스 */}
      <Card style={{ marginHorizontal: LAYOUT.side, paddingVertical: 4, gap: 0 }}>
        {GO.map((g, i) => (
          <Pressable key={g.to} onPress={() => router.push(g.to)} accessibilityRole="button" accessibilityLabel={g.title} style={[st.go, i > 0 && st.goLine]}>
            <View style={st.goIcon}><g.Icon size={20} color={C.wine} /></View>
            <View style={{ flex: 1 }}>
              <Text style={T.cardTitle}>{g.title}</Text>
              <Text style={T.meta}>{g.body}</Text>
            </View>
            <ChevronRight size={20} color={C.inkSub} />
          </Pressable>
        ))}
      </Card>
      <Pressable onPress={() => router.push('/neighborhood')} accessibilityRole="button" accessibilityLabel="내 동네 보기">
        <Card style={{ marginHorizontal: LAYOUT.side, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.wine }}>
          <MapPin size={22} color={C.lime} />
          <View style={{ flex: 1 }}>
            <Text style={[T.cardTitle, { color: '#fff' }]}>{home ? `내 동네 · ${home.dong}${homeCount > 1 ? ` 외 ${homeCount - 1}곳` : ''}` : '내 동네 등록하기'}</Text>
            <Text style={[T.meta, { color: 'rgba(255,255,255,0.75)' }]}>{home ? '동네 정보와 내 기록, 타임라인을 봐요' : '지금 있는 곳을 내 동네로 정해요'}</Text>
          </View>
          <ChevronRight size={20} color="#fff" />
        </Card>
      </Pressable>
      {error && <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>}
      {towns.map((z) => (
        <View key={z.id} style={{ gap: 12 }}>
          <Card style={{ marginHorizontal: LAYOUT.side, gap: 12 }}>
            <View style={{ flexDirection: 'row' }}>
              <Stat value={z.recordCount} label="공개 기록" />
              <Stat value={z.places.length} label="장소" />
              <Stat value={z.counts.length} label="유형" />
            </View>
            {z.counts.length > 0 && (
              <View style={{ gap: 6 }}>
                {z.counts.map((c) => (
                  <View key={c.category} style={st.bar}>
                    <Text style={[T.tag, { width: 86 }]}>{categoryOf(c.category).label}</Text>
                    <View style={st.track}><View style={[st.fill, { width: `${(c.records / Math.max(...z.counts.map((x) => x.records))) * 100}%` }]} /></View>
                    <Text style={[T.tag, { color: C.wine, width: 28, textAlign: 'right' }]}>{c.records}</Text>
                  </View>
                ))}
              </View>
            )}
            <Text style={T.meta}>{z.recordCount ? `공개 기록 ${z.recordCount}건은 지역 탐방·교육·전시에 쓰일 수 있는 동네 자료가 돼요.` : z.message ?? '아직 기록이 적은 곳이에요.'}</Text>
          </Card>

          {missions.filter((m) => m.zone_id === z.id).map((m) => (
            <Card key={m.id} style={{ marginHorizontal: LAYOUT.side, gap: 8 }}>
              <Text style={T.kicker}>함께 채우기</Text>
              <Text style={T.cardTitle}>{m.title}</Text>
              <View style={st.track}><View style={[st.fill, { width: `${(m.progress / Math.max(1, m.target)) * 100}%` }]} /></View>
              <Text style={T.meta}>{m.complete ? '이웃과 함께 다 채웠어요' : `${m.progress} / ${m.target} 채웠어요`}</Text>
            </Card>
          ))}

          <View style={{ paddingHorizontal: LAYOUT.side, gap: 10 }}>
            <Text style={T.section}>이웃이 본 장소</Text>
            {z.places.map((p) => (
              <Pressable key={p.id} onPress={() => router.push(`/place/${p.id}`)} accessibilityRole="button">
                <Card style={st.row}>
                  <Pin count={p.recordCount} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={T.cardTitle}>{p.name}</Text>
                    <Text style={T.meta}>{no(p.no)} · 핀 1개 · 기록 {p.recordCount}건</Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function Stat({ value, label }: { value?: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={[T.stat, { color: C.wine }]}>{value?.toLocaleString() ?? '–'}</Text>
      <Text style={T.meta}>{label}</Text>
    </View>
  );
}

const GO = [
  { to: '/groups', Icon: Users, title: '친구방', body: '방을 만들거나 초대 코드로 참여해요' },
  { to: '/missions', Icon: Flag, title: '함께 채우기', body: '이웃과 함께 동네 빈칸을 채워요' },
  { to: '/course', Icon: Sparkles, title: '추천 코스', body: '내 기록으로 동네 산책 코스를 받아요' },
] as const;

const st = StyleSheet.create({
  go: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  goLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  goIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.wineTint, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.lime },
});
