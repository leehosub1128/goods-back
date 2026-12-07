// 마이페이지 버튼: 탭 화면 오른쪽 위(지도는 위쪽 버튼 줄의 맨 오른쪽). 유리 원 안에 내 아바타.
import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar, GlassFill } from '@/components/ui';
import { useSession } from '@/store';

export function ProfileButton({ size = 44, dark }: { size?: number; dark?: boolean }) {
  const user = useSession((s) => s.user);
  if (!user) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="마이페이지" onPress={() => router.push('/me')} hitSlop={6} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <GlassFill radius={size / 2} dark={dark} />
      <Avatar nick={user.nick} me size={size - 10} />
    </Pressable>
  );
}
