import { router } from 'expo-router';
import { BookOpen, ChevronRight, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { groups, normalizeDexCode, type GroupDetail } from '@/data/groups';
import { C, F, LAYOUT, R, T } from '@/theme';

export function GroupDexSharing({ g, onChange }: { g: GroupDetail & Required<Pick<GroupDetail, 'shareCode' | 'following'>>; onChange: (g: GroupDetail) => void }) {
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const toggle = async () => {
    setBusy(true); setError(undefined);
    try { const r = await groups.sharing(String(g.id), !g.shareCode); onChange({ ...g, shareCode: r.shareCode }); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const share = () => g.shareCode && Share.share({ message: `두리번 '${g.name}'의 우리 도감을 구경해요! 앱 ‘내 방’에서 공유 코드 ${g.shareCode}를 넣어 보세요.` });
  const add = async () => {
    if (!normalizeDexCode(code)) return;
    setBusy(true); setError(undefined);
    try {
      const s = await groups.shared(code);
      await groups.follow(String(g.id), s.shareCode);
      onChange({ ...g, following: [...g.following.filter((f) => f.shareCode !== s.shareCode), { shareCode: s.shareCode, name: s.name, recordCount: s.recordCount, coverPhotoUrl: null }] });
      setCode('');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <View style={{ paddingHorizontal: LAYOUT.side, gap: 12 }}>
      <View style={st.shareBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={T.cardTitle}>다른 커뮤니티에 우리 도감 보여 주기</Text>
            <Text style={[T.meta, { fontSize: 12 }]}>공유 코드를 받은 커뮤니티가 우리 지도·도감을 구경해요. 도감 공유 코드는 보기 전용이에요.</Text>
          </View>
          <Switch value={!!g.shareCode} onValueChange={toggle} disabled={busy} trackColor={{ true: C.wine, false: 'rgba(96,17,26,0.18)' }} thumbColor="#fff" accessibilityLabel="우리 도감 공유" />
        </View>
        {g.shareCode && (
          <Animated.View entering={FadeIn} style={st.codeRow}>
            <Text style={[st.code, { fontSize: 22, letterSpacing: 3 }]}>{g.shareCode}</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={share} accessibilityRole="button" style={st.inviteBtn}><Share2 size={16} color={C.lime} /><Text style={[T.tag, { color: '#fff' }]}>코드 보내기</Text></Pressable>
          </Animated.View>
        )}
      </View>

      <Text style={T.section}>우리가 담은 다른 도감 {g.following.length}</Text>
      {g.following.map((f) => (
        <Pressable key={f.shareCode} onPress={() => router.push({ pathname: '/groups/shared/[code]', params: { code: f.shareCode } })} accessibilityRole="button" style={st.followRow}>
          <View style={st.followIcon}><BookOpen size={20} color={C.wine} /></View>
          <View style={{ flex: 1 }}>
            <Text style={T.cardTitle} numberOfLines={1}>{f.name}의 도감</Text>
            <Text style={[T.meta, { fontSize: 12 }]}>장면 {f.recordCount}개 · {f.shareCode}</Text>
          </View>
          <ChevronRight size={18} color={C.inkMute} />
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} placeholder="공유 코드 넣기 · 예: DX-4F2K" placeholderTextColor={C.inkMute} style={[st.codeInput, { flex: 1 }]} accessibilityLabel="공유 코드" />
        <Pressable onPress={add} disabled={busy || !normalizeDexCode(code)} accessibilityRole="button" style={[st.addBtn, (!normalizeDexCode(code) || busy) && { opacity: 0.5 }]}><Text style={[T.tag, { color: '#fff' }]}>담기</Text></Pressable>
      </View>
      {error && <Text style={[T.meta, { color: C.danger }]}>{error}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  shareBox: { padding: 16, gap: 12, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)' },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: 'rgba(197,230,74,0.3)' },
  followRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.85)' },
  followIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.wineTint, alignItems: 'center', justifyContent: 'center' },
  codeInput: { height: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.wineTint, fontFamily: F.semibold, fontSize: 15, color: C.ink },
  addBtn: { height: 48, paddingHorizontal: 18, borderRadius: 14, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  code: { fontFamily: F.bold, fontSize: 26, letterSpacing: 6, color: C.wine },
  inviteBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.wine },
});
