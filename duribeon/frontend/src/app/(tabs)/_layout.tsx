import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { TabBar } from '@/components/TabBar';
import { clearInvite, pendingInvite } from '@/lib/roomInvite';
import { useSession } from '@/store';
import { C } from '@/theme';

export default function TabsLayout() {
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  // 알림·링크로 탭을 바로 열면 시작 화면을 거치지 않는다. 저장된 로그인을 다 읽은 뒤에 판단한다.
  useEffect(() => { if (!ready) useSession.getState().hydrate(); }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.cream }} />;
  if (!user) return <Redirect href="/start" />;
  return <SignedInTabs key={user.id} />;
}

function SignedInTabs() {
  const [checkedInvite, setCheckedInvite] = useState(false);
  useEffect(() => {
    let active = true;
    // 이메일·소셜 로그인과 가입은 모두 이곳으로 돌아온다. 참여는 초대 화면에서 다시 확인한다.
    (async () => {
      const code = await pendingInvite();
      if (!code || !active) return;
      await clearInvite();
      if (active) router.replace({ pathname: '/invite/[code]', params: { code } });
    })().catch(() => {}).finally(() => { if (active) setCheckedInvite(true); });
    return () => { active = false; };
  }, []);
  if (!checkedInvite) return <View style={{ flex: 1, backgroundColor: C.cream }} />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.cream }, animation: 'fade' }}>
      <Tabs.Screen name="map" />
      <Tabs.Screen name="timeline" />
      <Tabs.Screen name="dex" />
      <Tabs.Screen name="town" />
    </Tabs>
  );
}
