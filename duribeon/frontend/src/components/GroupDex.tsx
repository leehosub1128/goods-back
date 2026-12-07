// 커뮤니티 도감: 멤버들이 장면을 남긴 장소를 도감 카드로 모은다. 유형별로 걸러 보고, 카드를 누르면 그 장소의 시간으로.
// 위에는 유형 칸(녹지 3곳 · 건축물 1곳…)과 '누가 많이 모았나'가 아니라 '함께 모은 수'만 보인다(순위 없음).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { DexCard } from '@/components/DexCard';
import { DuriSays } from '@/components/DuriSays';
import { Chip } from '@/components/ui';
import type { GroupRecord } from '@/data/groups';
import { CATEGORIES, type Category } from '@/data/types';
import { C, F, LAYOUT, T } from '@/theme';

export function GroupDex({ records, emptyText = '아직 함께 모은 장소가 없어요' }: { records: GroupRecord[]; emptyText?: string }) {
  const { width } = useWindowDimensions();
  const cardW = (width - LAYOUT.side * 2 - 12) / 2;
  const [cat, setCat] = useState<Category | 'all'>('all');

  // 장소별로 묶기: 대표 유형은 가장 많이 남긴 유형, 사진은 가장 최근 것
  const places = useMemo(() => {
    const m = new Map<string, GroupRecord[]>();
    records.forEach((r) => m.set(r.placeId, [...(m.get(r.placeId) ?? []), r]));
    return [...m.entries()].map(([id, rs]) => {
      const cats = rs.map((r) => r.category).filter(Boolean) as Category[];
      const top = cats.sort((a, b) => cats.filter((x) => x === b).length - cats.filter((x) => x === a).length)[0] ?? 'GREENERY';
      return {
        id, rs, name: rs[0].placeName, category: top,
        photo: [...rs].reverse().find((r) => r.photo)?.photo,
        since: Math.min(...rs.map((r) => r.observedYear)),
        people: new Set(rs.map((r) => r.authorNick)).size,
      };
    }).sort((a, b) => b.rs.length - a.rs.length);
  }, [records]);
  const listed = places.filter((p) => cat === 'all' || p.category === cat);
  const people = new Set(records.map((r) => r.authorNick)).size;

  if (!places.length) return <DuriSays style={{ marginHorizontal: LAYOUT.side }} mode="look" text={emptyText} sub="같이 걸은 자리에서 장면을 남기면 우리 도감에 카드가 생겨요" />;

  return (
    <View style={{ gap: 12 }}>
      <View style={st.summary}>
        <Stat n={places.length} label="모은 장소" />
        <Stat n={records.length} label="장면" />
        <Stat n={people} label="함께한 사람" />
        <Stat n={new Set(places.map((p) => p.category)).size} label={`유형 / ${CATEGORIES.length}`} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: LAYOUT.side, gap: 8 }}>
        <Chip label={`전체 ${places.length}`} selected={cat === 'all'} onPress={() => setCat('all')} />
        {CATEGORIES.map((k) => {
          const n = places.filter((p) => p.category === k.key).length;
          return n ? <Chip key={k.key} label={`${k.label} ${n}`} selected={cat === k.key} onPress={() => setCat(k.key)} /> : null;
        })}
      </ScrollView>
      <View style={st.cards}>
        {listed.map((p, i) => (
          <View key={p.id} style={{ gap: 4 }}>
            <DexCard i={i} width={cardW} onPress={() => router.push({ pathname: '/lifeline/[id]', params: { id: p.id, book: '1', name: p.name } })}
              d={{ id: p.id, no: Number(p.id), name: p.name, category: p.category, photo: p.photo, count: p.rs.length, since: p.since }} />
            <Text style={st.people}>{p.people}명이 남긴 자리</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={[T.stat, { color: C.wine, fontSize: 24 }]}>{n}</Text>
      <Text style={[T.meta, { fontSize: 11 }]}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  summary: { flexDirection: 'row', marginHorizontal: LAYOUT.side, paddingVertical: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.85)' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: LAYOUT.side },
  people: { fontFamily: F.medium, fontSize: 11.5, color: C.inkSub, paddingLeft: 6 },
});
