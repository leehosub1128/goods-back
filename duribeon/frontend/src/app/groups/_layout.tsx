import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';

import { DuriLoading } from '@/components/DuriSays';
import { useSession } from '@/store';

export default function GroupsLayout() {
  const { user, ready } = useSession();
  useEffect(() => { if (!ready) useSession.getState().hydrate(); }, [ready]);
  if (!ready) return <DuriLoading />;
  if (!user) return <Redirect href="/login" />;
  return <Stack key={user.id} screenOptions={{ headerShown: false }} />;
}
