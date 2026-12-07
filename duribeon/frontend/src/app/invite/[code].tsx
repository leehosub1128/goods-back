import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading } from '@/components/DuriSays';
import { Backdrop, Button } from '@/components/ui';
import { groups, normalizeInviteCode } from '@/data/groups';
import { rememberInvite } from '@/lib/roomInvite';
import { useSession } from '@/store';
import { C, LAYOUT, T } from '@/theme';

export default function InviteScreen() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const code = normalizeInviteCode(params.code);
  const { ready, user } = useSession();
  useEffect(() => { if (!ready) useSession.getState().hydrate(); }, [ready]);
  if (!ready) return <DuriLoading />;
  return <Invitation key={`${user?.id ?? 'guest'}/${code}`} code={code} accountId={user?.id} nickname={user?.nick} />;
}

function Invitation({ code, accountId, nickname }: { code?: string; accountId?: string; nickname?: string }) {
  const inset = useSafeAreaInsets();
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const current = () => focused.current && useSession.getState().user?.id === accountId;
  // 이미 들어간 방이면 다시 참여를 묻지 않고 바로 방으로 안내한다.
  const [joinedId, setJoinedId] = useState<number>();
  useEffect(() => {
    if (!accountId || !code) return;
    const ac = new AbortController();
    groups.list(ac.signal).then(gs => setJoinedId(gs.find(g => g.inviteCode === code)?.id)).catch(() => {});
    return () => ac.abort();
  }, [accountId, code]);

  const accept = async () => {
    if (!code || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (accountId) {
        const group = await groups.join(code);
        if (current()) router.replace({ pathname: '/groups/[id]', params: { id: String(group.id) } });
      } else {
        await rememberInvite(code);
        if (current()) router.replace('/login');
      }
    } catch (e) {
      if (current()) setError(e instanceof Error ? e.message : '초대를 열지 못했어요. 다시 시도해 주세요.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={[st.page, { paddingTop: inset.top + 36, paddingBottom: inset.bottom + 24 }]}>
      <Backdrop />
      <Text style={T.display}>방 초대</Text>
      {code ? <>
        <Text style={T.body}>초대 코드 <Text style={[T.cardTitle, { color: C.wine }]}>{code}</Text></Text>
        <Text style={T.body}>{!accountId ? '로그인한 뒤 이 방에 참여할 수 있어요.'
          : joinedId ? `${nickname} 계정은 이미 이 방에 있어요.` : `${nickname} 계정으로 이 방에 참여할까요?`}</Text>
        {!!error && <Text accessibilityLiveRegion="polite" style={[T.meta, { color: C.danger }]}>{error}</Text>}
        {joinedId
          ? <Button label="방으로 가기" onPress={() => router.replace({ pathname: '/groups/[id]', params: { id: String(joinedId) } })} />
          : <Button label={accountId ? '이 방에 참여' : '로그인하기'} loading={busy} onPress={accept} />}
      </> : <Text style={T.body}>초대 링크의 코드가 올바르지 않아요. 보낸 사람에게 링크나 6자리 코드를 확인해 주세요.</Text>}
      <Button tone="ghost" label={accountId ? '내 방 목록' : '시작 화면으로'} disabled={busy} onPress={() => router.replace(accountId ? '/groups' : '/start')} />
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', paddingHorizontal: LAYOUT.side, gap: 18 },
});
