import { KeyboardScreen } from '@/components/KeyboardScreen';
// 나의 장소 관리: 내가 만든 장소를 지도와 목록으로 보고, 새 장소를 만든다.
// 새 장소 위치는 ① 지금 위치 ② 지도에서 콕 찍기 ③ 좌표 직접 입력 중에서 고른다. 30m 안에 이미 장소가 있으면 서버가 그 장소에 잇는다.
// 서버는 일반 사용자에게 장소 수정·삭제를 열어 두지 않아서, 여기서는 '내 목록에서 빼기'만 한다(이웃 기록과 장소는 그대로).
import { router, useFocusEffect } from 'expo-router';
import { Camera, ChevronRight, Crosshair, MapPin, MousePointerClick, Plus, Trash2, Type, X } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading, DuriSays } from '@/components/DuriSays';
import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import type { LL, MapMarker, TownMapHandle } from '@/components/map/types';
import { Backdrop, Button, RoundButton } from '@/components/ui';
import { distanceM, repo } from '@/data/repo';
import type { PlaceSummary } from '@/data/types';
import { useHere } from '@/lib/location';
import { useMyPlaces } from '@/lib/myPlaces';
import { C, EASE, F, LAYOUT, R, T } from '@/theme';

type Mode = 'here' | 'map' | 'coord';
const fmt = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`);
// 안산 근처만 받는다(엉뚱한 좌표로 장소가 생기지 않게)
const inAnsan = (lat: number, lng: number) => lat > 37.2 && lat < 37.42 && lng > 126.7 && lng < 126.95;

export default function MyPlaces() {
  const inset = useSafeAreaInsets();
  const here = useHere();
  const { ids, load, add, remove } = useMyPlaces();
  const [places, setPlaces] = useState<PlaceSummary[]>();
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<Mode>('here');
  const [name, setName] = useState('');
  const [pick, setPick] = useState<{ lat: number; lng: number }>();
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const map = useRef<TownMapHandle>(null);

  const refresh = useCallback(async () => {
    await load();
    const list = await Promise.all(useMyPlaces.getState().ids.map((id) => repo.place(id).catch(() => undefined)));
    setPlaces(list.filter(Boolean) as PlaceSummary[]);
  }, [load]);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // 새 장소가 놓일 좌표
  const target = useMemo(() => {
    if (mode === 'here') return here ? { lat: here.lat, lng: here.lng } : undefined;
    if (mode === 'map') return pick;
    const lat = Number(latText), lng = Number(lngText);
    return latText && lngText && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : undefined;
  }, [mode, here, pick, latText, lngText]);
  const targetOk = !!target && inAnsan(target.lat, target.lng);

  const create = async () => {
    if (!target || !name.trim()) return;
    if (!inAnsan(target.lat, target.lng)) { setError('안산 안의 좌표만 장소로 만들 수 있어요.'); return; }
    setBusy(true); setError(undefined);
    try {
      const zone = await repo.zoneFor(target);
      if (!zone) throw new Error('구역을 찾지 못했어요.');
      const r = await repo.resolve(name, zone, target);
      await add(String(r.id));
      setCreating(false); setName(''); setPick(undefined); setLatText(''); setLngText('');
      await refresh();
      if (!r.created) Alert.alert('이미 있는 장소에 이었어요', '30m 안에 이웃이 만든 장소가 있어서 그 장소를 내 목록에 담았어요.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const askRemove = (p: PlaceSummary) => Alert.alert(`${p.name}을(를) 목록에서 뺄까요?`, '장소와 이웃의 기록은 그대로 남아요. 내 목록에서만 빠져요.', [
    { text: '취소', style: 'cancel' },
    { text: '빼기', style: 'destructive', onPress: async () => { await remove(p.id); setPlaces((xs) => xs?.filter((x) => x.id !== p.id)); } },
  ]);

  const center: LL = target ? [target.lng, target.lat] : here ? [here.lng, here.lat] : [126.83, 37.31];
  const markers: MapMarker[] = [
    ...(places ?? []).map((p) => ({ id: p.id, lngLat: [p.lng, p.lat] as LL, anchor: 'center' as const, children: <View style={st.dot} /> })),
    ...(creating && target ? [{ id: 'new', lngLat: [target.lng, target.lat] as LL, children: <View style={{ alignItems: 'center' }}><View style={st.newTag}><Text style={[T.tag, { color: C.wine, fontSize: 12 }]}>{name.trim() || '새 장소'}</Text></View><MapPin size={40} color={C.wine} fill={C.lime} /></View> }] : []),
  ];

  return (
    <KeyboardScreen style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingBottom: 120, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 6 }}>
          <RoundButton kind="back" glass />
          <Text style={T.kicker}>나의 장소</Text>
          <Text style={T.display}>내가 이름 붙인{'\n'}동네 장소들</Text>
          <Text style={T.meta}>지도에 없던 곳에 이름을 붙이면 이웃도 그 자리에 기억을 남길 수 있어요.</Text>
        </View>

        {/* 지도: 내 장소들 + 만들 위치 */}
        <View style={st.mapBox}>
          <TownMap
            ref={map}
            key={creating ? 'c' : 'v'}
            mapStyle={townStyle}
            initialView={{ center, zoom: creating ? 16 : 13, pitch: 0, bearing: 0 }}
            trail={[]}
            trailColor={C.wine}
            markers={markers}
            dragPan
            minZoom={11}
            attributionBottom={8}
            onReady={() => {}}
            onPress={(ll) => { if (creating && mode === 'map') setPick({ lng: ll[0], lat: ll[1] }); }}
            onMove={() => {}}
            onIdle={() => {}}
          />
          {creating && mode === 'map' && !pick && <View style={st.hint}><Text style={[T.tag, { color: '#fff' }]}>지도에서 장소를 콕 눌러요</Text></View>}
        </View>

        {creating ? (
          <Animated.View entering={FadeInDown.duration(300).easing(EASE).reduceMotion(ReduceMotion.System)} style={st.panel}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={T.section}>새 장소 만들기</Text>
              <Pressable onPress={() => { setCreating(false); setError(undefined); }} hitSlop={10} accessibilityRole="button" accessibilityLabel="닫기"><X size={22} color={C.inkSub} /></Pressable>
            </View>
            <TextInput value={name} onChangeText={setName} maxLength={40} placeholder="장소 이름 · 예: 시장 입구 벤치" placeholderTextColor={C.inkMute} style={st.input} accessibilityLabel="장소 이름" />
            <Text style={[T.tag, { color: C.inkSub }]}>위치 정하기</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <ModeBtn on={mode === 'here'} icon={<Crosshair size={18} color={mode === 'here' ? C.lime : C.wine} />} label="지금 위치" onPress={() => setMode('here')} />
              <ModeBtn on={mode === 'map'} icon={<MousePointerClick size={18} color={mode === 'map' ? C.lime : C.wine} />} label="지도에서" onPress={() => setMode('map')} />
              <ModeBtn on={mode === 'coord'} icon={<Type size={18} color={mode === 'coord' ? C.lime : C.wine} />} label="좌표 입력" onPress={() => { setMode('coord'); if (!latText && target) { setLatText(target.lat.toFixed(6)); setLngText(target.lng.toFixed(6)); } }} />
            </View>
            {mode === 'coord' && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput value={latText} onChangeText={setLatText} keyboardType="numbers-and-punctuation" placeholder="위도 37.31690" placeholderTextColor={C.inkMute} style={[st.input, { flex: 1 }]} accessibilityLabel="위도" />
                <TextInput value={lngText} onChangeText={setLngText} keyboardType="numbers-and-punctuation" placeholder="경도 126.82290" placeholderTextColor={C.inkMute} style={[st.input, { flex: 1 }]} accessibilityLabel="경도" />
              </View>
            )}
            <View style={st.coordRow}>
              <MapPin size={16} color={targetOk ? C.wine : C.inkMute} />
              <Text style={[T.meta, { flex: 1, color: targetOk ? C.ink : C.inkMute }]}>
                {target ? `${target.lat.toFixed(5)}, ${target.lng.toFixed(5)}${here ? ` · 지금 위치에서 ${fmt(distanceM(here, target))}` : ''}` : mode === 'map' ? '지도에서 위치를 골라 주세요' : mode === 'coord' ? '위도와 경도를 넣어 주세요' : '지금 위치를 찾고 있어요'}
              </Text>
            </View>
            {target && !targetOk && <Text style={[T.meta, { color: C.danger }]}>안산 안의 좌표만 장소로 만들 수 있어요.</Text>}
            <Text style={[T.meta, { fontSize: 12 }]}>장소 이름과 위치는 공동 지도에 공개돼요. 30m 안에 이미 장소가 있으면 그 장소에 이어져요.</Text>
            {error && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
            <Button label="이 위치에 장소 만들기" disabled={!name.trim() || !targetOk} loading={busy} onPress={create} />
          </Animated.View>
        ) : (
          <View style={{ paddingHorizontal: LAYOUT.side }}>
            <Button label="새 장소 만들기" icon={<Plus size={18} color="#fff" />} onPress={() => { setCreating(true); setMode('here'); }} />
          </View>
        )}

        {/* 목록 */}
        <View style={{ paddingHorizontal: LAYOUT.side, gap: 10 }}>
          <Text style={T.section}>내가 만든 장소 {places?.length ?? 0}</Text>
          {places == null ? <DuriLoading /> : places.length === 0 ? (
            <DuriSays mode="look" text="아직 이름 붙인 장소가 없어요" sub="자주 가는 벤치, 골목 계단… 동네에서 나만 아는 곳에 이름을 붙여 보세요" />
          ) : places.map((p, i) => (
            <Animated.View key={p.id} entering={FadeInDown.delay(i * 50).duration(280).reduceMotion(ReduceMotion.System)} style={st.row}>
              <Pressable onPress={() => router.push(`/place/${p.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }} accessibilityRole="button">
                <View style={st.pin}><MapPin size={20} color={C.wine} fill={C.lime} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={T.cardTitle} numberOfLines={1}>{p.name}</Text>
                  <Text style={[T.meta, { fontSize: 12 }]}>{p.dong} · 기억 {p.recordCount}개{here ? ` · ${fmt(distanceM(here, p))}` : ''}</Text>
                </View>
                <ChevronRight size={18} color={C.inkMute} />
              </Pressable>
              <Pressable onPress={() => router.push({ pathname: '/capture', params: { placeId: p.id } })} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${p.name}에서 기록하기`} style={st.icon}><Camera size={18} color={C.wine} /></Pressable>
              <Pressable onPress={() => askRemove(p)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${p.name} 목록에서 빼기`} style={st.icon}><Trash2 size={18} color={C.inkSub} /></Pressable>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </KeyboardScreen>
  );
}

function ModeBtn({ on, icon, label, onPress }: { on: boolean; icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.mode, on && { backgroundColor: C.wine }]}>
      {icon}<Text style={[T.tag, { fontSize: 13, color: on ? '#fff' : C.wine }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  mapBox: { height: 260, marginHorizontal: LAYOUT.side, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F3ECE3' },
  dot: { width: 16, height: 16, borderRadius: 8, backgroundColor: C.wine, borderWidth: 3, borderColor: C.lime },
  newTag: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: '#fff', justifyContent: 'center', marginBottom: 2 },
  hint: { position: 'absolute', alignSelf: 'center', top: 12, height: 34, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(42,11,16,0.75)', justifyContent: 'center' },
  panel: { marginHorizontal: LAYOUT.side, padding: 16, gap: 12, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)' },
  input: { height: 52, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.wineTint, fontFamily: F.semibold, fontSize: 16, color: C.ink },
  mode: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: R.pill, backgroundColor: C.wineTint },
  coordRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12, borderRadius: 14, backgroundColor: C.wineTint },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.85)' },
  pin: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
});
