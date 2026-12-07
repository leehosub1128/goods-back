// 2D 지도 모아보기·펼쳐보기(Figma 02·03): 위에서 내려다본 지도에 장소별 기록 수를 원으로 모아 보여 주고,
// 숫자를 누르면 그 장소로 다가가 기록 사진이 원 둘레로 펼쳐진다. 아래 카드에 그 장소의 기억이 보인다.
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Minus, Plus, Trophy } from 'lucide-react-native';
import { Image } from 'expo-image';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TownMap } from '@/components/map/TownMap';
import { townStyle } from '@/components/map/style';
import type { MapMarker, TownMapHandle } from '@/components/map/types';
import { CATEGORY_ICON, LimeTag } from '@/components/Page';
import { GlassFill, RoundButton } from '@/components/ui';
import { repo } from '@/data/repo';
import { categoryOf, type Category, type DuriRecord, type PlaceSummary } from '@/data/types';
import { useHere } from '@/lib/location';
import { cluster } from '@/lib/cluster';
import { cellMeters, type BBox } from '@/lib/spotsView';
import { C, F, LAYOUT, R, T } from '@/theme';

export default function Map2D() {
  const inset = useSafeAreaInsets();
  const here = useHere();
  const map = useRef<TownMapHandle>(null);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [counts, setCounts] = useState<{ category: Category; records: number }[]>([]);
  const [zoom, setZoom] = useState(13);
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState<PlaceSummary>();
  const [recs, setRecs] = useState<DuriRecord[]>([]);

  useFocusEffect(useCallback(() => {
    const at = here ?? { lat: 37.31, lng: 126.83 };
    repo.nearbyPlaces(at).then(setPlaces).catch((e) => setError(e.message));
    repo.zones().then((zs) => setCounts(zs.flatMap((z) => z.counts))).catch(() => {});
  }, [here?.lat, here?.lng])); // eslint-disable-line react-hooks/exhaustive-deps

  const total = places.reduce((n, p) => n + p.recordCount, 0);
  const center = places.length ? { lat: places.reduce((n, p) => n + p.lat, 0) / places.length, lng: places.reduce((n, p) => n + p.lng, 0) / places.length } : here ?? { lat: 37.31, lng: 126.83 };
  const max = Math.max(1, ...places.map((p) => p.recordCount));

  // 지금 화면 범위(BBOX, 25% 여유)의 장소만 그리고, 줌에 맞춰 가까운 장소를 하나의 원으로 묶는다.
  // 예전에는 326곳을 한꺼번에 그려 원이 겹치고(기록 0인 곳까지) 지도가 무거웠다.
  const [view, setView] = useState<{ bbox: BBox; zoom: number }>();
  const markers = useMemo<MapMarker[]>(() => {
    const z = view?.zoom ?? zoom;
    const b = view?.bbox;
    const pad = b ? [(b[2] - b[0]) * 0.25, (b[3] - b[1]) * 0.25] : [0, 0];
    const visible = b ? places.filter((p) => p.lng >= b[0] - pad[0] && p.lng <= b[2] + pad[0] && p.lat >= b[1] - pad[1] && p.lat <= b[3] + pad[1]) : places;
    return cluster(visible, cellMeters(z, center.lat)).map((g): MapMarker => {
      if (g.items.length > 1) {
        const n = g.items.reduce((m, p) => m + p.recordCount, 0);
        return { id: g.id, lngLat: [g.lng, g.lat], anchor: 'center', onPress: () => map.current?.easeTo({ center: [g.lng, g.lat], zoom: Math.min(18, z + 1.8), duration: 500 }), children: <Group places={g.items.length} records={n} /> };
      }
      const p = g.items[0];
      return {
        id: p.id, lngLat: [p.lng, p.lat], anchor: 'center', onPress: () => expand(p),
        children: open?.id === p.id ? <Fan recs={recs} /> : p.recordCount ? <Cluster name={p.name} n={p.recordCount} scale={p.recordCount / max} /> : <Quiet name={p.name} label={z >= 15.5} />,
      };
    });
  }, [places, max, open, recs, view, center.lat]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 펼쳐보기: 그 장소로 다가가고 기록 사진을 둘레에 펼친다. 같은 원을 다시 누르면 접는다. */
  function expand(p: PlaceSummary) {
    if (open?.id === p.id) { setOpen(undefined); setRecs([]); return; }
    setOpen(p);
    setZoom(16);
    map.current?.easeTo({ center: [p.lng, p.lat], zoom: 16, duration: 600 });
    repo.placeRecords(p.id).then((rs) => setRecs(rs.filter((r) => r.visibility === 'public'))).catch(() => setRecs([]));
  }

  const zoomBy = (d: number) => { const z = Math.max(11, Math.min(18, zoom + d)); setZoom(z); map.current?.easeTo({ center: [center.lng, center.lat], zoom: z, duration: 400 }); };

  return (
    <View style={{ flex: 1, backgroundColor: '#F1E9DF' }}>
      {places.length > 0 && (
        <TownMap
          ref={map}
          mapStyle={townStyle}
          initialView={{ center: [center.lng, center.lat], zoom: 13, pitch: 0, bearing: 0 }}
          trail={[]}
          trailColor={C.wine}
          markers={markers}
          dragPan
          minZoom={11}
          attributionBottom={Math.max(inset.bottom, 30) + 200}
          onReady={() => {}}
          onPress={() => {}}
          onMove={() => {}}
          onIdle={() => {}}
          onView={(v) => { setView(v); setZoom(v.zoom); }}
        />
      )}

      <View style={[st.top, { top: inset.top + 8 }]}>
        <RoundButton kind="back" glass />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={st.seg}>
            <GlassFill radius={R.pill} />
            <Pressable onPress={() => router.back()} style={st.segItem} accessibilityRole="button"><Text style={[T.tag, { fontSize: 14, color: C.inkSub }]}>3D</Text></Pressable>
            <View style={[st.segItem, { backgroundColor: C.wine }]}><Text style={[T.tag, { fontSize: 14, color: '#fff' }]}>2D 지도</Text></View>
          </View>
        </View>
        <Pressable onPress={() => router.navigate('/town')} style={st.topBtn} accessibilityRole="button"><GlassFill radius={R.pill} /><Trophy size={15} color={C.ink} /><Text style={[T.tag, { fontSize: 13, color: C.ink }]}>TOP</Text></Pressable>
      </View>

      <View style={[st.zoom, { top: inset.top + 300 }]}>
        <GlassFill radius={22} />
        <Pressable onPress={() => zoomBy(1)} style={st.zoomBtn} accessibilityLabel="확대"><Plus size={22} color={C.ink} /></Pressable>
        <View style={{ height: 1, marginHorizontal: 10, backgroundColor: C.line }} />
        <Pressable onPress={() => zoomBy(-1)} style={st.zoomBtn} accessibilityLabel="축소"><Minus size={22} color={C.ink} /></Pressable>
      </View>

      {open ? (
        <View style={[st.card, { bottom: Math.max(inset.bottom, 20) + 14 }]}>
          <GlassFill radius={26} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[T.meta, { fontSize: 12 }]}>펼쳐 보는 중 · 다시 누르면 모아져요</Text>
              <Text style={[T.section, { fontSize: 19 }]}>{open.name} · 기억 {recs.length}개</Text>
            </View>
            <LimeTag label="펼쳐 보기" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {recs.map((r) => (
              <View key={r.id} style={st.rec}>
                <GlassFill radius={16} />
                <Text style={[T.tag, { fontSize: 11, color: C.wine }]}>{r.observedYear} · {r.authorNick}</Text>
                <Text style={[T.meta, { fontSize: 12, color: C.ink }]} numberOfLines={2}>{r.story}</Text>
              </View>
            ))}
            {!recs.length && <Text style={T.meta}>아직 공개된 기억이 없어요</Text>}
          </ScrollView>
          <Pressable onPress={() => router.push(`/place/${open.id}`)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', minHeight: 32 }}>
            <Text style={[T.tag, { color: C.wine, fontSize: 13 }]}>장소 이야기 보기</Text><ChevronRight size={16} color={C.wine} />
          </Pressable>
        </View>
      ) : (
      <View style={[st.card, { bottom: Math.max(inset.bottom, 20) + 14 }]}>
        <GlassFill radius={26} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[T.meta, { fontSize: 12 }]}>숫자를 누르면 펼쳐져요</Text>
            <Text style={[T.section, { fontSize: 19 }]}>{error ?? `보이는 지역 기록 ${total}개`}</Text>
          </View>
          <LimeTag label="모아 보기" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(counts.length ? counts : []).map((c) => {
            const Icon = CATEGORY_ICON[c.category];
            return (
              <View key={c.category} style={st.count}>
                <GlassFill radius={18} />
                <Icon size={14} color={C.ink} />
                <View><Text style={[T.tag, { fontSize: 12, color: C.ink }]}>{categoryOf(c.category).label.split('·')[0]}</Text><Text style={[T.tag, { fontSize: 13, color: C.ink, fontFamily: F.bold }]}>{c.records}</Text></View>
              </View>
            );
          })}
          {!counts.length && <Text style={T.meta}>아직 공개 기록이 없어요</Text>}
        </ScrollView>
      </View>
      )}
    </View>
  );
}

