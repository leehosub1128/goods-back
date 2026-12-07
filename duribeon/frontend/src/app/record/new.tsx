import { KeyboardScreen } from '@/components/KeyboardScreen';
import { AudiencePicker, useStoryAudience } from '@/components/StoryAudience';
// 기록 남기기(기획 4): 한 화면에 한 질문씩, 어디 → 언제 → 사진 → 이야기 → 확인 순서로 넘긴다.
// 위쪽 요약 줄에 지금까지 고른 것이 쌓여 한눈에 보이고, 누르면 그 단계로 돌아간다.
// 저장 로직(초안 업로드·장소 연결·AI 추천·확정)은 그대로다.
import { Image } from 'expo-image';
import { pickRecordMedia } from '@/lib/pickRecordMedia';
import { videoUploadLabel } from '@/lib/uploadVideo';
import { ClipView } from '@/components/ClipPlayer';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, Clock, ImagePlus, MapPin, Minus, PenLine, Plus, Sparkles, Sun, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft, ReduceMotion } from 'react-native-reanimated';

import { Pin } from '@/components/Pin';
import { BottomBar, Button, Chip, NavBar } from '@/components/ui';
import { account, type Card as Draft } from '@/data/account';
import { repo } from '@/data/repo';
import { WITH_WHOM, type Category, type ObservedKind, type PlaceSummary } from '@/data/types';
import { KindPicker } from '@/components/KindPicker';
import { useRecordKinds, type Kinds } from '@/lib/recordKinds';
import { currentSpot } from '@/lib/location';
import { useMyPlaces } from '@/lib/myPlaces';
import type { Here } from '@/lib/location';
import { C, EASE, LAYOUT, R, T } from '@/theme';

const NOW = new Date().getFullYear();
type Step = 'place' | 'when' | 'photo' | 'story' | 'check';
const STEPS: { key: Step; label: string }[] = [
  { key: 'place', label: '어디' },
  { key: 'when', label: '언제' },
  { key: 'photo', label: '사진' },
  { key: 'story', label: '이야기' },
  { key: 'check', label: '확인' },
];

