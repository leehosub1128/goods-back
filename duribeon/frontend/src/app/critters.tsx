// 동네 생물 도감(캔버스 25): 퀘스트로 만난 친구 8종. 아직 못 만난 친구는 실루엣과 만나는 방법만 보인다.
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Flag } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CritterCard } from '@/components/CritterCard';
import { PillTabs } from '@/components/Page';
import { Backdrop, Glass, RoundButton } from '@/components/ui';
import { CRITTERS, KIND_LABEL, type CritterKind } from '@/data/critters';
import { ALL_QUESTS } from '@/data/quests';
import { useQuests } from '@/lib/quests';
import { C, F, LAYOUT, R, T } from '@/theme';

const SEASON = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];

export default function Critters() {
  const ins = useSafeAreaInsets();
  const { stamps, refresh } = useQuests();
  const [kind, setKind] = useState<'all' | CritterKind>('all');
  const [open, setOpen] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { refresh().catch(() => {}); }, [refresh]));

  const questOf = (id: string) => ALL_QUESTS().find((q) => q.critter === id)!;
  const metAt = (id: string) => stamps[questOf(id)?.id ?? ''];
  const got = CRITTERS.filter((c) => metAt(c.id)).length;
  const list = CRITTERS.filter((c) => kind === 'all' || c.kind === kind);

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <Backdrop photo={require('../../assets/critters/ginkgo.png')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 32, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <RoundButton kind="back" glass />
          <View style={{ flex: 1 }}>
            <Text style={[T.kicker, { fontSize: 12 }]}>모은 친구 {got} / {CRITTERS.length} · {SEASON[new Date().getMonth()]}</Text>
            <Text style={st.h1}>동네 생물 도감</Text>
          </View>
        </View>
        <PillTabs value={kind} onChange={setKind} items={[{ key: 'all', label: '전체' }, { key: 'animal', label: '동물' }, { key: 'small', label: '작은 생물' }, { key: 'plant', label: '식물' }]} />
        <View style={st.grid}>
          {list.map((c) => {
            const has = !!metAt(c.id);
            const q = questOf(c.id);
            return (
              <Pressable key={c.id} style={st.cell} onPress={() => (has ? setOpen(c.id) : router.push('/quest'))} accessibilityRole="button" accessibilityLabel={has ? `${c.name} 자세히 보기` : `아직 못 만난 친구, ${q.title}`}>
                <Glass radius={20} style={st.tile}>
                  <View style={[st.stage, !has && { backgroundColor: 'rgba(96,17,26,0.05)' }]}>
                    <Image source={c.img} style={[st.img, !has && { opacity: 0.16 }]} contentFit="contain" tintColor={has ? undefined : C.wine} />
                    {!has && <Text style={st.q}>?</Text>}
                  </View>
                  <Text style={T.cardTitle}>{has ? c.name : '???'}</Text>
                  <Text style={[T.meta, { fontSize: 11, lineHeight: 15 }]} numberOfLines={1}>{has ? KIND_LABEL[c.kind] : (q.season ? `${q.season} · ` : '') + q.title}</Text>
                </Glass>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => router.push('/quest')} accessibilityRole="button">
          <Glass radius={R.pill} style={st.more}><Flag size={16} color={C.wine} /><Text style={[T.tag, { fontSize: 15, color: C.wine }]}>퀘스트로 친구 만나러 가기</Text></Glass>
        </Pressable>
      </ScrollView>
      <CritterCard id={open} met={open ? metAt(open) : undefined} onClose={() => setOpen(null)} primary={{ label: '퀘스트 보기', onPress: () => { setOpen(null); router.push('/quest'); } }} />
    </View>
  );
}

const st = StyleSheet.create({
  h1: { fontFamily: F.bold, fontSize: 30, lineHeight: 38, letterSpacing: -1.2, color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '48.5%' },
  tile: { padding: 8, paddingBottom: 12, alignItems: 'center', gap: 2 },
  stage: { alignSelf: 'stretch', aspectRatio: 1.25, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  img: { width: '82%', height: '92%' },
  q: { position: 'absolute', fontFamily: F.bold, fontSize: 28, color: 'rgba(96,17,26,0.35)' },
  more: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 },
});
