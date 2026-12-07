import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useSession } from '@/store';
import { C } from '@/theme';

export default function Index() {
  const { user, ready, hydrate } = useSession();
  useEffect(() => { if (!ready) hydrate(); }, [ready, hydrate]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.cream }} />;
  return <Redirect href={user ? '/map' : '/start'} />;
}
