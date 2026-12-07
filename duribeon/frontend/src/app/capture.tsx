import { KeyboardScreen } from '@/components/KeyboardScreen';
import { GlassFill } from '@/components/ui';
import { AudiencePicker, useStoryAudience } from '@/components/StoryAudience';
// 사진과 한 줄 기록(흐름 01→02): 걷다가 눈에 띈 장면을 찍으면, 한 화면에서 사진·장소·한 줄을 확인하고 바로 저장한다.
// 장소는 30m 안의 핀에 자동으로 잇고, 없으면 이름만 적어 새 장소를 만든다(/spots/resolve).
// 사진 유형은 AI 추천을 먼저 받아 골라 두고, 사용자가 바꿀 수 있다. 저장하면 같은 장소에 쌓이는 화면(/record/done)으로 간다.
import { Image } from 'expo-image';
import { pickRecordMedia } from '@/lib/pickRecordMedia';
import { videoUploadLabel } from '@/lib/uploadVideo';
import { ClipView } from '@/components/ClipPlayer';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ImagePlus, MapPin, Sparkles, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { account, type Card as Draft } from '@/data/account';
import { repo } from '@/data/repo';
import { type Category, type PlaceSummary } from '@/data/types';
import { KindPicker } from '@/components/KindPicker';
import { useRecordKinds, type Kinds } from '@/lib/recordKinds';
import { currentSpot, type Here } from '@/lib/location';
import { useMyPlaces } from '@/lib/myPlaces';
import { C, EASE, F, LAYOUT, R, T } from '@/theme';

const NEAR = 30;
const LINES = ['친구를 기다리던 자리', '매일 지나는 길', '잠깐 쉬어 가는 곳', '계절이 먼저 오는 곳', '어릴 때 놀던 자리'];

