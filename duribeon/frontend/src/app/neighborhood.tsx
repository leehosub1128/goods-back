import { KeyboardScreen } from '@/components/KeyboardScreen';
// 내 동네: 지금 있는 곳을 내 동네(반경 2.5km)로 등록하고, 그 안의 장소·이웃 기억·내가 남긴 기록을 한 화면에서 본다.
// 여기서 동네 타임라인을 책처럼 펼치거나(VolumeOpen → /timeline) 스토리로 몇 초씩 감상한다(/story).
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, ChevronRight, Crosshair, MapPin, MousePointerClick, Play, Plus, RotateCcw, Search, Type } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { MascotView } from '@/components/MascotView';
import { Pin } from '@/components/Pin';
import { RecordPhoto } from '@/components/RecordCard';
import { ToyWalker } from '@/components/ToyWalker';
import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import type { LL } from '@/components/map/types';
import { Backdrop, Button, Card, RoundButton } from '@/components/ui';
import { neighborhoodRecords, repo, type LifeRecord } from '@/data/repo';
import { categoryOf, type PlaceSummary } from '@/data/types';
import { dongOf, startLocation, useHere } from '@/lib/location';
import { cluster } from '@/lib/cluster';
import { usePrefs, type Home } from '@/lib/prefs';
import { useRecordKinds } from '@/lib/recordKinds';
import { ChapterBar, SceneBackdrop } from '@/components/AuthScene';
import { useSession } from '@/store';
import { C, EASE, F, LAYOUT, R, T, no } from '@/theme';

const RADIUS_M = 2500;

function circle(lng: number, lat: number, m: number): LL[] {
  const dLat = m / 111320, dLng = m / (111320 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: 64 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return [lng + Math.cos(a) * dLng, lat + Math.sin(a) * dLat] as LL; });
}

