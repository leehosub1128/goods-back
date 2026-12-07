import { KeyboardScreen } from '@/components/KeyboardScreen';
// 내 정보. 'UI 리프레시' 아티팩트의 내 기록이 바꾼 것(와인 숫자 카드) + 배지와 해금(완성도 고리, 3열 배지, 다음 해금 배너).
// 아래에 내가 남긴 기록(누르면 공개 범위·삭제·공유)과 닉네임·로그아웃·탈퇴.
import { Image } from 'expo-image';
import { RecordPhoto } from '@/components/RecordCard';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Lock, MapPinned, Pencil, RotateCcw, Shapes, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { MascotView } from '@/components/MascotView';
import { BottomPair, CATEGORY_ICON, GlassCard, GlassInput, P, PageBackdrop, PageHeader, Ring, SUB, WineCard, pageStyles } from '@/components/Page';
import { account, useSignedIn, BADGES, photoOf, recordStory, type Badge, type Card as RecordData, type Collection, type Mission } from '@/data/account';
import { CATEGORIES, categoryOf } from '@/data/types';
import { useSession } from '@/store';
import { usePrefs } from '@/lib/prefs';
import { C, F, LAYOUT } from '@/theme';

const BADGE_INFO: { key: Badge; icon: typeof Sparkles; how: string }[] = [
  { key: 'FIRST_DISCOVERY', icon: Sparkles, how: '첫 기록을 남겼어요' },
  { key: 'NEW_SPOTS', icon: MapPinned, how: '새 장소 담기' },
  { key: 'NEW_TYPES', icon: Shapes, how: '새 유형 모으기' },
  { key: 'REVISIT', icon: RotateCcw, how: '같은 장소 재방문' },
];

/** 마이페이지. 탭 화면 오른쪽 위 버튼으로 연다(/me). */
export default function MeScreen() {
  return <MyPage />;
}

