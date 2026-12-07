import { KeyboardScreen } from '@/components/KeyboardScreen';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading } from '@/components/DuriSays';
import { GroupDex } from '@/components/GroupDex';
import { GroupDexSharing } from '@/components/GroupDexSharing';
import { Avatar, Backdrop, Button, RoundButton, Segment } from '@/components/ui';
import { groups, hasDexSharing, type GroupDetail } from '@/data/groups';
import { ApiError } from '@/lib/api';
import { invitationMessage } from '@/lib/roomInvite';
import { useSession } from '@/store';
import { C, F, LAYOUT, R, T } from '@/theme';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const accountId = useSession(s => s.user?.id);
  const inset = useSafeAreaInsets();
  const [group, setGroup] = useState<GroupDetail>();
  const [error, setError] = useState<string>();
  const [shareError, setShareError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const [tab, setTab] = useState<'members' | 'dex'>('members');
  useFocusEffect(useCallback(() => {
    setGroup(undefined);
    setError(undefined);
    setShareError(undefined);
    if (!id || !/^\d+$/.test(id)) { setError('방 주소를 확인해 주세요.'); return; }
    const controller = new AbortController();
    groups.detail(id, controller.signal)
      .then(data => { if (!controller.signal.aborted) setGroup(data); })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e instanceof ApiError && (e.status === 404 || e.status === 403)
          ? '이 방을 볼 수 없어요. 초대를 받아 참여했는지 확인해 주세요.' : e.message);
      });
    return () => controller.abort();
  }, [id, retry])); // eslint-disable-line react-hooks/exhaustive-deps -- 재시도 버튼은 같은 방도 다시 조회한다.

  const invite = async () => {
    if (!group) return;
    setShareError(undefined);
    const message = invitationMessage(group.name, group.inviteCode);
    try {
      if (Platform.OS === 'web' && !navigator.share) {
        await navigator.clipboard.writeText(message);
        setShareError('초대 링크와 코드를 복사했어요.');
      } else await Share.share({ message });
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setShareError('공유 창을 열지 못했어요. 위의 초대 코드를 길게 눌러 복사해 주세요.');
    }
  };
  return (
    <KeyboardScreen>
      <Backdrop />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[st.page, { paddingTop: inset.top + 8, paddingBottom: inset.bottom + 24 }]}>
        <RoundButton kind="back" glass onPress={() => router.canGoBack() ? router.back() : router.replace('/groups')} />
        {error ? <>
          <Text style={T.body}>{error}</Text>
          <Button label="다시 시도" onPress={() => setRetry(n => n + 1)} />
          <Button tone="ghost" label="내 방 목록" onPress={() => router.replace('/groups')} />
        </> : !group ? <DuriLoading text="방 정보를 불러오고 있어요" /> : <>
          <Text style={T.display}>{group.name}</Text>
          {group.records.length > 0 && <View style={{gap:8}}><Text style={T.section}>우리 방 스토리</Text>
            {group.records.map(r=><Button key={r.id} tone="ghost" label={r.authorNick+' · '+r.story} onPress={()=>router.push(('/record/'+r.id) as `/record/${string}`)} />)}
          </View>}
          <View style={st.invite}>
            <Text style={T.cardTitle}>초대 코드</Text>
            <Text selectable style={st.code}>{group.inviteCode}</Text>
            <Button label="초대 링크 보내기" icon={<Share2 size={17} color="#fff" />} onPress={invite} />
            {!!shareError && <Text accessibilityLiveRegion="polite" style={T.meta}>{shareError}</Text>}
          </View>
          {(hasDexSharing(group) || group.records.length > 0) &&
            <Segment value={tab} onChange={setTab} items={[{ key: 'members', label: '멤버' }, { key: 'dex', label: '우리 도감' }]} />}
          {tab === 'dex' && (hasDexSharing(group) || group.records.length > 0) ? <>
            <GroupDex records={group.records} />
            {hasDexSharing(group) && <GroupDexSharing key={group.id} g={group} onChange={next => setGroup(current => current?.id === next.id ? next : current)} />}
          </> : <>
            <Text style={T.section}>멤버 {group.memberCount}명</Text>
            {group.members.map(m => (
            <View key={m.id} style={st.member}>
              <Avatar nick={m.nickname} me={m.id === accountId} />
              <Text style={[T.body, { flex: 1 }]}>{m.nickname}</Text>
              {m.role === 'OWNER' && <Text style={T.meta}>방장</Text>}
            </View>
            ))}
          </>}
        </>}
      </ScrollView>
    </KeyboardScreen>
  );
}

const st = StyleSheet.create({
  page: { paddingHorizontal: LAYOUT.side, gap: 16 },
  invite: { gap: 10, padding: 18, borderRadius: R.md, backgroundColor: 'rgba(197,230,74,0.35)' },
  code: { fontFamily: F.bold, fontSize: 28, letterSpacing: 5, color: C.wine },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
