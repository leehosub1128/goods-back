// 디자인 규칙 6장 컴포넌트. 주 버튼은 화면당 하나, 하단 고정.
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, EASE, F, LAYOUT, R, T, shadowCard, shadowPrimary } from '@/theme';

/* ---------- 버튼 ---------- */
type BtnProps = {
  label: string;
  onPress?: () => void;
  tone?: 'primary' | 'secondary' | 'ghost';
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, tone = 'primary', icon, disabled, loading, style }: BtnProps) {
  const box = tone === 'primary' ? [st.primary, shadowPrimary] : tone === 'secondary' ? st.secondary : st.ghost;
  const color = tone === 'primary' ? '#fff' : tone === 'secondary' ? C.wine : C.inkSub;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [st.btn, box, (disabled || loading) && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.98 }] }, style]}
    >
      {loading ? <ActivityIndicator color={color} /> : icon}
      <Text style={[T.button, { color }, tone === 'ghost' && { fontFamily: F.medium, fontSize: 14 }]}>{label}</Text>
    </Pressable>
  );
}

/** 원형 버튼 44×44. 사진 위에서는 유리. */
export function RoundButton({ kind = 'back', glass, onPress }: { kind?: 'back' | 'close'; glass?: boolean; onPress?: () => void }) {
  const Icon = kind === 'back' ? ChevronLeft : X;
  const go = onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={kind === 'back' ? '뒤로' : '닫기'} onPress={go} style={st.round}>
      {glass ? <GlassFill radius={22} /> : <View style={[StyleSheet.absoluteFill, { borderRadius: 22, backgroundColor: C.surface }, shadowCard]} />}
      <Icon size={22} color={C.ink} strokeWidth={2} />
    </Pressable>
  );
}

/* ---------- 칩·태그·세그먼트 ---------- */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[st.chip, selected ? { backgroundColor: C.wine, borderColor: C.wine } : null]}
    >
      <Text style={[T.tag, { fontSize: 13, color: selected ? '#fff' : C.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** 태그 28: "라벨 값" */
export function Tag({ label, value, icon }: { label?: string; value: string; icon?: ReactNode }) {
  return (
    <View style={st.tag}>
      {icon}
      {label && <Text style={[T.tag, { fontFamily: F.medium, color: C.inkSub }]}>{label}</Text>}
      <Text style={[T.tag, { color: C.ink }]}>{value}</Text>
    </View>
  );
}

export function Segment<K extends string>({ items, value, onChange }: { items: { key: K; label: string; icon?: (on: boolean) => ReactNode }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={st.segTrack} accessibilityRole="radiogroup">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable key={it.key} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(it.key)} style={[st.segItem, on && [{ backgroundColor: C.surface }, shadowCard]]}>
            {it.icon?.(on)}
            <Text style={[T.tag, { fontSize: 14, color: on ? C.wine : C.inkSub }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- 면 ---------- */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.card, style]}>{children}</View>;
}

/** 유리 채움: backdrop blur 12, 흰색 25%, radius 16. 지도와 사진 위에 쓴다. */
/** 유리 재질은 세 단계만 쓴다(글래스 리디자인):
 *  clear 맑은 유리 — 지도·사진 위 상단 바, 칩, 원형 버튼 (흰 24%)
 *  milk  우윳빛 유리 — 입력칸·긴 글이 올라가는 시트, 장소 카드, 탭바 (크림 58%)
 *  night 밤 유리 — 스토리, 밤 지도, 사진 위 캡션 (와인빛 검정 30%)
 *  Android는 배경 흐림이 약해 같은 느낌이 나도록 막을 조금 더 짙게 깐다. */
export type GlassTone = 'clear' | 'milk' | 'night';
const GLASS: Record<GlassTone, { ios: string; android: string; border: string; hi: string; tint: 'light' | 'dark' }> = {
  clear: { ios: 'rgba(255,255,255,0.24)', android: 'rgba(255,255,255,0.66)', border: 'rgba(255,255,255,0.60)', hi: 'rgba(255,255,255,0.75)', tint: 'light' },
  milk: { ios: 'rgba(251,244,238,0.58)', android: 'rgba(251,246,240,0.84)', border: 'rgba(255,255,255,0.70)', hi: 'rgba(255,255,255,0.90)', tint: 'light' },
  night: { ios: 'rgba(30,10,14,0.30)', android: 'rgba(30,12,18,0.74)', border: 'rgba(255,255,255,0.28)', hi: 'rgba(255,255,255,0.25)', tint: 'dark' },
};
export function GlassFill({ radius = R.glass, dark, tone }: { radius?: number; dark?: boolean; tone?: GlassTone }) {
  const g = GLASS[tone ?? (dark ? 'night' : 'clear')];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <BlurView intensity={40} tint={g.tint} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'android' ? g.android : g.ios, borderRadius: radius, borderWidth: 1, borderColor: g.border }]} />
      {/* 윗면 하이라이트: 빛이 위에서 비치는 유리 가장자리 */}
      <View style={{ position: 'absolute', top: 1, left: radius * 0.6, right: radius * 0.6, height: 1, backgroundColor: g.hi }} />
    </View>
  );
}
export function Glass({ children, style, radius = R.glass, tone = 'clear' }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number; tone?: GlassTone }) {
  return (
    <View style={[{ borderRadius: radius }, style]}>
      <GlassFill radius={radius} tone={tone} />
      {children}
    </View>
  );
}
export function Backdrop({ photo }: { photo?: number | string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cream }]} />
      <Image source={photo ?? require('../../assets/critters/dandelion.png')} blurRadius={60} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(251,244,238,0.55)' }]} />
      <Glow color="rgba(96,17,26,0.10)" size={340} from={{ x: -120, y: 60 }} to={{ x: -60, y: 140 }} />
      <Glow color="rgba(197,230,74,0.22)" size={300} from={{ x: 200, y: 420 }} to={{ x: 140, y: 340 }} />
    </View>
  );
}

