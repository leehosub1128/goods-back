// 'UI 리프레시 초안' 아티팩트(Figma '앱 화면 · 기능별'과 같은 화면)의 공통 조각. 값은 아티팩트 HTML에서 그대로 옮겼다.
// 배경: 사진 blur 60 · 와인/라임 방사광 · 크림 막 / 유리: 흰 30% + blur 28 + 흰 0.5px 테두리 / 강조: 와인 카드 + 라임.
// 글자 굵기는 디자인 규칙대로 Bold(700)까지만 쓴다(아티팩트의 800은 700으로).
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Armchair, Building2, Leaf, Palette, Signpost } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { RoundButton } from '@/components/ui';
import type { Category } from '@/data/types';
import { C, F, LAYOUT } from '@/theme';

export const SUB = '#7A5B5E';
export const ON_LIME = '#2A3300';

export const CATEGORY_ICON: Record<Category, typeof Leaf> = {
  STREET: Signpost,
  BUILDING: Building2,
  ART: Palette,
  GREENERY: Leaf,
  FACILITY: Armchair,
};

/** 글자: 아티팩트 크기 그대로. */
export const P = {
  kicker: { fontFamily: F.bold, fontSize: 13, lineHeight: 18, color: SUB, letterSpacing: -0.3 },
  title: { fontFamily: F.bold, fontSize: 34, lineHeight: 40, color: C.ink, letterSpacing: -1.2 },
  navTitle: { fontFamily: F.bold, fontSize: 16, color: C.ink, letterSpacing: -0.3 },
  section: { fontFamily: F.bold, fontSize: 15, lineHeight: 21, color: C.ink, letterSpacing: -0.3 },
  rowTitle: { fontFamily: F.semibold, fontSize: 14.5, lineHeight: 20, color: C.ink, letterSpacing: -0.3 },
  body: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: C.ink, letterSpacing: -0.3 },
  small: { fontFamily: F.medium, fontSize: 11, lineHeight: 15, color: SUB, letterSpacing: -0.2 },
  label: { fontFamily: F.semibold, fontSize: 13, color: C.ink, letterSpacing: -0.3 },
  wineKicker: { fontFamily: F.semibold, fontSize: 12, color: C.lime, letterSpacing: -0.2 },
  wineTitle: { fontFamily: F.bold, fontSize: 19, lineHeight: 26, color: '#fff', letterSpacing: -0.4 },
  wineBody: { fontFamily: F.medium, fontSize: 12.5, lineHeight: 18, color: 'rgba(255,255,255,0.78)', letterSpacing: -0.2 },
  wineMeta: { fontFamily: F.medium, fontSize: 12, color: 'rgba(255,255,255,0.7)', letterSpacing: -0.2 },
} satisfies Record<string, TextStyle>;

