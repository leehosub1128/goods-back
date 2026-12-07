import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { finishSocial } from '@/lib/social';
import { T } from '@/theme';

export default function OAuthReturn() {
  const {ticket} = useLocalSearchParams<{ticket?: string}>();
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    if (!ticket) setError('로그인이 취소되었어요.');
    else finishSocial(ticket).then(next => {
      if (mounted) router.replace(next === 'map' ? '/map' : '/login');
    }).catch(e => { if (mounted) setError(e.message); });
    return () => { mounted = false; };
  }, [ticket]);
  return <View style={{flex: 1, justifyContent: 'center', padding: 24, gap: 16}}>
    <Text style={T.body}>{error || '두리번에 로그인하고 있어요.'}</Text>
    {!!error && <Button label="로그인으로 돌아가기" onPress={() => router.replace('/login')} />}
  </View>;
}