export function MyPage({ inTab }: { inTab?: boolean }) {
  const play = usePrefs((s) => s.play);
  useEffect(() => { usePrefs.getState().load(); }, []);
  const user = useSignedIn();
  const [col, setCol] = useState<Collection>();
  const [mission, setMission] = useState<Mission>();
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState<{loginId:string; realName:string; phoneNumber:string}>();
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState<'nick' | 'out' | 'leave' | 'recovery'>();

  useFocusEffect(useCallback(() => {
    setError(undefined);
    account.collection().then(setCol).catch((e) => setError(e.message));
    account.missions().then((ms) => setMission(ms.find((m) => !m.complete) ?? ms[0])).catch(() => {});
  }, []));

  const saveNick = async () => {
    const next = nick.trim();
    if (!next || next === user?.nick) return setEditing(false);
    setBusy('nick');
    try {
      await account.rename(next);
      if (user) useSession.setState({ user: { ...user, nick: next } });
      setEditing(false);
    } catch (e) {
      Alert.alert('닉네임을 바꾸지 못했어요', (e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const logout = async () => {
    setBusy('out');
    await account.logout();
    await useSession.getState().signOut();
    router.replace('/start');
  };

  const leave = () =>
    Alert.alert('두리번을 떠날까요?', '계정과 내가 남긴 기록이 모두 지워지고 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '탈퇴',
        style: 'destructive',
        onPress: async () => {
          setBusy('leave');
          try {
            await account.leave();
            await useSession.getState().signOut();
            router.replace('/start');
          } catch (e) {
            setBusy(undefined);
            Alert.alert('탈퇴하지 못했어요', (e as Error).message);
          }
        },
      },
    ]);

  const records = col?.cards ?? []; // 서버는 확정한 기록만 준다
  const publicCount = records.filter((c) => c.is_public).length;
  const likes = records.reduce((n, c) => n + (c.likeCount ?? 0), 0);
  const pct = col?.totalSpots ? Math.round((col.spotCount / col.totalSpots) * 100) : 0;
  const clipPaths = records.flatMap(c => c.video_url ?? []);
  const spotsOf = (k: string) => new Set(records.filter((c) => c.category === k).map((c) => c.spot_id)).size;
  const total = col?.totalSpots || 1;

  if (recovery) {
    const save = async () => {
      setBusy('recovery'); setError(undefined);
      try {
        const loginId=recovery.loginId.trim(), realName=recovery.realName.trim(), phoneNumber=recovery.phoneNumber;
        await account.recoveryInfo(loginId,realName,phoneNumber);
        if (user) useSession.setState({user:{...user,loginId:loginId.toLowerCase(),realName,phoneNumber}});
        setRecovery(undefined);
      } catch(e) { setError((e as Error).message); } finally { setBusy(undefined); }
    };
    return <KeyboardScreen><PageBackdrop /><PageHeader title="계정 복구 정보" kind="back" />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingHorizontal:LAYOUT.side,paddingBottom:130,gap:12}}>
        <Text style={P.small}>아이디 찾기에 사용할 본명과 전화번호를 등록해요.</Text>
        <GlassInput><TextInput style={pageStyles.input} accessibilityLabel="아이디" placeholder="아이디" editable={!user?.loginId} value={recovery.loginId} onChangeText={loginId=>setRecovery({...recovery,loginId})} /></GlassInput>
        <GlassInput><TextInput style={pageStyles.input} accessibilityLabel="본명" placeholder="본명" value={recovery.realName} onChangeText={realName=>setRecovery({...recovery,realName})} maxLength={80} /></GlassInput>
        <GlassInput><TextInput style={pageStyles.input} accessibilityLabel="전화번호" placeholder="전화번호" keyboardType="phone-pad" value={recovery.phoneNumber} onChangeText={v=>setRecovery({...recovery,phoneNumber:v.replace(/\D/g,'')})} maxLength={15} /></GlassInput>
        {!!error && <Text style={P.small}>{error}</Text>}
      </ScrollView>
      <BottomPair secondary={{label:'취소',onPress:()=>setRecovery(undefined)}} primary={{label:'저장',loading:busy==='recovery',disabled:!recovery.loginId.trim() || !recovery.realName.trim() || !/^\d{9,15}$/.test(recovery.phoneNumber),onPress:save}} />
    </KeyboardScreen>;
  }
  if (editing)
    return (
      <KeyboardScreen>
        <PageBackdrop />
        <PageHeader kicker="이웃에게 보이는 이름" title="닉네임 바꾸기" kind="back" />
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: 130, gap: 6 }}>
          <Text style={P.label}>닉네임</Text>
          <GlassInput>
            <TextInput value={nick} onChangeText={setNick} maxLength={40} autoFocus returnKeyType="done" onSubmitEditing={saveNick} style={pageStyles.input} accessibilityLabel="새 닉네임" />
          </GlassInput>
          <Text style={P.small}>최대 40자. 내 기록에 이 이름이 보여요.</Text>
        </ScrollView>
        <BottomPair secondary={{ label: '취소', onPress: () => setEditing(false) }} primary={{ label: '저장', loading: busy === 'nick', disabled: !nick.trim(), onPress: saveNick }} />
      </KeyboardScreen>
    );

  return (
    <View style={{ flex: 1 }}>
      <PageBackdrop cream={0.6} />
      <PageHeader kicker={user?.loginId ? `@${user.loginId}` : user?.email} title={user?.nick ?? '마이페이지'} kind={inTab ? 'none' : 'back'} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: inTab ? 130 : 60, gap: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => { setNick(user?.nick ?? ''); setEditing(true); }} style={st.editLink}>
          <Pencil size={13} color={C.wine} />
          <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: C.wine }}>닉네임 바꾸기</Text>
        </Pressable>

        {/* 내 기록이 바꾼 것 */}
        <WineCard style={{ gap: 14 }}>
          <Text style={P.wineTitle}>{records.length ? '내 기록으로\n동네 도감이 채워지고 있어요' : '첫 기록을 남기면\n동네 도감이 채워져요'}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <WineStat value={records.length} label="남긴 기록" />
            <WineStat value={publicCount} label="이웃과 나눔" />
            <WineStat value={likes} label="받은 좋아요" />
          </View>
        </WineCard>

        {/* 도감 완성도 */}
        <GlassCard style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: F.medium, fontSize: 12.5, color: SUB }}>도감 완성도</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 30, lineHeight: 34, letterSpacing: -1, color: C.ink }}>
                {pct}<Text style={{ fontSize: 16 }}>%</Text>
              </Text>
            </View>
            <View style={st.duri}><MascotView mode="idle" shadow={false} arrows={false} style={{ width: 46, height: 46 }} /></View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {CATEGORIES.map((k) => {
              const Icon = CATEGORY_ICON[k.key];
              const n = spotsOf(k.key);
              return (
                <View key={k.key} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                  <Ring value={n / total}>
                    <Icon size={18} color={n ? C.wine : '#A8918F'} strokeWidth={1.9} />
                  </Ring>
                  <Text style={{ fontFamily: F.semibold, fontSize: 10.5, color: C.ink }} numberOfLines={1}>{k.label.split('·')[0]}</Text>
                  <Text style={{ fontFamily: F.medium, fontSize: 10, color: SUB }}>{n}/{col?.totalSpots ?? 0}</Text>
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* 배지 */}
        <Text style={[P.section, { marginTop: 6 }]}>배지 {col?.badges.length ?? 0} / {BADGE_INFO.length}</Text>
        <View style={st.badges}>
          {BADGE_INFO.map((b) => {
            const on = !!col?.badges.includes(b.key);
            const Icon = on ? b.icon : Lock;
            return (
              <View key={b.key} style={st.badge} accessibilityLabel={`${BADGES[b.key]} ${on ? '받음' : '아직'}`}>
                <View style={[st.badgeDot, on ? st.badgeOn : st.badgeOff]}>
                  <Icon size={on ? 24 : 18} color={on ? C.lime : '#A8918F'} strokeWidth={on ? 2 : 1.8} />
                </View>
                <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: on ? C.ink : SUB }}>{BADGES[b.key]}</Text>
                <Text style={{ fontFamily: F.medium, fontSize: 10.5, lineHeight: 14, color: SUB, textAlign: 'center' }}>{b.how}</Text>
              </View>
            );
          })}
        </View>

        {/* 다음 해금: 함께 채우기 */}
        {mission && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/missions')} style={st.banner}>
            <View style={st.bannerIcon}><MapPinned size={20} color={C.wine} /></View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={P.wineMeta}>함께 채우기 · {mission.progress} / {mission.target}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 15, color: '#fff', letterSpacing: -0.3 }} numberOfLines={1}>{mission.title}</Text>
              <View style={st.bannerTrack}><View style={[st.bannerFill, { width: `${(mission.progress / Math.max(1, mission.target)) * 100}%` }]} /></View>
            </View>
            <ChevronRight size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
        )}

        {error && <Text style={[P.small, { color: C.danger }]}>{error}</Text>}

        {/* 내 기록 */}
        <Text style={[P.section, { marginTop: 8 }]}>내가 남긴 기록 {records.length}</Text>
        {col && !records.length && <Text style={P.small}>아직 남긴 기록이 없어요. 지도에서 장소를 찾아 첫 기록을 남겨 봐요.</Text>}
        {records.map((c) => <RecordRow clipPaths={clipPaths} key={c.id} c={c} />)}

        {/* 내 계정: 이름은 나에게만 보인다 */}
        <Text style={[P.section, { marginTop: 8 }]}>내 계정</Text>
        <GlassCard radius={18} style={{ padding: 4 }}>
          <AccountRow label="아이디" value={user?.loginId ? `@${user.loginId}` : '–'} />
          <AccountRow label="이름" value={user?.realName ?? '–'} note="나에게만 보여요" />
          <AccountRow label="닉네임" value={user?.nick ?? '–'} note="기록 옆에 보여요" onPress={() => { setNick(user?.nick ?? ''); setEditing(true); }} />
          <AccountRow label="이메일" value={user?.email ?? '–'} />
          <AccountRow label="전화번호" value={user?.phoneNumber || '복구 정보 등록하기'} onPress={()=>{setError(undefined);setRecovery({loginId:user?.loginId || '',realName:user?.realName || '',phoneNumber:user?.phoneNumber || ''});}} />
          <AccountRow label="비밀번호" value="재설정 메일로 바꾸기" onPress={() => router.push('/forgot')} last />
        </GlassCard>

        {/* 덧붙이는 기능: 탐험 놀이(퀘스트). 기본은 꺼져 있다 */}
        <Text style={[P.section, { marginTop: 8 }]}>덧붙이는 기능</Text>
        <GlassCard radius={18} style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>탐험 놀이</Text>
              <Text style={{ fontFamily: F.medium, fontSize: 12.5, lineHeight: 18, color: SUB }}>퀘스트·숨은 친구·동네 조각을 지도와 도감에 보여요. 끄면 기록과 감상만 남아요.</Text>
            </View>
            <Switch value={play} onValueChange={(v) => usePrefs.getState().set({ play: v })} trackColor={{ true: C.lime, false: 'rgba(96,17,26,0.15)' }} thumbColor={play ? C.wine : '#fff'} accessibilityLabel="탐험 놀이 켜기" />
          </View>
        </GlassCard>

        <View style={{ marginTop: 20, gap: 2, alignItems: 'center' }}>
          <Pressable accessibilityRole="button" onPress={logout} disabled={!!busy} style={st.textBtn}>
            <Text style={{ fontFamily: F.semibold, fontSize: 14, color: C.wine }}>{busy === 'out' ? '로그아웃 중…' : '로그아웃'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={leave} disabled={!!busy} style={st.textBtn}>
            <Text style={{ fontFamily: F.medium, fontSize: 13, color: SUB }}>{busy === 'leave' ? '정리하는 중…' : '탈퇴하기'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function AccountRow({ label, value, note, onPress, last }: { label: string; value: string; note?: string; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={[st.acct, !last && st.acctLine]}>
      <Text style={{ fontFamily: F.medium, fontSize: 13, color: SUB, width: 64 }}>{label}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: C.ink }} numberOfLines={1}>{value}</Text>
        {note ? <Text style={P.small}>{note}</Text> : null}
      </View>
      {onPress ? <ChevronRight size={18} color={SUB} /> : null}
    </Pressable>
  );
}