/** 펼친 원: 가운데 숫자 원 둘레로 기록 사진이 둥글게 놓인다. */
function Fan({ recs }: { recs: DuriRecord[] }) {
  const R0 = 64;
  const shown = recs.slice(0, 8);
  return (
    <View style={{ width: R0 * 2 + 60, height: R0 * 2 + 60, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: R0 * 2 + 40, height: R0 * 2 + 40, borderRadius: R0 + 20, backgroundColor: 'rgba(197,230,74,0.18)', borderWidth: 1, borderColor: 'rgba(197,230,74,0.7)' }} />
      <View style={[st.core, { position: 'absolute', left: R0 + 30 - 23, top: R0 + 30 - 23, zIndex: 2 }]}><Text style={{ fontFamily: F.bold, fontSize: 18, color: '#fff' }}>{recs.length}</Text></View>
      {shown.map((r, i) => {
        const a = (i / Math.max(1, shown.length)) * Math.PI * 2 - Math.PI / 2;
        return (
          <Animated.View key={r.id} entering={ZoomIn.delay(i * 50).springify().damping(14).reduceMotion(ReduceMotion.System)} style={[st.fanItem, { left: R0 + 30 - 22 + Math.cos(a) * R0, top: R0 + 30 - 22 + Math.sin(a) * R0 }]}>
            {r.photo ? <Image source={r.photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={[T.tag, { fontSize: 10, color: C.wine }]}>{r.observedYear}</Text>}
          </Animated.View>
        );
      })}
    </View>
  );
}

/** 묶음: 흰 테두리 와인 원에 장소 수, 아래 작은 라임 알약에 기록 수 */
function Group({ places, records }: { places: number; records: number }) {
  const size = Math.min(64, 40 + Math.log2(places) * 7);
  return (
    <View style={{ alignItems: 'center', padding: 6 }} accessibilityLabel={`장소 ${places}곳, 기록 ${records}개, 눌러서 확대`}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: records ? C.wine : 'rgba(96,17,26,0.55)', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 12px rgba(60,10,16,0.25)' } as object}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: '#fff' }}>{places}</Text>
        <Text style={{ fontFamily: F.medium, fontSize: 8.5, color: 'rgba(255,255,255,0.8)', marginTop: -2 }}>곳</Text>
      </View>
      {records > 0 && <View style={{ marginTop: -8, paddingHorizontal: 7, height: 18, borderRadius: 9, backgroundColor: C.lime, borderWidth: 1.5, borderColor: '#fff', justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: 10, color: C.wine }}>기록 {records}</Text></View>}
    </View>
  );
}

/** 아직 기록이 없는 곳: 숫자 0 원 대신 작은 점(가까이서만 이름) */
function Quiet({ name, label }: { name: string; label: boolean }) {
  return (
    <View style={{ alignItems: 'center', padding: 8 }} accessibilityLabel={`${name}, 아직 기록 없음`}>
      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: 'rgba(96,17,26,0.45)', borderWidth: 2, borderColor: '#fff' }} />
      {label && <Text style={[T.tag, { fontSize: 10.5, color: C.inkSub, marginTop: 2 }]} numberOfLines={1}>{name}</Text>}
    </View>
  );
}

