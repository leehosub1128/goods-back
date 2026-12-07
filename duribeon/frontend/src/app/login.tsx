import { KeyboardScreen } from '@/components/KeyboardScreen';
// 로그인
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, RoundButton } from '@/components/ui';
import { GlassSheet, SceneBackdrop } from '@/components/AuthScene';
import { MascotView } from '@/components/MascotView';
import { applyPendingHome } from '@/lib/pendingHome';
import { beginSocial, finishSocial, hasPendingManualLogin } from '@/lib/social';
import { useSession } from '@/store';
import { C, F, LAYOUT, T } from '@/theme';
import { formStyles as st } from '@/components/Form';

export default function Login() {
  const inset = useSafeAreaInsets();
  const logIn = useSession((s) => s.logIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const registration = useSession(s => s.socialRegistration);
  const [manual, setManual] = useState(false);
  const [ticket, setTicket] = useState('');
  useEffect(() => {
    let mounted = true;
    hasPendingManualLogin().then(pending => { if (mounted && pending) setManual(true); }).catch(() => {});
    return () => { mounted = false; };
  }, []);
  const complete = async (value: string) => {
    const next = await finishSocial(value);
    setManual(false);
    if (next === 'map') { await applyPendingHome(); router.replace('/map'); }
  };
  const social = async (provider?: 'kakao' | 'google') => {
    setError(undefined);
    setBusy(true);
    try {
      if (provider) {
        setManual(false);
        setTicket('');
        const value = await beginSocial(provider, () => setManual(true));
        if (value) await complete(value);
      } else await complete(ticket.trim());
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await logIn(email.trim(), password);
      await applyPendingHome(); // 시작 이야기에서 동네를 고르고 들어왔다면 그 동네를 이 계정에(이미 있으면 그대로)
      // 시작 화면을 스택에 남기지 않는다(홈에서 뒤로 가기를 눌러도 시작 화면으로 돌아가지 않게)
      Keyboard.dismiss(); // 키보드가 열린 채 지도로 가면 지도 크기가 줄어든 채 잡힌다
      if (router.canDismiss()) router.dismissAll();
      router.replace('/map');
    } catch (e) {
      setError((e as Error).message === '다시 로그인해 주세요.' ? '아이디·이메일 또는 비밀번호가 맞지 않아요.' : (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: C.cream }}>
      <SceneBackdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingHorizontal: LAYOUT.side, paddingBottom: 200, gap: 18 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <RoundButton kind="back" glass />
        <Animated.View entering={FadeInDown.duration(420).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={T.kicker}>다시 온 탐험가</Text>
            <Text style={T.display}>다시 만나서{'\n'}반가워요</Text>
          </View>
          <MascotView mode="celebrate" shadow={false} arrows={false} style={{ width: 78, height: 78 }} />
        </Animated.View>
        <Text style={T.meta}>{registration ? '소셜 인증을 마쳤어요. 기존 계정으로 로그인해 도감을 연결하거나 새로 가입해 주세요.' : '두고 온 동네의 장면들이 그대로 기다리고 있어요.'}</Text>

        <Animated.View entering={FadeInDown.delay(120).duration(420).reduceMotion(ReduceMotion.System)}>
          <GlassSheet>
            <TextInput value={email} onChangeText={setEmail} placeholder="아이디 또는 이메일" placeholderTextColor={C.inkMute} autoCapitalize="none" autoComplete="username" style={st.input} accessibilityLabel="아이디 또는 이메일" />
            <TextInput value={password} onChangeText={setPassword} placeholder="비밀번호" placeholderTextColor={C.inkMute} secureTextEntry autoComplete="current-password" style={st.input} accessibilityLabel="비밀번호" returnKeyType="go" onSubmitEditing={() => email && password && submit()} />
            {error && <Text accessibilityRole="alert" style={[T.meta, { color: C.danger }]}>{error}</Text>}
            <Button label={registration ? '로그인하고 계정 연결' : '로그인'} disabled={busy || !email || !password} loading={busy} onPress={submit} />
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
              <Pressable onPress={() => router.push({ pathname: '/forgot', params: { mode: 'id' } })} accessibilityRole="button" hitSlop={8}><Text style={lk}>아이디 찾기</Text></Pressable>
              <Text style={[lk, { opacity: 0.4 }]}>·</Text>
              <Pressable onPress={() => router.push('/forgot')} accessibilityRole="button" hitSlop={8}><Text style={lk}>비밀번호 찾기</Text></Pressable>
            </View>
          </GlassSheet>
        </Animated.View>

        {!registration && (
          <Animated.View entering={FadeInDown.delay(220).duration(420).reduceMotion(ReduceMotion.System)} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(96,17,26,0.12)' }} />
              <Text style={[T.meta, { fontSize: 12 }]}>또는</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(96,17,26,0.12)' }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable disabled={busy} onPress={() => social('kakao')} accessibilityRole="button" style={[sx.social, { backgroundColor: '#FEE500' }]}>
                <Text style={[T.button, { color: '#191600', fontSize: 15 }]}>카카오</Text>
              </Pressable>
              <Pressable disabled={busy} onPress={() => social('google')} accessibilityRole="button" style={[sx.social, { backgroundColor: 'rgba(255,255,255,0.75)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)' }]}>
                <Text style={[T.button, { color: C.ink, fontSize: 15 }]}>Google</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
        {manual && (
          <GlassSheet>
            <Text style={T.meta}>기본 브라우저에서 로그인한 뒤 두리번 코드를 복사해 주세요. 최근 앱에서 Expo Go로 돌아와 여기에 붙여 넣으면 돼요.</Text>
            <TextInput value={ticket} onChangeText={setTicket} autoCapitalize="none" autoCorrect={false} placeholder="일회용 로그인 코드" placeholderTextColor={C.inkMute} style={st.input} />
            <Button label="코드 확인" disabled={busy || !ticket.trim()} onPress={() => social()} />
          </GlassSheet>
        )}
        {!!registration && <Button tone="ghost" label="소셜 연결 취소" onPress={() => useSession.getState().setSocialRegistration(null)} />}
      </ScrollView>
      <View style={{ position: 'absolute', left: LAYOUT.side, right: LAYOUT.side, bottom: Math.max(inset.bottom, 16) + 8 }}>
        <Pressable onPress={() => router.replace('/start')} accessibilityRole="button" style={sx.newbie}>
          <Text style={[T.tag, { color: C.wine, fontSize: 14 }]}>처음이에요 · 이야기부터 들어 볼게요</Text>
        </Pressable>
      </View>
    </KeyboardScreen>
  );
}

const lk = { fontFamily: F.semibold, fontSize: 13, color: C.inkSub } as const;
const sx = StyleSheet.create({
  social: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  newbie: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
});