function WineStat({ value, label }: { value: number; label: string }) {
  return (
    <View style={st.wineStat}>
      <Text style={{ fontFamily: F.bold, fontSize: 22, color: '#fff', letterSpacing: -0.6 }}>{value}</Text>
      <Text style={{ fontFamily: F.medium, fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>{label}</Text>
    </View>
  );
}

function RecordRow({ c, clipPaths }: { c: RecordData; clipPaths: string[] }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.spot_name} 기록 보기`} onPress={() => router.push(`/record/${c.id}`)}>
      <GlassCard radius={18} style={st.row}>
        {c.video_url && c.photo_url ? <RecordPhoto clipPaths={clipPaths} src={photoOf(c)!} videoPath={c.video_url} style={st.thumb} /> : <Image source={photoOf(c)} contentFit="cover" style={st.thumb} />}
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={P.rowTitle} numberOfLines={1}>{recordStory(c).story || c.spot_name}</Text>
          <Text style={P.small} numberOfLines={1}>{c.spot_name} · {c.observed_on?.slice(5).replace('-', '.')} · {categoryOf(c.category).label}</Text>
        </View>
        {!c.is_public && <Lock size={15} color={SUB} accessibilityLabel="나만 보기" />}
        <ChevronRight size={18} color={SUB} />
      </GlassCard>
    </Pressable>
  );
}

const st = StyleSheet.create({
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', minHeight: 30, marginTop: -10 },
  wineStat: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', gap: 2 },
  duri: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  badge: { width: '33.33%', alignItems: 'center', gap: 6 },
  badgeDot: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  badgeOn: { backgroundColor: C.wine, boxShadow: '0 8px 18px rgba(96,17,26,0.3), inset 0 0 0 3px rgba(197,230,74,0.7)' } as object,
  badgeOff: { backgroundColor: 'rgba(255,255,255,0.35)', borderWidth: 1.5, borderColor: 'rgba(96,17,26,0.2)', borderStyle: 'dashed' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22, backgroundColor: C.wine, boxShadow: '0 14px 30px rgba(96,17,26,0.3)' } as object,
  bannerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  bannerTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', marginTop: 4 },
  bannerFill: { height: 4, borderRadius: 2, backgroundColor: C.lime },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: C.wineTint },
  acct: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8 },
  acctLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(96,17,26,0.12)' },
  textBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
});