function Cluster({ name, n, scale }: { name: string; n: number; scale: number }) {
  const size = 48 + Math.round(scale * 22);
  return (
    <View style={{ alignItems: 'center', padding: 14 }} accessibilityLabel={`${name}, 기록 ${n}개`}>
      <Text style={[T.tag, { fontSize: 11, color: C.inkSub, marginBottom: 4 }]} numberOfLines={1}>{name}</Text>
      <View style={{ width: size + 26, height: size + 26, borderRadius: (size + 26) / 2, backgroundColor: 'rgba(197,230,74,0.18)', borderWidth: 1, borderColor: 'rgba(197,230,74,0.6)', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: n ? C.wine : 'rgba(96,17,26,0.35)', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px rgba(60,10,16,0.25)' } as object}>
          <Text style={{ fontFamily: F.bold, fontSize: 20, color: '#fff' }}>{n}</Text>
          <Text style={{ fontFamily: F.medium, fontSize: 9, color: 'rgba(255,255,255,0.85)' }} numberOfLines={1}>{name.slice(0, 5)}</Text>
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', left: LAYOUT.side - 4, right: LAYOUT.side - 4, flexDirection: 'row', alignItems: 'center' },
  seg: { flexDirection: 'row', padding: 5, gap: 4, borderRadius: R.pill },
  segItem: { height: 40, paddingHorizontal: 18, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  topBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: R.pill },
  zoom: { position: 'absolute', right: LAYOUT.side - 4, width: 50, borderRadius: 22 },
  zoomBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
  card: { position: 'absolute', left: LAYOUT.side - 4, right: LAYOUT.side - 4, padding: 16, gap: 12, borderRadius: 26 },
  rec: { width: 180, padding: 10, gap: 4, borderRadius: 16 },
  core: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.wine, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  fanItem: { position: 'absolute', width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 2.5, borderColor: '#fff', backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(60,10,16,0.25)' } as object,
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 52, paddingHorizontal: 14, borderRadius: 18 },
});
