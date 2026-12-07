// 탭바: 유리 pill(지도·타임라인·도감·동네) + 오른쪽 wine 원형 카메라(62). 바닥에서 30. 카메라는 바로 찍고 한 줄 남기는 화면(/capture)으로 간다.
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { BookOpen, Camera, History, Map as MapIcon, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassFill } from '@/components/ui';
import { useIsNight } from '@/lib/night';
import { C, T, shadowCard, shadowPrimary } from '@/theme';

const ICON = { map: MapIcon, timeline: History, dex: BookOpen, town: Users } as const;
const LABEL = { map: '지도', timeline: '타임라인', dex: '도감', town: '동네' } as const;

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const inset = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const night = useIsNight() && state.routes[state.index]?.name === 'map';
  if (keyboardVisible) return null;
  return (
    <View style={[st.wrap, { bottom: Math.max(inset.bottom - 4, 30) }]} pointerEvents="box-none">
      <View style={[st.pill, shadowCard]}>
        <GlassFill radius={31} dark={night} />
        {state.routes.map((route, i) => {
          const name = route.name as keyof typeof ICON;
          const Icon = ICON[name];
          const on = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={LABEL[name]}
              onPress={() => { if (!on) navigateToTab(route.key); }}
              style={st.item}
            >
              <Icon size={22} color={on ? (night ? C.lime : C.wine) : night ? 'rgba(255,255,255,0.7)' : C.inkSub} strokeWidth={on ? 2.2 : 1.8} />
              <Text style={[T.tag, { fontSize: 11, color: on ? (night ? C.lime : C.wine) : night ? 'rgba(255,255,255,0.7)' : C.inkSub }]}>{LABEL[name]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="사진 찍고 한 줄 남기기" onPress={() => router.push('/capture')} style={[st.cam, shadowPrimary]}>
        <Camera size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  pill: { width: 296, height: 62, borderRadius: 31, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  item: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  cam: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
});