/** 배경: 공원 사진 blur 60(채도 올림, 85%) + 왼쪽 아래 와인 빛 + 오른쪽 위 라임 빛 + 크림 막 55%. */
export function PageBackdrop({ cream = 0.55 }: { cream?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cream }]} />
      <Image source={require('../../assets/critters/ginkgo.png')} blurRadius={60} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.85, filter: [{ saturate: 1.7 }] } as object]} />
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="w" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#60111A" stopOpacity={0.3} />
            <Stop offset="0.7" stopColor="#60111A" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="l" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#C5E64A" stopOpacity={0.42} />
            <Stop offset="0.7" stopColor="#C5E64A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={-160} y={430} width={480} height={480} fill="url(#w)" />
        <Rect x="55%" y={-80} width={460} height={460} fill="url(#l)" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(251,244,238,${cream})` }]} />
    </View>
  );
}

/** 유리 면: 흰 30% · blur 28 · 흰 0.5px 테두리 · 위쪽 빛 한 줄 · 그림자. */
export function GlassFace({ radius, dark }: { radius: number; dark?: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <BlurView intensity={40} tint={dark ? 'dark' : 'light'} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, borderWidth: 0.5, backgroundColor: dark ? 'rgba(40,18,24,0.22)' : 'rgba(255,255,255,0.30)', borderColor: dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.62)', boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.8)' } as ViewStyle,
        ]}
      />
    </View>
  );
}

const glassShadow = { boxShadow: '0 8px 24px rgba(60,10,16,0.08)' } as ViewStyle;

/** 유리 카드. 큰 카드 22, 목록 줄 18, 작은 상자 16. */
export function GlassCard({ children, style, radius = 22 }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  return (
    <View style={[{ borderRadius: radius, padding: 16 }, glassShadow, style]}>
      <GlassFace radius={radius} />
      {children}
    </View>
  );
}

/** 작은 kicker + 큰 제목(왼쪽), 유리 원형 닫기/뒤로(오른쪽). */
export function PageHeader({ kicker, title, kind = 'close' }: { kicker?: string; title: string; kind?: 'back' | 'close' | 'none' }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.header, { paddingTop: Math.max(inset.top, 20) + 14 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        {kicker ? <Text style={P.kicker} numberOfLines={1}>{kicker}</Text> : null}
        <Text style={P.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      </View>
      {kind !== 'none' && <RoundButton kind={kind} glass />}
    </View>
  );
}

/** 가운데 제목 + 왼쪽 유리 원형 버튼(공유 카드처럼 내용이 주인공인 화면). */
export function PageNav({ title, kind = 'close', right }: { title: string; kind?: 'back' | 'close'; right?: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.nav, { paddingTop: Math.max(inset.top, 20) + 14 }]}>
      <RoundButton kind={kind} glass />
      <Text style={[P.navTitle, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>{title}</Text>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

/** 와인 강조 카드: 반경 22, 그림자 0 14 30. 화면에서 가장 중요한 한 가지. */
export function WineCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.wine, style]}>{children}</View>;
}

/** 라임 알약 태그. 유리 위는 55%, 사진·와인 위는 진하게. */
export function LimeTag({ label, solid, style }: { label: string; solid?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.lime, { backgroundColor: solid ? C.lime : 'rgba(197,230,74,0.55)' }, style]}>
      <Text style={{ fontFamily: F.bold, fontSize: 10, color: ON_LIME, letterSpacing: -0.2 }}>{label}</Text>
    </View>
  );
}

/** 라임 작은 버튼(와인 카드 안): 높이 32. */
export function LimeButton({ label, onPress, loading }: { label: string; onPress: () => void; loading?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={loading} style={({ pressed }) => [st.limeBtn, (pressed || loading) && { opacity: 0.7 }]}>
      <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: ON_LIME }}>{loading ? '두리가 찾는 중…' : label}</Text>
    </Pressable>
  );
}

/** 유리 알약 탭: 선택은 와인. size m=38(화면 탭), s=32(줄 안 선택). */
export function PillTabs<K extends string>({ items, value, onChange, size = 'm', style }: { items: { key: K; label: string }[]; value: K; onChange: (k: K) => void; size?: 'm' | 's'; style?: StyleProp<ViewStyle> }) {
  const h = size === 'm' ? 38 : 32;
  return (
    <View style={[{ height: h, borderRadius: h / 2, padding: 3, flexDirection: 'row', alignSelf: 'flex-start' }, glassShadow, style]} accessibilityRole="radiogroup">
      <GlassFace radius={h / 2} />
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.key)}
            style={{ justifyContent: 'center', paddingHorizontal: size === 'm' ? 16 : 10, borderRadius: (h - 6) / 2, backgroundColor: on ? C.wine : 'transparent' }}
          >
            <Text style={{ fontFamily: F.semibold, fontSize: size === 'm' ? 13 : 11.5, color: on ? '#fff' : SUB }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 하단 두 버튼(높이 54): 왼쪽 유리, 오른쪽 와인. 배경을 칠하지 않는다. */
export function BottomPair({ secondary, primary }: { secondary?: { label: string; onPress: () => void; disabled?: boolean }; primary: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean } }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={[st.bottom, { paddingBottom: Math.max(inset.bottom, LAYOUT.bottom) }]}>
      {secondary && (
        <Pressable accessibilityRole="button" onPress={secondary.onPress} disabled={secondary.disabled} style={({ pressed }) => [st.btn, glassShadow, { flex: 1 }, pressed && { transform: [{ scale: 0.98 }] }, secondary.disabled && { opacity: 0.4 }]}>
          <GlassFace radius={27} />
          <Text style={st.btnTxt}>{secondary.label}</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={primary.onPress}
        disabled={primary.disabled || primary.loading}
        style={({ pressed }) => [st.btn, st.primary, { flex: secondary ? 1.25 : 1 }, pressed && { transform: [{ scale: 0.98 }] }, (primary.disabled || primary.loading) && { opacity: 0.45 }]}
      >
        <Text style={[st.btnTxt, { color: '#fff' }]}>{primary.loading ? '잠시만요…' : primary.label}</Text>
      </Pressable>
    </View>
  );
}

/** 진행 고리 50: 유형별 도감 채움. */
export function Ring({ value, size = 50, stroke = 4, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(96,17,26,0.12)" strokeWidth={stroke} fill="rgba(255,255,255,0.35)" />
        {value > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.wine} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${len * Math.min(1, Math.max(0, value))} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </Svg>
      {children}
    </View>
  );
}

/** 4px 진행 막대(유리 위는 와인 채움). */
export function Bar({ value }: { value: number }) {
  return (
    <View style={st.track}>
      <View style={[st.fill, { width: `${Math.min(1, Math.max(0, value)) * 100}%` }]} />
    </View>
  );
}

/** 목록 줄 아이콘 원 40. */
export function IconDot({ children }: { children: ReactNode }) {
  return <View style={st.iconDot}>{children}</View>;
}

export const pageStyles = StyleSheet.create({
  /** 유리 입력칸: 높이 50, 반경 16, 글자 16. 바깥은 GlassFace로 감싼다. */
  inputBox: { height: 50, borderRadius: 16 },
  input: { flex: 1, paddingHorizontal: 16, fontFamily: F.medium, fontSize: 16, color: C.ink },
});

/** 유리 입력칸. */
export function GlassInput({ children }: { children: ReactNode }) {
  return (
    <View style={pageStyles.inputBox}>
      <GlassFace radius={16} />
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingLeft: LAYOUT.side, paddingRight: 16, paddingBottom: 14 },
  nav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10 },
  wine: { backgroundColor: C.wine, borderRadius: 22, padding: 16, gap: 10, boxShadow: '0 14px 30px rgba(96,17,26,0.3)' } as ViewStyle,
  lime: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  limeBtn: { height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: LAYOUT.side, paddingTop: 8 },
  btn: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: C.wine, boxShadow: '0 10px 24px rgba(96,17,26,0.3)' } as ViewStyle,
  btnTxt: { fontFamily: F.bold, fontSize: 16, color: C.ink, letterSpacing: -0.3 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(96,17,26,0.12)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.wine },
  iconDot: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(96,17,26,0.08)', alignItems: 'center', justifyContent: 'center' },
});
