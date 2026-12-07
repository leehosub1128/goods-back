// 동네 퀘스트: 미션을 깨고 동네 친구를 모은다. 진행 중 / 계절 한정 / 완료를 한 줄짜리 목록으로(QuestRow), 다 채우면 '받기' → 새 친구 등장.
// 장소 단계와 보상 설명은 눌러서 여는 상세 화면에서 본다.
// 스페셜 퀘스트는 안산의 실제 장소를 차례로 걷는다. 보상은 친구·도장·발걸음뿐이고 뽑기·유료 아이템·순위는 없다.
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Footprints, Leaf } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriSays } from '@/components/DuriSays';
import { QuestRow } from '@/components/QuestRow';
import { CritterCard } from '@/components/CritterCard';
import { PillTabs } from '@/components/Page';
import { RoundButton } from '@/components/ui';
import { CRITTERS, critterById } from '@/data/critters';
import { ALL_QUESTS, FIELD, SEASONAL, SPECIAL, isDone, progressOf, type Quest } from '@/data/quests';
import { usePieces } from '@/lib/pieces';
import { useQuests } from '@/lib/quests';
import { C, F, LAYOUT, R, T } from '@/theme';

type Tab = 'doing' | 'season' | 'done';

export default function QuestScreen() {
  const ins = useSafeAreaInsets();
  const { state, stamps, refresh, claim } = useQuests();
  const pieces = usePieces((s) => Object.keys(s.got).length);
  const [tab, setTab] = useState<Tab>('doing');
  const [reward, setReward] = useState<{ id: string; points: number } | null>(null);
  useFocusEffect(useCallback(() => {
    refresh().catch(() => {});
    usePieces.getState().load();
  }, [refresh]));

  const view = (q: Quest) => {
    const locked = q.open ? !q.open() : false;
    const n = locked ? 0 : progressOf(q, state);
    const claimed = !!stamps[q.id];
    return { q, n, locked, claimed, ready: !claimed && !locked && isDone(q, state) };
  };
  const doing = [...FIELD, ...SPECIAL].map(view).filter((v) => !v.claimed);
  const season = SEASONAL.map(view).filter((v) => !v.claimed);
  const done = ALL_QUESTS().map(view).filter((v) => v.claimed);
  const list = tab === 'doing' ? doing : tab === 'season' ? season : done;
  const points = state.total * 40 + pieces * 10 + ALL_QUESTS().filter((q) => stamps[q.id]).reduce((n, q) => n + q.points, 0);
  const friends = CRITTERS.filter((c) => ALL_QUESTS().some((q) => q.critter === c.id && stamps[q.id])).length;

  const onClaim = async (q: Quest) => {
    await claim(q.id);
    if (q.critter) setReward({ id: q.critter, points: q.points });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 40, gap: 14 }}>
        <View style={st.head}>
          <RoundButton kind="back" />
          <Text style={[st.h1, { flex: 1 }]}>동네 퀘스트</Text>
          <View style={st.points} accessibilityLabel={`발걸음 ${points}`}>
            <Footprints size={14} color={C.wine} />
            <Text style={[T.tag, { fontSize: 13, color: C.ink, fontVariant: ['tabular-nums'] }]}>{points.toLocaleString()}</Text>
          </View>
        </View>

        <PillTabs value={tab} onChange={setTab} items={[{ key: 'doing', label: `진행 중 ${doing.length}` }, { key: 'season', label: '계절 한정' }, { key: 'done', label: `완료 ${done.length}` }]} />

        {list.length === 0 ? (
          <DuriSays vertical mode={tab === 'done' ? 'look' : 'sleep'} size={80} style={{ marginTop: 16 }} text={tab === 'done' ? '아직 받은 보상이 없어요' : '지금은 열린 퀘스트가 없어요'} sub={tab === 'done' ? '진행 중인 퀘스트를 채우면 새 친구가 와요' : '계절이 바뀌면 새 퀘스트가 열려요'} />
        ) : (
          <Animated.View key={tab} entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)} style={st.list}>
            {[...list].sort((a, b) => Number(b.ready) - Number(a.ready)).map(({ q, n, locked, claimed, ready }, i) => (
              <QuestRow key={q.id} first={i === 0} title={q.title} season={q.season} n={n} total={q.steps.length} points={q.points}
                img={q.critter ? critterById(q.critter).img : undefined} ready={ready} claimed={claimed} locked={locked}
                onPress={() => router.push({ pathname: '/quest/[id]', params: { id: q.id } })} onClaim={() => onClaim(q)} />
            ))}
          </Animated.View>
        )}

        <Pressable onPress={() => router.push('/critters')} accessibilityRole="button" style={st.link}>
          <Leaf size={16} color={C.wine} />
          <Text style={[T.tag, { fontSize: 14, color: C.ink, flex: 1 }]}>동네 생물 도감</Text>
          <Text style={[T.tag, { fontSize: 13, color: C.inkSub, fontVariant: ['tabular-nums'] }]}>{friends} / {CRITTERS.length}</Text>
          <ChevronRight size={16} color={C.inkMute} />
        </Pressable>
      </ScrollView>

      <CritterCard id={reward?.id ?? null} reward={reward?.points} onClose={() => setReward(null)} primary={{ label: '도감에서 보기', onPress: () => { setReward(null); router.push('/critters'); } }} />
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  h1: { fontFamily: F.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.8, color: C.ink },
  points: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 11, borderRadius: R.pill, backgroundColor: C.wineTint },
  list: { borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.wineTint },
});
