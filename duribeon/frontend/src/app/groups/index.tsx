import { KeyboardScreen } from '@/components/KeyboardScreen';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, ChevronRight, KeyRound, Plus, Users, X } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DuriLoading } from '@/components/DuriSays';
import { Backdrop, Button, RoundButton } from '@/components/ui';
import { groups, normalizeDexCode, normalizeInviteCode, supportedDexEndpoints, type Group } from '@/data/groups';
import { useSession } from '@/store';
import { C, F, LAYOUT, R, T } from '@/theme';

type Sheet = 'create' | 'join' | 'shared';

export default function Groups() {
  const inset = useSafeAreaInsets();
  const accountId = useSession(s => s.user?.id);
  const [list, setList] = useState<Group[]>();
  const [loadError, setLoadError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const [sheet, setSheet] = useState<Sheet>();
  const [sharedAvailable, setSharedAvailable] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const active = useRef(false);
  const dexCode = normalizeDexCode(text);
  const viewingDex = sheet === 'shared' || (sheet === 'join' && !!dexCode);
  const inputLabel = sheet === 'create' ? '방 이름' : viewingDex ? '도감 공유 코드' : '초대 코드';
  const canSubmit = sheet === 'create' ? !!text.trim() : viewingDex ? !!dexCode : !!normalizeInviteCode(text);

  useFocusEffect(useCallback(() => {
    active.current = true;
    const controller = new AbortController();
    setList(undefined);
    setLoadError(undefined);
    groups.list(controller.signal)
      .then(data => { if (!controller.signal.aborted) setList(data); })
      .catch((e: Error) => { if (!controller.signal.aborted) setLoadError(e.message); });
    supportedDexEndpoints().then(({ read }) => { if (!controller.signal.aborted) setSharedAvailable(read); });
    return () => { active.current = false; controller.abort(); };
  }, [retry])); // eslint-disable-line react-hooks/exhaustive-deps -- 재시도 버튼은 같은 화면에서도 목록을 다시 조회한다.

  const open = (next: Sheet) => {
    setSheet(next);
    setText('');
    setError(undefined);
  };
  const submit = async () => {
    if (viewingDex) {
      if (dexCode) router.push({ pathname: '/groups/shared/[code]', params: { code: dexCode } });
    } else if (sheet === 'join') {
      const code = normalizeInviteCode(text);
      if (code) router.push({ pathname: '/invite/[code]', params: { code } });
    } else if (sheet === 'create' && text.trim() && !locked.current) {
      locked.current = true;
      setBusy(true);
      setError(undefined);
      try {
        const group = await groups.create(text);
        if (active.current && useSession.getState().user?.id === accountId) {
          setSheet(undefined);
          router.push({ pathname: '/groups/[id]', params: { id: String(group.id) } });
        }
      } catch (e) {
        if (active.current) setError(e instanceof Error ? e.message : '방을 만들지 못했어요.');
      } finally {
        locked.current = false;
        setBusy(false);
      }
    }
  };

  return (
    <KeyboardScreen style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView contentContainerStyle={[st.page, { paddingTop: inset.top + 8, paddingBottom: inset.bottom + 32 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <RoundButton kind="back" glass />
        <Text style={T.display}>내 방</Text>
        <View style={st.actions}>
          <Pressable disabled={busy} onPress={() => open('create')} accessibilityRole="button" style={[st.action, { backgroundColor: C.wine }]}>
            <Plus size={24} color={C.lime} /><Text style={[T.cardTitle, { color: '#fff' }]}>새 방 만들기</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={() => open('join')} accessibilityRole="button" style={[st.action, { backgroundColor: C.lime }]}>
            <KeyRound size={24} color={C.wine} /><Text style={[T.cardTitle, { color: C.wine }]}>초대 코드 입력</Text>
          </Pressable>
        </View>
        {!sheet && sharedAvailable && (
          <Pressable onPress={() => open('shared')} accessibilityRole="button" style={st.row}>
            <BookOpen size={20} color={C.wine} /><View style={{ flex: 1 }}><Text style={T.cardTitle}>다른 방의 도감 구경하기</Text><Text style={T.meta}>DX-로 시작하는 도감 공유 코드</Text></View><ChevronRight size={18} color={C.inkMute} />
          </Pressable>
        )}
        {sheet && <View style={st.sheet}>
          <View style={st.titleRow}>
            <Text style={T.section}>{inputLabel}{inputLabel === '초대 코드' ? ' 6자리' : ''}</Text>
            <Pressable disabled={busy} onPress={() => setSheet(undefined)} hitSlop={10} accessibilityRole="button" accessibilityLabel="닫기"><X size={20} color={C.inkSub} /></Pressable>
          </View>
          <TextInput key={sheet} value={text} onChangeText={setText} editable={!busy} autoFocus maxLength={sheet === 'create' ? 30 : 12}
            autoCapitalize={sheet === 'create' ? 'none' : 'characters'} autoCorrect={false}
            placeholder={sheet === 'create' ? '예: 부산 여행' : sheet === 'shared' ? '예: DX-4F2K' : '예: K7Q2M9'} placeholderTextColor={C.inkMute}
            style={st.input} accessibilityLabel={inputLabel} />
          {!!error && <Text accessibilityLiveRegion="polite" style={[T.meta, { color: C.danger }]}>{error}</Text>}
          <Button label={sheet === 'create' ? '만들기' : viewingDex ? '도감 구경하기' : '초대 확인'} disabled={!canSubmit} loading={busy} onPress={submit} />
        </View>}
        <Text style={T.section}>참여 중인 방{list ? ` ${list.length}` : ''}</Text>
        {loadError ? <>
          <Text style={[T.meta, { color: C.danger }]}>{loadError}</Text>
          <Button tone="secondary" label="다시 불러오기" onPress={() => setRetry(n => n + 1)} />
        </> : !list ? <DuriLoading text="내 방을 불러오고 있어요" /> : list.length === 0 ?
          <Text style={T.body}>새 방을 만들거나 친구에게 받은 초대 코드를 입력해 보세요.</Text> :
          list.map(g => <Pressable key={g.id} onPress={() => router.push({ pathname: '/groups/[id]', params: { id: String(g.id) } })} accessibilityRole="button" style={st.row}>
            <View style={st.icon}><Users size={24} color={C.wine} /></View>
            <View style={{ flex: 1, gap: 3 }}><Text style={T.cardTitle} numberOfLines={1}>{g.name}</Text><Text style={T.meta}>멤버 {g.memberCount}명</Text></View>
            <ChevronRight size={18} color={C.inkMute} />
          </Pressable>)}
      </ScrollView>
    </KeyboardScreen>
  );
}

const st = StyleSheet.create({
  page: { paddingHorizontal: LAYOUT.side, gap: 16 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, padding: 16, gap: 8, borderRadius: 22 },
  sheet: { padding: 16, gap: 12, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)' },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { height: 54, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.wineTint, fontFamily: F.semibold, fontSize: 16, color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.85)' },
  icon: { width: 50, height: 50, borderRadius: 16, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
});