export default function Neighborhood() {
  const inset = useSafeAreaInsets();
  const here = useHere();
  const user = useSession((s) => s.user);
  const { home, homes, loaded } = usePrefs();
  const [adding, setAdding] = useState(false);
  const kindsOf = useRecordKinds((s) => s.byRecord);
  useEffect(() => { useRecordKinds.getState().load(); }, []);
  const [places, setPlaces] = useState<PlaceSummary[]>();
  const [records, setRecords] = useState<LifeRecord[]>([]);
  const [mine, setMine] = useState<LifeRecord[]>([]);
  const [error, setError] = useState<string>();
  const [showAll, setShowAll] = useState(false);

  useEffect(() => { startLocation(); usePrefs.getState().load(); }, []);
  useFocusEffect(useCallback(() => {
    if (!home) return;
    neighborhoodRecords(user, home)
      .then((d) => { setPlaces(d.places); setRecords(d.records); setError(undefined);
        const ids = new Set(d.places.map((p) => p.id));
        return repo.myTimeline().then((m) => setMine(m.filter((r) => ids.has(r.placeId)))); })
      .catch((e) => setError(e.message));
  }, [home, user]));

  const reset = () => { setPlaces(undefined); if (home?.id) usePrefs.getState().removeHome(home.id); };
  const pick = (id: string) => { setPlaces(undefined); setRecords([]); setMine([]); usePrefs.getState().pickHome(id); };

  const stats = useMemo(() => {
    const years = records.map((r) => r.observedYear);
    const counts = new Map<string, number>();
    // 종류는 여러 개일 수 있다: 이 기기에 둔 종류 목록(기본 종류 여러 개 + 내가 붙인 종류)이 있으면 그것을, 없으면 서버의 대표 종류를 센다
    records.forEach((r) => {
      const k = kindsOf[String(r.id)];
      const labels = k ? [...k.kinds.map((c) => categoryOf(c).label), ...k.tags.map((t) => '#' + t)] : r.category ? [categoryOf(r.category as never).label] : [];
      new Set(labels).forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1));
    });
    return {
      people: new Set(records.map((r) => r.authorNick)).size,
      span: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : '',
      counts: [...counts.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [records, kindsOf]);
  const max = Math.max(1, ...stats.counts.map((c) => c[1]));

  const clipPaths = mine.flatMap(r => r.videoPath ?? []);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.cream }} />;

  // 아직 동네를 정하지 않았을 때: 지금 위치를 동네로 등록
  // 아직 동네를 정하지 않았을 때: 지금 위치·장소·지도·좌표 중에서 동네 중심을 고른다
  if (!home || adding) return <HomePicker here={here} adding={adding} onPicked={adding ? async (h) => { await usePrefs.getState().addHome(h); setPlaces(undefined); setAdding(false); } : undefined} onCancel={adding ? () => setAdding(false) : undefined} />;


  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: 80, gap: 16 }}>
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <RoundButton kind="back" glass />
            <Pressable onPress={reset} accessibilityRole="button" accessibilityLabel={`${home.dong} 내 동네에서 빼기`} style={st.reset}>
              <RotateCcw size={14} color={C.wine} />
              <Text style={[T.tag, { color: C.wine }]}>{homes.length > 1 ? '이 동네 빼기' : '동네 다시 정하기'}</Text>
            </Pressable>
          </View>
          {/* 내 동네 여러 곳: 사는 곳, 일하는 곳, 자란 곳… 눌러서 바꿔 본다 */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {homes.map((h) => {
              const on = h.id === home.id;
              return (
                <Pressable key={h.id} onPress={() => h.id && pick(h.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.homeChip, on && st.homeOn]}>
                  <MapPin size={13} color={on ? C.lime : C.wine} />
                  <Text style={[T.tag, { color: on ? '#fff' : C.wine }]} numberOfLines={1}>{h.dong}</Text>
                </Pressable>
              );
            })}
            <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={[st.homeChip, st.homeAdd]}>
              <Plus size={13} color={C.wine} /><Text style={[T.tag, { color: C.wine }]}>동네 더하기</Text>
            </Pressable>
          </ScrollView>
          <Text style={T.kicker}>내 동네 {homes.length > 1 ? `${homes.findIndex((h) => h.id === home.id) + 1}/${homes.length} · ` : ''}반경 {(home.radiusM / 1000).toFixed(1)}km</Text>
          <Text style={T.display}>{home.dong}</Text>
        </View>

        <View style={{ paddingHorizontal: LAYOUT.side }}><HomeMap at={home} places={places} /></View>
        {error && <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>}

        {!places ? <DuriLoading text="동네 이야기를 모으고 있어요" /> : (
          <Animated.View entering={FadeInDown.duration(360).easing(EASE).reduceMotion(ReduceMotion.System)} style={{ gap: 16 }}>
            {/* 동네 정보 */}
            <Card style={{ marginHorizontal: LAYOUT.side, gap: 14 }}>
              <View style={{ flexDirection: 'row' }}>
                <Stat value={places.length} label="장소" />
                <Stat value={records.length} label="이웃 기억" />
                <Stat value={stats.people} label="함께한 이웃" />
                <Stat value={mine.length} label="내 기록" />
              </View>
              {stats.counts.map(([k, n]) => (
                <View key={k} style={st.bar}>
                  <Text style={[T.tag, { width: 86 }]} numberOfLines={1}>{k}</Text>
                  <View style={st.track}><View style={[st.fill, { width: `${(n / max) * 100}%` }]} /></View>
                  <Text style={[T.tag, { color: C.wine, width: 24, textAlign: 'right' }]}>{n}</Text>
                </View>
              ))}
              <Text style={T.meta}>{records.length ? `${stats.span}년의 일상이 이 동네에 쌓였어요.` : '아직 이 동네에 나눈 기억이 없어요. 첫 기억을 남겨 보세요.'}</Text>
            </Card>

            {/* 타임라인: 책 펼치기 · 스토리 */}
            <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: LAYOUT.side }}>
              <Pressable onPress={() => router.push({ pathname: '/timeline', params: { open: '1' } })} accessibilityRole="button" style={[st.big, { backgroundColor: C.wine }]}>
                <BookOpen size={26} color={C.lime} />
                <Text style={[T.cardTitle, { color: '#fff' }]}>동네 타임라인{'\n'}펼치기</Text>
                <Text style={[T.meta, { color: 'rgba(255,255,255,0.7)', fontSize: 12 }]}>책을 펼쳐 시기 순으로</Text>
              </Pressable>
              <Pressable onPress={() => records.length && router.push({ pathname: '/story', params: { source: 'town', start: '0', order: 'old' } })} accessibilityRole="button" style={[st.big, { backgroundColor: C.lime, opacity: records.length ? 1 : 0.5 }]}>
                <Play size={26} color={C.wine} fill={C.wine} />
                <Text style={[T.cardTitle, { color: C.wine }]}>스토리로{'\n'}감상하기</Text>
                <Text style={[T.meta, { color: C.wine, fontSize: 12 }]}>한 장면씩 5초</Text>
              </Pressable>
            </View>

            {/* 내가 남긴 기록 */}
            <View style={{ gap: 10 }}>
              <View style={st.secHead}>
                <Text style={T.section}>내가 남긴 기록</Text>
                {mine.length > 0 && (
                  <Pressable onPress={() => router.push({ pathname: '/timeline', params: { source: 'me', open: '1' } })} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[T.tag, { color: C.wine }]}>나의 타임라인</Text><ChevronRight size={16} color={C.wine} />
                  </Pressable>
                )}
              </View>
              {mine.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: LAYOUT.side, gap: 12 }}>
                  {mine.map((r) => (
                    <Pressable key={r.id} onPress={() => router.push(`/record/${r.id}`)} accessibilityRole="button" style={st.polaroid}>
                      {r.photo ? <RecordPhoto clipPaths={clipPaths} videoPath={r.videoPath} src={r.photo} memory={r.observedKind === 'memory'} style={st.photo} /> : <View style={[st.photo, st.memo]}><Text style={[T.meta, { color: C.cream }]} numberOfLines={4}>“{r.story}”</Text></View>}
                      <Text style={[T.tag, { color: C.wine }]}>{r.observedYear} · {r.placeName}</Text>
                      <Text style={[T.meta, { fontSize: 12 }]} numberOfLines={2}>{r.story}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : (
                <Card style={{ marginHorizontal: LAYOUT.side, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <MascotView mode="look" shadow={false} style={{ width: 56, height: 56 }} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={T.cardTitle}>아직 이 동네에 남긴 기록이 없어요</Text>
                    <Pressable onPress={() => router.push('/record/new')} accessibilityRole="button"><Text style={[T.tag, { color: C.wine }]}>첫 기억 남기기 ›</Text></Pressable>
                  </View>
                </Card>
              )}
            </View>

            {/* 동네 장소 */}
            <View style={{ paddingHorizontal: LAYOUT.side, gap: 10 }}>
              <Text style={T.section}>동네 장소</Text>
              {places.length === 0 && <Text style={T.meta}>이 반경 안에 등록된 장소가 아직 없어요.</Text>}
              {[...places].sort((a, b) => b.recordCount - a.recordCount).slice(0, showAll ? undefined : 20).map((p) => (
                <Pressable key={p.id} onPress={() => router.push(`/place/${p.id}`)} accessibilityRole="button">
                  <Card style={st.row}>
                    <Pin count={p.recordCount} size={30} />
                    <View style={{ flex: 1 }}>
                      <Text style={T.cardTitle}>{p.name}</Text>
                      <Text style={T.meta}>{no(p.no)} · 기억 {p.recordCount}건{p.foundByMe ? ' · 내 기록 있음' : ''}</Text>
                    </View>
                    <ChevronRight size={18} color={C.inkSub} />
                  </Card>
                </Pressable>
              ))}
              {!showAll && places.length > 20 && (
                <Pressable onPress={() => setShowAll(true)} accessibilityRole="button" style={{ alignSelf: 'center', padding: 10 }}><Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>장소 {places.length - 20}곳 더 보기</Text></Pressable>
              )}
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

type PickMode = 'here' | 'place' | 'map' | 'coord';
const inAnsan = (lat: number, lng: number) => lat > 37.2 && lat < 37.42 && lng > 126.7 && lng < 126.95;

/** 동네 중심 고르기: 지금 위치 / 장소 검색 / 지도에서 / 좌표 입력. 고른 곳의 동 이름과 좌표를 함께 저장한다. */
export function HomePicker({ here, onPicked, chapter, adding, onCancel }: { here: ReturnType<typeof useHere>; onPicked?: (h: Home) => void | Promise<void>; chapter?: boolean; adding?: boolean; onCancel?: () => void }) {
  const inset = useSafeAreaInsets();
  const [mode, setMode] = useState<PickMode>('here');
  const [all, setAll] = useState<PlaceSummary[]>([]);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<PlaceSummary>();
  const [pick, setPick] = useState<{ lat: number; lng: number }>();
  const [lat, setLat] = useState(''); const [lng, setLng] = useState('');
  const [label, setLabel] = useState<string>();
  const [saving, setSaving] = useState(false);
  // 동네 더하기 중에는 휴대폰 뒤로 가기가 화면을 떠나지 않고 더하기만 닫는다
  useEffect(() => { if (!onCancel) return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { onCancel(); return true; }); return () => sub.remove(); }, [onCancel]);
  useEffect(() => { repo.nearbyPlaces(here ?? { lat: 37.31, lng: 126.83 }).then(setAll).catch(() => {}); }, [here?.lat]); // eslint-disable-line react-hooks/exhaustive-deps

  const target = mode === 'here' ? (here ? { lat: here.lat, lng: here.lng } : undefined)
    : mode === 'place' ? (chosen ? { lat: chosen.lat, lng: chosen.lng } : undefined)
    : mode === 'map' ? pick
    : lat && lng && Number.isFinite(+lat) && Number.isFinite(+lng) ? { lat: +lat, lng: +lng } : undefined;
  const ok = !!target && inAnsan(target.lat, target.lng);
  // 고른 곳의 동 이름(휴대폰 주소 변환), 장소를 골랐으면 장소 이름
  useEffect(() => {
    setLabel(undefined);
    if (!target) return;
    if (mode === 'here' && here?.dong) { setLabel(here.dong); return; }
    let off = false;
    dongOf(target.lat, target.lng).then((d) => { if (!off) setLabel(d ?? chosen?.dong); });
    return () => { off = true; };
  }, [target?.lat, target?.lng, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const found = all.filter((p) => !query.trim() || p.name.includes(query.trim()) || p.dong.includes(query.trim())).slice(0, 6);
  const save = async () => {
    if (!target || !ok) return;
    setSaving(true);
    const dong = mode === 'place' && chosen ? `${chosen.name} 주변` : label ?? '우리 동네';
    const h = { dong, lat: target.lat, lng: target.lng, radiusM: RADIUS_M };
    // 처음 온 사람(2장): 아직 계정이 없으니 넘겨받은 쪽이 잠깐 보관했다가 가입 뒤에 옮긴다
    if (onPicked) await onPicked(h); else await usePrefs.getState().set({ home: h });
    setSaving(false);
  };

  return (
    <KeyboardScreen style={{ flex: 1 }}>
      {chapter ? <SceneBackdrop /> : <Backdrop />}
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingHorizontal: LAYOUT.side, paddingBottom: 60, gap: 14 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RoundButton kind="back" glass onPress={onCancel} />
          {chapter && <View style={{ flex: 1 }}><ChapterBar at={1} /></View>}
        </View>
        {chapter ? (
          <Animated.View entering={FadeInDown.duration(420).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={T.kicker}>2장 · 내 동네</Text>
              <Text style={T.display}>당신의 이야기는{'\n'}어디에서 시작돼요?</Text>
            </View>
            <MascotView mode="look" shadow={false} arrows={false} style={{ width: 64, height: 64 }} />
          </Animated.View>
        ) : (<>
          <Text style={T.kicker}>{adding ? '내 동네 더하기' : '내 동네'}</Text>
          <Text style={T.display}>{adding ? '또 마음에 둔\n동네가 있나요?' : '우리 동네부터\n정해 볼까요?'}</Text>
        </>)}
        <Text style={T.meta}>{chapter ? '살고 있거나, 자주 걷거나, 추억이 있는 곳이면 돼요. 고른 곳을 중심으로 반경 2.5km의 장면이 당신의 지도에 모여요.' : '고른 곳을 중심으로 반경 2.5km가 내 동네가 돼요. 동네 정보와 타임라인이 이 범위로 모여요.'}</Text>
        <View style={st.modes}>
          {([['here', '지금 위치', Crosshair], ['place', '장소로', Search], ['map', '지도에서', MousePointerClick], ['coord', '좌표', Type]] as const).map(([k, l, I]) => (
            <Pressable key={k} onPress={() => setMode(k)} accessibilityRole="radio" accessibilityState={{ selected: mode === k }} style={[st.mode, mode === k && { backgroundColor: C.wine }]}>
              <I size={16} color={mode === k ? C.lime : C.wine} /><Text style={[T.tag, { fontSize: 13, color: mode === k ? '#fff' : C.wine }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        {mode === 'place' && (
          <View style={{ gap: 6 }}>
            <TextInput value={query} onChangeText={setQuery} placeholder="공원·역·동 이름" placeholderTextColor={C.inkMute} style={st.input} accessibilityLabel="장소 찾기" />
            {found.map((p) => (
              <Pressable key={p.id} onPress={() => setChosen(p)} style={[st.result, chosen?.id === p.id && { borderColor: C.wine, backgroundColor: '#fff' }]} accessibilityRole="button">
                <MapPin size={16} color={C.wine} /><Text style={[T.cardTitle, { flex: 1, fontSize: 15 }]} numberOfLines={1}>{p.name}</Text><Text style={[T.meta, { fontSize: 12 }]}>{p.dong}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {mode === 'coord' && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" placeholder="위도 37.3169" placeholderTextColor={C.inkMute} style={[st.input, { flex: 1 }]} accessibilityLabel="위도" />
            <TextInput value={lng} onChangeText={setLng} keyboardType="numbers-and-punctuation" placeholder="경도 126.8229" placeholderTextColor={C.inkMute} style={[st.input, { flex: 1 }]} accessibilityLabel="경도" />
          </View>
        )}
        <View>
          <HomeMap key={mode} at={target ?? here} onPick={mode === 'map' ? (ll) => setPick({ lng: ll[0], lat: ll[1] }) : undefined} />
          {mode === 'map' && !pick && <View style={st.hint}><Text style={[T.tag, { color: '#fff' }]}>지도에서 동네 가운데를 콕 눌러요</Text></View>}
        </View>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <MapPin size={20} color={ok ? C.wine : C.inkMute} />
          <View style={{ flex: 1 }}>
            <Text style={T.cardTitle}>{mode === 'place' && chosen ? `${chosen.name} 주변` : label ?? (target ? '동 이름을 찾고 있어요' : '위치를 골라 주세요')}</Text>
            <Text style={[T.meta, { fontSize: 12 }]}>{target ? `${target.lat.toFixed(5)}, ${target.lng.toFixed(5)}` : ' '}</Text>
          </View>
        </Card>
        {target && !ok && <Text style={[T.meta, { color: C.danger }]}>안산 안에서만 동네를 정할 수 있어요.</Text>}
        <Button label={chapter ? '여기가 내 동네예요 · 다음' : adding ? '이 동네도 내 동네로 더하기' : '여기를 내 동네로 등록하기'} disabled={!ok} loading={saving} onPress={save} />
      </ScrollView>
    </KeyboardScreen>
  );
}

/** 동네 반경과 장소 핀을 보여 주는 작은 지도 */
function HomeMap({ at, places = [], onPick }: { at?: { lat: number; lng: number } | null; places?: PlaceSummary[]; onPick?: (ll: LL) => void }) {
  return (
    <View style={st.mapBox}>
      {at ? (
        <TownMap
          mapStyle={townStyle}
          initialView={{ center: [at.lng, at.lat], zoom: 12.2, pitch: 0, bearing: 0 }}
          trail={[]}
          trailColor={C.wine}
          areas={[{ id: 'home', coords: circle(at.lng, at.lat, RADIUS_M), fill: 'rgba(197,230,74,0.22)', line: 'rgba(96,17,26,0.5)', dashed: true }]}
          markers={[
            // 가까운 장소는 숫자 원으로 묶는다. 기록이 있는 묶음은 라임 테두리.
            ...cluster(places, 650).map((c) => ({ id: c.id, lngLat: [c.lng, c.lat] as LL, anchor: 'center' as const, children: c.items.length === 1
              ? <View style={[st.dot, c.items[0].recordCount > 0 && { backgroundColor: C.lime, borderColor: C.wine }]} />
              : <View style={[st.bubble, { width: 26 + Math.min(c.items.length, 20) * 1.2, height: 26 + Math.min(c.items.length, 20) * 1.2 }, c.items.some((x) => x.recordCount > 0) && { borderColor: C.lime }]}><Text style={[T.tag, { fontSize: 12, color: '#fff' }]}>{c.items.length}</Text></View> })),
            { id: 'me', lngLat: [at.lng, at.lat] as LL, anchor: 'center' as const, children: <View style={st.meDot} /> },
          ]}
          minZoom={10}
          attributionBottom={8}
          onReady={() => {}}
          onPress={(ll) => onPick?.(ll)}
          dragPan={!!onPick}
          onMove={() => {}}
          onIdle={() => {}}
        />
      ) : <ActivityIndicator color={C.wine} style={{ marginTop: 90 }} />}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={[T.stat, { color: C.wine }]}>{value.toLocaleString()}</Text>
      <Text style={[T.meta, { fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 6 },
  mode: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 42, borderRadius: R.pill, backgroundColor: C.wineTint },
  input: { height: 50, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.wineTint, fontFamily: F.semibold, fontSize: 16, color: C.ink },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: 'rgba(255,255,255,0.7)' },
  hint: { position: 'absolute', alignSelf: 'center', top: 12, height: 34, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(42,11,16,0.75)', justifyContent: 'center' },
  bubble: { borderRadius: 30, backgroundColor: C.wine, borderWidth: 2.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  homeChip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', maxWidth: 180 },
  homeOn: { backgroundColor: C.wine, borderColor: C.wine },
  homeAdd: { borderStyle: 'dashed', borderColor: 'rgba(96,17,26,0.35)', backgroundColor: 'transparent' },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.wineTint },
  mapBox: { height: 220, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F3ECE3' },
  meDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.wine, borderWidth: 3, borderColor: '#fff', boxShadow: '0 0 0 8px rgba(197,230,74,0.45)' } as object,
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: C.wine, borderWidth: 2, borderColor: '#fff' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.wineTint, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.lime },
  big: { flex: 1, padding: 16, gap: 8, borderRadius: 22, minHeight: 140 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: LAYOUT.side },
  polaroid: { width: 150, padding: 8, paddingBottom: 12, gap: 6, borderRadius: 10, backgroundColor: '#fff', boxShadow: '0 6px 16px rgba(60,10,16,0.12)' } as object,
  photo: { width: 134, height: 134, borderRadius: 4 },
  memo: { backgroundColor: C.wine, padding: 10, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
});