export default function NewRecord() {
  const { placeId } = useLocalSearchParams<{ placeId?: string }>();
  const [here, setHere] = useState<Here | null>(null);
  const [zones, setZones] = useState<{ id: number; name: string }[]>([]);
  const [zoneId, setZoneId] = useState<number>();
  const [name, setName] = useState('');
  const [registering, setRegistering] = useState(false);
  const [createdId, setCreatedId] = useState<string>();
  const [suggestion, setSuggestion] = useState<string>();
  const cached = useRef<Draft | null>(null);
  const mounted = useRef(true);
  const working = useRef(false);
  function discardDraft() {
    const old = cached.current;
    cached.current = null;
    if (old) void account.discardDraft(old.id).catch(() => {});
  }
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; discardDraft(); };
  }, []);

  const [step, setStep] = useState<Step>(placeId ? 'when' : 'place');
  const [spots, setSpots] = useState<PlaceSummary[]>([]);
  const [spotId, setSpotId] = useState<string | undefined>(placeId);
  const [video, setVideo] = useState(false);
  const [percent, setPercent] = useState(0);
  const [photo, setPhoto] = useState<string>();
  const [kinds, setKinds] = useState<Kinds>({ kinds: [], tags: [] });
  const category: Category | undefined = kinds.kinds[0];
  const setCategory = (c: Category) => setKinds((k) => (k.kinds.length ? k : { ...k, kinds: [c] }));
  const [kind, setKind] = useState<ObservedKind>();
  const [year, setYear] = useState(NOW - 20);
  const [story, setStory] = useState('');
  const [withWhom, setWithWhom] = useState<string>();

  const audience = useStoryAudience();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    (async () => {
      try {
        if (placeId) {
          const p = await repo.place(placeId);
          if (p) setSpots([p]);
          return;
        }
        const here = await currentSpot();
        if (!here) { setError('위치를 켜야 가까운 장소에 기록을 이을 수 있어요.'); return; }
        setHere(here);
        const [near, available, zone] = await Promise.all([repo.nearestSpots(here, 4), repo.zones(), repo.zoneFor(here)]);
        setZones(available);
        setZoneId(zone ?? available[0]?.id);
        setSpots(near);
        setSpotId((s) => s ?? (near[0]?.distanceM != null && near[0].distanceM <= 30 ? near[0].id : undefined));
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [placeId]);

  async function pick(mode: 'photo' | 'video' | 'album') {
    try {
      const media = await pickRecordMedia(mode);
      if (!media) return;
      discardDraft(); setSuggestion(undefined); setStep('story');
      setError(undefined);
      setVideo(media.video);
      setPhoto(media.uri);
    } catch (e) { setError((e as Error).message); }
  }

  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setSaving(true);
    setError(undefined);
    try { await action(); }
    catch (e) { if (mounted.current) setError((e as Error).message); }
    finally { working.current = false; if (mounted.current) setSaving(false); }
  }

  /** 새 장소 만들기를 연다. 장소 화면에서 들어왔으면 위치·구역을 이때 받는다. */
  const openRegister = () => run(async () => {
    setRegistering(true);
    if (!here) {
      const at = await currentSpot();
      if (!at) throw new Error('위치를 켜야 지금 서 있는 곳에 새 장소를 만들 수 있어요.');
      setHere(at);
    }
    if (!zones.length) {
      const available = await repo.zones();
      setZones(available);
      setZoneId((z) => z ?? available[0]?.id);
    }
  });

  const register = () => run(async () => {
    if (!name.trim()) throw new Error('장소 이름을 적어 주세요.');
    const at = here ?? (await currentSpot());
    if (!at) throw new Error('위치를 켜야 지금 서 있는 곳에 새 장소를 만들 수 있어요.');
    if (!zoneId) throw new Error('아직 이 지역에 열린 동네가 없어요.');
    const result = await repo.resolve(name, zoneId, at);
    const id = String(result.id);
    const selected = await repo.place(id);
    if (!selected) throw new Error('장소를 만들었지만 불러오지 못했어요. 다시 해 주세요.');
    discardDraft();
    setSuggestion(undefined);
    setSpots((previous) => [selected, ...previous.filter((p) => p.id !== id)]);
    setSpotId(id);
    if (result.created) { setCreatedId(id); void useMyPlaces.getState().add(id); }
    setRegistering(false);
  });

  async function getDraft(analyze: boolean) {
    if (cached.current) return cached.current;
    setPercent(0);
    const draft = await account.draft(spotId!, photo, kind ?? 'now', analyze, video, setPercent);
    if (!mounted.current) {
      await account.discardDraft(draft.id);
      throw new Error('기록 화면을 닫았어요.');
    }
    cached.current = draft;
    return draft;
  }
  const analyze = () => run(async () => {
    discardDraft();
    const draft = await getDraft(true);
    if (draft.ai_type) setCategory(draft.ai_type);
    setSuggestion(draft.ai_description || '설명을 받지 못했어요. 직접 적어 주세요.');
  });

  const ready = audience.ready && !!spotId && !!kind && (!!photo || kind === 'memory') && !!category && !!story.trim();
  const save = () => run(async () => {
    if (!ready) return;
    const draft = await getDraft(false);
    setPercent(100);
    const card = await repo.confirmRecord(draft.id, { placeId: spotId!, photoUri: photo, category: category!, story, withWhom, observedKind: kind!, observedYear: kind === 'now' ? NOW : year, ...audience.value });
    audience.remember();
    if (card?.id && (kinds.kinds.length > 1 || kinds.tags.length)) await useRecordKinds.getState().save(String(card.id), kinds);
    cached.current = null;
    if (audience.value.visibility !== 'public') router.replace(`/record/${card.id}`);
    else router.replace({ pathname: '/record/done', params: { placeId: spotId!, newPlace: createdId === spotId ? '1' : '0' } });
  });

  const spot = spots.find((s) => s.id === spotId);
  const idx = STEPS.findIndex((s) => s.key === step);
  const canNext = { place: !!spotId, when: !!kind, photo: !!photo || kind === 'memory', story: !!story.trim(), check: ready }[step];
  const go = (d: 1 | -1) => {
    Keyboard.dismiss();
    setStep(STEPS[Math.min(STEPS.length - 1, Math.max(placeId ? 1 : 0, idx + d))].key);
  };
  const when = kind === 'now' ? `${NOW} · 지금` : kind === 'memory' ? `${year} · 예전 기억` : undefined;

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: C.cream }}>
      <NavBar kind="close" title="기록 남기기" />

      {/* 진행 막대 */}
      <View style={st.progress}>
        {STEPS.map((s, i) => <View key={s.key} style={[st.seg, i <= idx && st.segOn, placeId && i === 0 && { opacity: 0.35 }]} />)}
      </View>

      {/* 지금까지 고른 것: 한눈에 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={st.summary}>
        <Sum icon={<MapPin size={14} color={C.wine} />} value={spot?.name} empty="어디" on={step === 'place'} onPress={placeId ? undefined : () => setStep('place')} />
        <Sum icon={<Clock size={14} color={C.wine} />} value={when} empty="언제" on={step === 'when'} onPress={() => setStep('when')} />
        <Sum icon={<Camera size={14} color={C.wine} />} value={photo ? (video ? '영상 1개' : '사진 1장') : kind === 'memory' && idx > 2 ? '사진 없음' : undefined} empty="사진" on={step === 'photo'} onPress={kind ? () => setStep('photo') : undefined} />
        <Sum icon={<PenLine size={14} color={C.wine} />} value={story.trim() ? story.trim() : undefined} empty="이야기" on={step === 'story'} onPress={kind ? () => setStep('story') : undefined} />
      </ScrollView>

      <ScrollView pointerEvents={saving ? 'none' : 'auto'} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Animated.View key={step} entering={FadeInRight.duration(260).easing(EASE).reduceMotion(ReduceMotion.System)} exiting={FadeOutLeft.duration(160)} style={{ gap: 16 }}>
          <Text style={T.kicker}>{idx + 1 - (placeId ? 1 : 0)} / {STEPS.length - (placeId ? 1 : 0)}</Text>

          {step === 'place' && (
            <>
              <Text style={T.display}>어디에서{'\n'}본 장면인가요?</Text>
              {!spots.length && <Text style={T.meta}>{error ?? '가까운 장소를 찾고 있어요'}</Text>}
              {spots.map((s) => (
                <Option key={s.id} on={s.id === spotId} onPress={() => { discardDraft(); setSuggestion(undefined); setSpotId(s.id); }}
                  icon={<Pin count={s.recordCount} size={26} />} title={s.name}
                  sub={`${s.recordCount ? `이웃 기억 ${s.recordCount}개에 이어져요` : '이 장소의 첫 기억이 돼요'}${s.distanceM != null ? ` · ${s.distanceM >= 1000 ? `${(s.distanceM / 1000).toFixed(1)}km` : `${s.distanceM}m`}` : ''}`} />
              ))}
              {!registering && <Button tone="ghost" label="여기에 새 장소 만들기" onPress={openRegister} />}
              {registering && (
                <View style={st.panel}>
                  <Text style={T.meta}>장소 이름과 위치가 공동 지도에 공개돼요. 30m 안에 장소가 있으면 그곳에 이어요.</Text>
                  <View style={st.chips}>{zones.map((z) => <Chip key={z.id} label={z.name} selected={zoneId === z.id} onPress={() => setZoneId(z.id)} />)}</View>
                  <TextInput style={st.input} value={name} onChangeText={setName} maxLength={100} placeholder="장소 이름" placeholderTextColor={C.inkMute} accessibilityLabel="장소 이름" />
                  <Button label="이 위치로 장소 만들기" onPress={register} loading={saving} disabled={!name.trim()} />
                  {error && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
                </View>
              )}
            </>
          )}

          {step === 'when' && (
            <>
              <Text style={T.display}>언제의{'\n'}장면인가요?</Text>
              <Option big on={kind === 'now'} onPress={() => { discardDraft(); setKind('now'); setStep('photo'); }} icon={<Sun size={24} color={C.wine} />} title="지금 본 장면" sub={`${NOW}년 오늘, 눈에 들어온 모습`} />
              <Option big on={kind === 'memory'} onPress={() => { discardDraft(); setKind('memory'); }} icon={<Clock size={24} color={C.wine} />} title="예전 기억" sub="이곳에서 지냈던 그때의 일상" />
              {kind === 'memory' && (
                <View style={st.year}>
                  <Pressable accessibilityLabel="다섯 해 전" onPress={() => setYear((y) => Math.max(1950, y - 5))} style={st.step}><Text style={[T.tag, { color: C.wine }]}>-5</Text></Pressable>
                  <Pressable accessibilityLabel="한 해 전" onPress={() => setYear((y) => Math.max(1950, y - 1))} style={st.step}><Minus size={18} color={C.wine} /></Pressable>
                  <Text style={[T.stat, { color: C.wine, minWidth: 110, textAlign: 'center' }]}>{year}</Text>
                  <Pressable accessibilityLabel="한 해 뒤" onPress={() => setYear((y) => Math.min(NOW, y + 1))} style={st.step}><Plus size={18} color={C.wine} /></Pressable>
                  <Pressable accessibilityLabel="다섯 해 뒤" onPress={() => setYear((y) => Math.min(NOW, y + 5))} style={st.step}><Text style={[T.tag, { color: C.wine }]}>+5</Text></Pressable>
                </View>
              )}
            </>
          )}

          {step === 'photo' && (
            <>
              <Text style={T.display}>{kind === 'memory' ? '그때 사진이나 영상이\n있나요?' : '그 장면을\n찍어 주세요'}</Text>
              {photo ? (
                <View>
                  {video ? <ClipView source={photo} style={st.photo} /> : <Image source={photo} style={st.photo} contentFit="cover" />}
                  <Pressable accessibilityLabel="사진 빼기" onPress={() => { discardDraft(); setSuggestion(undefined); setPhoto(undefined); }} style={st.x}><X size={18} color="#fff" /></Pressable>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable onPress={() => pick('photo')} style={st.pick} accessibilityRole="button"><Camera size={28} color={C.wine} /><Text style={T.cardTitle}>사진 촬영</Text></Pressable>
                  <Pressable onPress={() => pick('video')} style={st.pick} accessibilityRole="button"><Camera size={28} color={C.wine} /><Text style={T.cardTitle}>영상 촬영</Text></Pressable>
                  <Pressable onPress={() => pick('album')} style={st.pick} accessibilityRole="button"><ImagePlus size={28} color={C.wine} /><Text style={T.cardTitle}>앨범에서</Text></Pressable>
                </View>
              )}
              {kind === 'memory' && !photo && <Text style={T.meta}>사진이 없어도 괜찮아요. 다음으로 넘어가 한 줄로 남겨 주세요.</Text>}
            </>
          )}

          {step === 'story' && (
            <>
              <Text style={T.display}>{kind === 'memory' ? '그때 여기서\n어떻게 지냈나요?' : '무엇을 보고\n떠올렸나요?'}</Text>
              <TextInput
                value={story}
                onChangeText={setStory}
                multiline
                autoFocus
                maxLength={250}
                placeholder={kind === 'memory' ? '예: 학교 끝나면 이 벤치에서 친구를 기다렸어요.' : '예: 비 오는 날이면 이 처마 밑에서 버스를 기다려요.'}
                placeholderTextColor={C.inkMute}
                style={[st.input, st.area]}
              />
              <View style={st.chips}>
                <Text style={[T.meta, { alignSelf: 'center' }]}>누구와</Text>
                {WITH_WHOM.map((w) => <Chip key={w} label={w} selected={withWhom === w} onPress={() => setWithWhom(withWhom === w ? undefined : w)} />)}
              </View>
              {photo && !video && spotId && !suggestion && <Button tone="ghost" icon={<Sparkles size={16} color={C.wine} />} label="사진을 외부 AI에 보내 설명 받아 보기" disabled={saving} onPress={analyze} />}
              {suggestion && (
                <Pressable onPress={() => setStory(suggestion)} style={st.panel} accessibilityRole="button" accessibilityLabel="AI 설명을 이야기로 쓰기">
                  <Text style={[T.tag, { color: C.wine }]}>AI 설명 · 누르면 이야기로 넣어요</Text>
                  <Text style={T.body}>{suggestion}</Text>
                </Pressable>
              )}
            </>
          )}

          {step === 'check' && (
            <>
              <Text style={T.display}>이렇게{'\n'}남길게요</Text>
              <View style={st.preview}>
                {photo ? (video ? <ClipView source={photo} style={{ height: 180 }} /> : <Image source={photo} style={{ height: 180 }} contentFit="cover" />) : <View style={st.noPhoto}><Text style={[T.tag, { color: C.cream }]}>사진 없이 남긴 기억</Text></View>}
                <View style={{ padding: 16, gap: 6 }}>
                  <Text style={[T.tag, { color: C.wine }]}>{spot?.name} · {when}</Text>
                  <Text style={T.recordLine}>“{story.trim()}”</Text>
                  {withWhom && <Text style={T.meta}>{withWhom}와(과) 함께</Text>}
                </View>
              </View>
              <View style={{ gap: 8 }}>
                <Text style={T.meta}>어떤 장면인가요{suggestion && category ? ' · AI가 골랐어요' : ''}</Text>
                <KindPicker value={kinds} onChange={setKinds} />
              </View>
              <AudiencePicker value={audience.value} change={audience.change} />
              {audience.value.visibility === 'public' && <Text style={T.meta}>공개 기억은 지역 탐방·교육·전시에 쓰일 수 있어요. 출처는 닉네임으로 남아요.</Text>}
            </>
          )}
          {error && step !== 'place' && step !== 'check' && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
        </Animated.View>
      </ScrollView>

      <BottomBar>
        {step === 'check' && error && <Text accessibilityRole="alert" style={[T.meta, { color: C.danger }]}>{error}</Text>}
        {step === 'check' && saving && video && <Text style={T.meta}>{videoUploadLabel(percent)}</Text>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {idx > (placeId ? 1 : 0) && <Button tone="secondary" label="이전" disabled={saving} onPress={() => go(-1)} style={{ flex: 0, paddingHorizontal: 24 }} />}
          {step === 'check' ? (
            <Button label={saving ? '저장하고 있어요' : '남기기'} disabled={!ready} loading={saving} onPress={save} style={{ flex: 1 }} />
          ) : (
            <Button label={step === 'photo' && !photo ? '사진 없이 다음' : '다음'} disabled={!canNext} onPress={() => go(1)} style={{ flex: 1 }} />
          )}
        </View>
      </BottomBar>
    </KeyboardScreen>
  );
}

function Sum({ icon, value, empty, on, onPress }: { icon: ReactNode; value?: string; empty: string; on: boolean; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${empty}: ${value ?? '아직'}`} style={[st.sum, value ? st.sumDone : null, on && st.sumOn]}>
      {icon}
      <Text style={[T.tag, { color: value ? C.wine : C.inkMute, maxWidth: 130 }]} numberOfLines={1}>{value ?? empty}</Text>
    </Pressable>
  );
}

function Option({ icon, title, sub, on, onPress, big, compact }: { icon: ReactNode; title: string; sub?: string; on: boolean; onPress: () => void; big?: boolean; compact?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={({ pressed }) => [st.opt, big && { paddingVertical: 20 }, compact && { flex: 1 }, on && st.optOn, pressed && { transform: [{ scale: 0.985 }] }]}>
      {icon}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[T.cardTitle, big && { fontSize: 17 }]}>{title}</Text>
        {sub ? <Text style={T.meta} numberOfLines={2}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: LAYOUT.side, paddingTop: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.wineTint },
  segOn: { backgroundColor: C.wine },
  summary: { paddingHorizontal: LAYOUT.side, gap: 6, paddingVertical: 12 },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 10, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, borderStyle: 'dashed' },
  sumDone: { borderStyle: 'solid', backgroundColor: C.surface },
  sumOn: { borderColor: C.wine, borderStyle: 'solid' },
  body: { paddingHorizontal: LAYOUT.side, paddingTop: 8, paddingBottom: 150 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: R.card, backgroundColor: C.surface, borderWidth: 2, borderColor: 'transparent' },
  optOn: { borderColor: C.wine, backgroundColor: '#FFF8F3' },
  panel: { gap: 10, padding: 14, borderRadius: R.md, backgroundColor: C.wineTint },
  photo: { height: 260, borderRadius: R.card },
  x: { position: 'absolute', right: 8, top: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(42,11,16,0.45)', alignItems: 'center', justifyContent: 'center' },
  pick: { flex: 1, height: 150, borderRadius: R.card, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: C.line },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.surface, paddingHorizontal: 14, paddingVertical: 12, ...T.body },
  area: { minHeight: 120, textAlignVertical: 'top', fontSize: 17, lineHeight: 26 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  year: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8 },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  preview: { borderRadius: R.card, overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  noPhoto: { height: 90, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
});