export default function Capture() {
  const { placeId } = useLocalSearchParams<{ placeId?: string }>();
  const inset = useSafeAreaInsets();
  const [video, setVideo] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const [here, setHere] = useState<Here | null>(null);
  const [spot, setSpot] = useState<PlaceSummary>();
  const [newName, setNewName] = useState('');
  const [zoneId, setZoneId] = useState<number>();
  const [story, setStory] = useState('');
  const [kinds, setKinds] = useState<Kinds>({ kinds: [], tags: [] });
  const category: Category | undefined = kinds.kinds[0];
  const [aiPicked, setAiPicked] = useState(false);
  const audience = useStoryAudience();
  const [saving, setSaving] = useState(false);
  const [percent, setPercent] = useState(0);
  const working = useRef(false);
  const [error, setError] = useState<string>();
  const draft = useRef<Draft | null>(null);
  const alive = useRef(true);

  const discard = () => { const d = draft.current; draft.current = null; if (d) void account.discardDraft(d.id).catch(() => {}); };
  useEffect(() => { alive.current = true; return () => { alive.current = false; discard(); }; }, []);

  // 위치와 가까운 장소
  useEffect(() => {
    (async () => {
      try {
        if (placeId) { setSpot(await repo.place(placeId)); return; }
        const h = await currentSpot();
        if (!h) { setError('위치를 켜야 장소에 기록을 이을 수 있어요.'); return; }
        setHere(h);
        const [near, zone] = await Promise.all([repo.nearestSpots(h, 1), repo.zoneFor(h)]);
        setZoneId(zone);
        if (near[0]?.distanceM != null && near[0].distanceM <= NEAR) setSpot(near[0]);
      } catch (e) { setError((e as Error).message); }
    })();
  }, [placeId]);

  async function shoot(mode: 'photo' | 'video' | 'album') {
    try {
      const media = await pickRecordMedia(mode);
      if (!media) return;
      discard(); setAiPicked(false);
      setError(undefined);
      setVideo(media.video);
      setPhoto(media.uri);
    } catch (e) { setError((e as Error).message); }
  }

  // 장소가 정해져 있으면 사진을 올리며 AI 유형 추천을 받아 둔다(없어도 저장은 된다)
  useEffect(() => {
    if (!photo || video || !spot || draft.current) return;
    let off = false;
    account.draft(spot.id, photo, 'now', true).then((d) => {
      if (off || !alive.current) { void account.discardDraft(d.id).catch(() => {}); return; }
      draft.current = d;
      if (d.ai_type) { setKinds((k) => (k.kinds.length ? k : { ...k, kinds: [d.ai_type as Category] })); setAiPicked(true); }
    }).catch(() => {});
    return () => { off = true; };
  }, [photo, spot, video]);

  const placeOk = !!spot || (!!newName.trim() && !!here && !!zoneId);
  const ready = audience.ready && !!photo && placeOk && !!story.trim() && !!category;

  const save = async () => {
    if (!ready || working.current) return;
    working.current = true;
    setSaving(true);
    setPercent(draft.current ? 100 : 0);
    setError(undefined);
    try {
      let target = spot;
      let created = false;
      if (!target) {
        const r = await repo.resolve(newName.trim(), zoneId!, here!);
        created = r.created;
        if (created) await useMyPlaces.getState().add(String(r.id));
        target = await repo.place(String(r.id));
        if (!target) throw new Error('장소를 만들지 못했어요.');
      }
      if (draft.current && String(draft.current.spot_id) !== target.id) discard();
      const d = draft.current ?? (await account.draft(target.id, photo, 'now', false, video, setPercent));
      if (!alive.current) { await account.discardDraft(d.id); return; }
      draft.current = d;
      setPercent(100);
      const card = await repo.confirmRecord(d.id, { placeId: target.id, photoUri: photo, category: category!, story: story.trim(), observedKind: 'now', observedYear: new Date().getFullYear(), ...audience.value });
      audience.remember();
      if (card?.id && (kinds.kinds.length > 1 || kinds.tags.length)) await useRecordKinds.getState().save(String(card.id), kinds);
      draft.current = null;
      if (audience.value.visibility !== 'public') { router.replace(`/record/${card.id}`); return; }
      router.replace({ pathname: '/record/done', params: { placeId: target.id, newId: card.id, newPlace: created ? '1' : '0' } });
    } catch (e) {
      if (alive.current) { setError((e as Error).message); setSaving(false); }
    } finally {
      working.current = false;
    }
  };

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: '#1B0A0D' }}>
      {/* 글래스: 찍은 사진이 화면 전체 배경으로 비치고, 그 위에 유리 시트가 뜬다 */}
      {photo && !video && <Image source={{ uri: photo }} blurRadius={18} style={StyleSheet.absoluteFill} contentFit="cover" />}
      {photo && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,6,9,0.28)' }]} />}
      <View style={[st.top, { paddingTop: inset.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="닫기" style={st.iconBtn}><GlassFill radius={22} dark /><X size={22} color="#fff" /></Pressable>
        <View style={st.titlePill}><GlassFill radius={18} dark /><Text style={[T.cardTitle, { color: '#fff' }]}>한 장면 남기기</Text></View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView pointerEvents={saving ? 'none' : 'auto'} contentContainerStyle={{ padding: LAYOUT.side, paddingBottom: 140, gap: 14 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {/* 사진 */}
        {photo ? (
          <Animated.View entering={ZoomIn.duration(380).easing(EASE).reduceMotion(ReduceMotion.System)} style={st.photoCard}>
            {video ? <ClipView source={photo} style={st.photo} /> : <Image source={{ uri: photo }} style={st.photo} contentFit="cover" />}
            <View style={st.photoBtns}>
              <Pressable onPress={() => shoot('photo')} style={st.glassBtn} accessibilityRole="button"><GlassFill radius={17} dark /><Camera size={16} color="#fff" /><Text style={[T.tag, { color: '#fff' }]}>다시 찍기</Text></Pressable>
              <Pressable onPress={() => shoot('video')} style={st.glassBtn}><GlassFill radius={17} dark /><Text style={[T.tag, { color: '#fff' }]}>영상 촬영</Text></Pressable>
              <Pressable onPress={() => shoot('album')} style={st.glassBtn} accessibilityRole="button"><GlassFill radius={17} dark /><ImagePlus size={16} color="#fff" /><Text style={[T.tag, { color: '#fff' }]}>앨범</Text></Pressable>
            </View>
          </Animated.View>
        ) : (
          <View style={[st.photoCard, st.empty]}>
            <Pressable onPress={() => shoot('photo')} style={st.shutter} accessibilityRole="button" accessibilityLabel="사진 찍기"><Camera size={30} color={C.wine} /></Pressable>
            <Text style={[T.body, { color: 'rgba(255,255,255,0.8)' }]}>사진 찍기</Text>
            <Pressable onPress={() => shoot('video')} accessibilityRole="button"><Text style={[T.tag, { color: C.lime }]}>영상 촬영</Text></Pressable>
            <Pressable onPress={() => shoot('album')} accessibilityRole="button"><Text style={[T.tag, { color: C.lime }]}>앨범에서 고르기</Text></Pressable>
          </View>
        )}

        {photo && (
          <Animated.View entering={FadeInDown.delay(150).duration(360).easing(EASE).reduceMotion(ReduceMotion.System)} style={st.sheet}>
            <GlassFill radius={30} tone="milk" />
            {/* 장소 */}
            {spot ? (
              <View style={st.placeChip}>
                <MapPin size={16} color={C.wine} fill={C.lime} />
                <Text style={[T.cardTitle, { color: C.wine }]}>{spot.name}</Text>
                <Text style={[T.meta, { fontSize: 12, flexShrink: 1 }]} numberOfLines={1}>{spot.recordCount ? `발견 ${spot.recordCount}개에 이어져요` : '이 장소의 첫 발견'}</Text>
              </View>
            ) : here ? (
              <View style={{ gap: 6 }}>
                <View style={st.placeChip}>
                  <MapPin size={16} color={C.wine} />
                  <TextInput value={newName} onChangeText={setNewName} maxLength={40} placeholder="여기를 뭐라고 부를까요? 예: 시장 입구" placeholderTextColor={C.inkMute} style={{ flex: 1, height: 48, padding: 0, fontFamily: F.semibold, fontSize: 15, color: C.wine }} accessibilityLabel="장소 이름" />
                </View>
                <Text style={[T.meta, { fontSize: 12 }]}>30m 안에 이웃이 만든 장소가 없어서 새 장소가 돼요.</Text>
              </View>
            ) : <DuriLoading text="가까운 장소를 찾고 있어요" style={{ paddingVertical: 8 }} />}

            {/* 한 줄 */}
            <TextInput value={story} onChangeText={setStory} maxLength={80} placeholder="한 줄로 남겨요. 예: 친구를 기다리던 자리" placeholderTextColor={C.inkMute} style={st.line} accessibilityLabel="한 줄 기록" returnKeyType="done" />

            {/* 자주 쓰는 한 줄: 누르면 바로 채워지고 이어서 고쳐 쓸 수 있다 */}
            {!story && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                {LINES.map((l) => (
                  <Pressable key={l} onPress={() => setStory(l)} accessibilityRole="button" style={st.line2}>
                    <Text style={[T.tag, { color: C.wine, fontSize: 13 }]}>{l}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <AudiencePicker value={audience.value} change={audience.change} />
            {/* 무엇 */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[T.tag, { color: C.inkSub }]}>무엇을 찍었나요?</Text>
                {aiPicked && <Animated.View entering={FadeIn} style={st.ai}><Sparkles size={11} color={C.wine} /><Text style={[T.tag, { fontSize: 11, color: C.wine }]}>AI 추천</Text></Animated.View>}
              </View>
              <KindPicker value={kinds} onChange={(k) => { setKinds(k); setAiPicked(false); }} />
            </View>
          </Animated.View>
        )}
        {!photo && error && <Text style={[T.meta, { color: '#FFB4B4', textAlign: 'center' }]}>{error}</Text>}
      </ScrollView>

      {photo && (
        <View style={[st.bottom, { paddingBottom: Math.max(inset.bottom, 16) + 8 }]}>
          {error && <Text accessibilityRole="alert" style={[T.meta, { color: '#FFB4B4' }]}>{error}</Text>}
          {saving && video && <Text style={[T.meta, { color: '#fff', textAlign: 'center' }]}>{videoUploadLabel(percent)}</Text>}
          <Pressable onPress={save} disabled={!ready || saving} accessibilityRole="button" style={[st.save, (!ready || saving) && { opacity: 0.45 }]}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={[T.button, { color: '#fff', fontFamily: F.bold }]}>저장</Text>}
          </Pressable>
          <Pressable disabled={saving} onPress={() => router.replace({ pathname: '/record/new', params: spot ? { placeId: spot.id } : {} })} accessibilityRole="button" style={{ alignSelf: 'center', padding: 6 }}>
            <Text style={[T.tag, { color: 'rgba(255,255,255,0.7)' }]}>예전 기억으로 자세히 남기기</Text>
          </Pressable>
        </View>
      )}
    </KeyboardScreen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: LAYOUT.side - 4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  titlePill: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', overflow: 'hidden' },
  photoCard: { borderRadius: 28, overflow: 'hidden', backgroundColor: 'rgba(42,18,22,0.4)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  photo: { width: '100%', aspectRatio: 4 / 3.4 },
  photoBtns: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', gap: 8 },
  glassBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, overflow: 'hidden' },
  empty: { aspectRatio: 4 / 3.4, alignItems: 'center', justifyContent: 'center', gap: 12 },
  shutter: { width: 78, height: 78, borderRadius: 39, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: 'rgba(255,255,255,0.4)' },
  sheet: { borderRadius: 30, padding: 16, gap: 14, overflow: 'hidden' },
  placeChip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' },
  line: { minHeight: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)', fontFamily: F.semibold, fontSize: 16, color: C.ink },
  line2: { height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', justifyContent: 'center' },
  ai: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 7, borderRadius: R.pill, backgroundColor: C.lime },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.wineTint, justifyContent: 'center' },
  chipOn: { backgroundColor: C.wine },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: LAYOUT.side, paddingTop: 10 },
  save: { height: 56, borderRadius: R.pill, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
});