function Glow({ color, size, from, to }: { color: string; size: number; from: { x: number; y: number }; to: { x: number; y: number } }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 7000, easing: EASE, reduceMotion: ReduceMotion.System }), -1, true, undefined, ReduceMotion.System);
  }, [t]);
  const a = useAnimatedStyle(() => ({
    transform: [{ translateX: from.x + (to.x - from.x) * t.value }, { translateY: from.y + (to.y - from.y) * t.value }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color, filter: [{ blur: 60 }] } as ViewStyle, a]} />
  );
}

/* ---------- 머리·바닥 ---------- */
/** 탭 화면 머리: 동네명 kicker + 두 줄 display 제목 */
export function TabHeader({ kicker, title, right }: { kicker: string; title: string; right?: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: inset.top + LAYOUT.topGap, paddingHorizontal: LAYOUT.side, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={T.kicker}>{kicker}</Text>
        <Text style={T.display}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

/** 상세 화면 머리: 뒤로 버튼 + 가운데 nav-title */
export function NavBar({ title, glass, kind = 'back', right }: { title?: string; glass?: boolean; kind?: 'back' | 'close'; right?: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.nav, { paddingTop: inset.top + LAYOUT.topGap - 8 }]}>
      <RoundButton kind={kind} glass={glass} />
      <Text style={[T.section, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>{title}</Text>
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

/** 하단 고정 영역: 바닥에서 34, 위쪽 크림 페이드 */
export function BottomBar({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.bottom, { paddingBottom: Math.max(inset.bottom, LAYOUT.bottom) }]}>
      <LinearGradient pointerEvents="none" colors={['rgba(251,244,238,0)', C.cream]} style={{ position: 'absolute', left: 0, right: 0, top: -32, height: 32 }} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cream }]} />
      {children}
    </View>
  );
}

/* ---------- 아바타 ---------- */
export function Avatar({ nick, me, size = 32 }: { nick: string; me?: boolean; size?: number }) {
  const bg = me ? C.wine : C.avatar[[...nick].reduce((a, ch) => a + ch.charCodeAt(0), 0) % C.avatar.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[T.tag, { fontSize: size * 0.42, color: me ? '#fff' : C.wine }]}>{me ? '나' : [...nick][0]}</Text>
    </View>
  );
}

export const st = StyleSheet.create({
  btn: { height: 54, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  primary: { backgroundColor: C.wine },
  secondary: { backgroundColor: C.wineTint },
  ghost: { backgroundColor: 'transparent', height: 44 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tag: { height: 28, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: C.wineTint, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  segTrack: { flexDirection: 'row', padding: 4, borderRadius: R.sm, backgroundColor: C.wineTint, gap: 4 },
  segItem: { flex: 1, height: 44, borderRadius: R.sm - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  // 카드: 흰 판 대신 흐린 사진 위에 뜨는 반투명 유리 판(블러 없이 가볍게)
  card: { backgroundColor: 'rgba(255,255,255,0.58)', borderRadius: R.card, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', boxShadow: '0 8px 22px rgba(60,10,16,0.07)' } as object,
  nav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: LAYOUT.side - 4, paddingBottom: 8 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: LAYOUT.side, paddingTop: 8, gap: 4 },
});
