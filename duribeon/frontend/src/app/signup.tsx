import { KeyboardScreen } from '@/components/KeyboardScreen';
// 처음 온 사람의 3장: 탐험가 등록. 한 화면에 한 가지씩 묻고(두리가 말을 건넨다), 끝나면 2장에서 고른 내 동네로 첫 지도를 연다.
//  이름(닉네임) → 아이디·본명 → 이메일 인증 → 전화번호 → 비밀번호 → 약속(필수 동의) → 환영
// 가입 칸·검사는 서버 규칙 그대로다. 기록 옆에는 닉네임만 보이고 본명은 계정에만 저장한다.
import { EmailVerification } from '@/components/EmailVerification';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChapterBar, GlassSheet, SceneBackdrop } from '@/components/AuthScene';
import { Box, formStyles as st } from '@/components/Form';
import { MascotView } from '@/components/MascotView';
import { Button, RoundButton } from '@/components/ui';
import { applyPendingHome, peekPendingHome } from '@/lib/pendingHome';
import { useSession } from '@/store';
import { C, F, LAYOUT, T } from '@/theme';

const ITEMS = [
  { key: 'location', title: '위치 사용', desc: '주변 장소를 찾고 기록에 장소를 이어요.' },
  { key: 'photo', title: '사진 사용', desc: '찍거나 고른 사진을 기록에 붙여요.' },
  { key: 'publicUse', title: '공개 기록 활용', desc: '공개로 남긴 기록은 지역 탐방·교육·전시에 쓰일 수 있어요. 출처는 닉네임으로 표시해요.' },
] as const;
type Key = (typeof ITEMS)[number]['key'];
const STEPS = ['nick', 'id', 'email', 'phone', 'password', 'promise'] as const;
type Step = (typeof STEPS)[number];

export default function Signup() {
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ dong?: string }>();
  const signUp = useSession((s) => s.signUp);
  const registration = useSession((s) => s.socialRegistration);
  const [i, setI] = useState(0);
  const [loginId, setLoginId] = useState('');
  const [realName, setRealName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emailToken, setEmailToken] = useState('');
  const [password, setPassword] = useState('');
  const [nick, setNick] = useState('');
  const [ok, setOk] = useState<Record<Key, boolean>>({ location: false, photo: false, publicUse: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [dong, setDong] = useState(params.dong);
  const [done, setDone] = useState(false);
  const input = useRef<{ focus: () => void } | null>(null);
  useEffect(() => { if (!dong) peekPendingHome().then((h) => setDong(h?.dong)); }, [dong]);
  useEffect(() => { setError(undefined); const t = setTimeout(() => input.current?.focus(), 380); return () => clearTimeout(t); }, [i]);

  const all = ITEMS.every((x) => ok[x.key]);
  const valid: Record<Step, boolean> = {
    nick: nick.trim().length >= 2,
    id: /^[A-Za-z0-9가-힣._-]{1,40}$/.test(loginId.trim()) && !!realName.trim(),
    email: /\S+@\S+\.\S+/.test(email) && !!emailToken,
    phone: /^\d{9,15}$/.test(phone),
    password: password.length >= 8 && new TextEncoder().encode(password).length <= 72,
    promise: all,
  };
  const step = STEPS[i];
  const name = nick.trim() || '탐험가';
  const place = dong ?? '우리 동네';

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await signUp(email.trim(), password, nick.trim(), loginId.trim(), realName.trim(), phone, emailToken);
      await applyPendingHome(); // 2장에서 고른 동네를 이 계정의 내 동네로
      Keyboard.dismiss();
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };
  const next = () => (i < STEPS.length - 1 ? setI(i + 1) : submit());
  const back = () => (i > 0 ? setI(i - 1) : router.back());
  const enter = () => {
    // 시작 화면들을 스택에 남기지 않는다(홈에서 뒤로 가기를 눌러도 시작 화면으로 돌아가지 않게)
    if (router.canDismiss()) router.dismissAll();
    router.replace('/map');
  };

  // 두리의 말: 앞에서 답한 것을 받아 이어 말한다
  const Q: Record<Step, { ask: string; sub: string }> = {
    nick: { ask: `${place}의 이웃들이\n당신을 뭐라고 부를까요?`, sub: '기록 옆에는 이 이름만 보여요.' },
    id: { ask: `반가워요, ${name}님!\n아이디와 본명을 알려 주세요`, sub: '본명은 계정 복구에만 쓰고 내 계정에만 저장해요.' },
    email: { ask: '확인 메일을 보낼게요', sub: '받은 인증 번호를 넣으면 다음으로 넘어가요.' },
    phone: { ask: '계정을 잃어버렸을 때\n찾을 번호도 알려 주세요', sub: '복구 말고는 쓰지 않아요.' },
    password: { ask: '마지막으로\n비밀번호를 정해요', sub: '8자 이상이면 돼요.' },
    promise: { ask: `${name}님, 이웃의 기억을\n함께 지키는 약속이에요`, sub: '모두 필요한 약속이에요.' },
  };

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: C.cream }}>
        <SceneBackdrop veil={0.35} />
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: LAYOUT.side, gap: 18 }}>
          <Animated.View entering={ZoomIn.springify().damping(10).reduceMotion(ReduceMotion.System)} style={{ alignSelf: 'center' }}>
            <MascotView mode="celebrate" style={{ width: 150, height: 150 }} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250).duration(450).reduceMotion(ReduceMotion.System)}>
            <GlassSheet style={{ alignItems: 'center' }}>
              <Text style={T.kicker}>탐험가 등록 완료</Text>
              <Text style={[T.display, { textAlign: 'center' }]}>{place}의 탐험가{'\n'}{name}님, 환영해요</Text>
              <Text style={[T.body, { textAlign: 'center', color: C.inkSub }]}>지도를 걸으며 이웃이 남긴 장면을 찾고,{'\n'}당신의 첫 장면으로 동네의 역사에 한 페이지를 더해요.</Text>
            </GlassSheet>
          </Animated.View>
        </View>
        <View style={{ paddingHorizontal: LAYOUT.side, paddingBottom: Math.max(inset.bottom, 16) + 8 }}>
          <Button label="내 동네 지도 열기" onPress={enter} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: C.cream }}>
      <SceneBackdrop />
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 8, paddingHorizontal: LAYOUT.side, paddingBottom: 160, gap: 18 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RoundButton kind="back" glass onPress={back} />
          <View style={{ flex: 1 }}><ChapterBar at={2} step={i + 1} steps={STEPS.length} /></View>
        </View>

        {/* 두리가 묻는다 */}
        <Animated.View key={'q' + step} entering={FadeInDown.duration(380).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 6 }}>
          <MascotView mode="look" shadow={false} arrows={false} style={{ width: 56, height: 56 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={T.kicker}>3장 · 탐험가 등록 · {i + 1}/{STEPS.length}</Text>
            <Text style={[T.display, { fontSize: 25, lineHeight: 33 }]}>{Q[step].ask}</Text>
          </View>
        </Animated.View>
        <Text style={T.meta}>{Q[step].sub}</Text>

        <Animated.View key={'a' + step} entering={FadeInRight.duration(360).reduceMotion(ReduceMotion.System)}>
          <GlassSheet>
            {step === 'nick' && <>
              <TextInput ref={input as never} value={nick} onChangeText={setNick} placeholder="닉네임 (2자 이상)" placeholderTextColor={C.inkMute} maxLength={20} style={st.input} accessibilityLabel="닉네임" returnKeyType="next" onSubmitEditing={() => valid.nick && next()} />
              {!!nick.trim() && <Text style={[T.meta, { color: C.wine }]}>기록 옆에 “{nick.trim()} · {place}”로 보여요</Text>}
              {!registration && <Button tone="ghost" label="카카오·Google로 시작하기" onPress={() => router.push('/login')} />}
              {!!registration && <Text style={T.meta}>가입하면 인증한 소셜 계정이 연결돼요.</Text>}
            </>}
            {step === 'id' && <>
              <TextInput ref={input as never} value={loginId} onChangeText={setLoginId} placeholder="아이디 (한글·영문·숫자·점·밑줄·붙임표)" placeholderTextColor={C.inkMute} autoCapitalize="none" maxLength={40} style={st.input} accessibilityLabel="아이디" />
              <TextInput value={realName} onChangeText={setRealName} placeholder="본명" placeholderTextColor={C.inkMute} autoComplete="name" maxLength={80} style={st.input} accessibilityLabel="본명" />
            </>}
            {step === 'email' && <>
              <TextInput ref={input as never} value={email} onChangeText={(v) => { setEmail(v); setEmailToken(''); }} placeholder="이메일" placeholderTextColor={C.inkMute} autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={st.input} accessibilityLabel="이메일" />
              <EmailVerification key={email} email={email.trim()} token={emailToken} onToken={setEmailToken} />
            </>}
            {step === 'phone' && (
              <TextInput ref={input as never} value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, ''))} keyboardType="phone-pad" autoComplete="tel" placeholder="전화번호 (숫자만)" placeholderTextColor={C.inkMute} maxLength={15} style={st.input} accessibilityLabel="전화번호" />
            )}
            {step === 'password' && (
              <TextInput ref={input as never} value={password} onChangeText={setPassword} placeholder="비밀번호 (8자 이상)" placeholderTextColor={C.inkMute} secureTextEntry autoComplete="new-password" style={st.input} accessibilityLabel="비밀번호" returnKeyType="next" onSubmitEditing={() => valid.password && next()} />
            )}
            {step === 'promise' && (
              <View style={{ gap: 8 }}>
                <Pressable style={st.allRow} onPress={() => setOk({ location: !all, photo: !all, publicUse: !all })} accessibilityRole="checkbox" accessibilityState={{ checked: all }}>
                  <Box on={all} />
                  <Text style={T.cardTitle}>모두 약속해요</Text>
                </Pressable>
                {ITEMS.map((x) => (
                  <Pressable key={x.key} style={st.row} onPress={() => setOk((o) => ({ ...o, [x.key]: !o[x.key] }))} accessibilityRole="checkbox" accessibilityState={{ checked: ok[x.key] }}>
                    <Box on={ok[x.key]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[T.cardTitle, { fontSize: 14 }]}>{x.title} (필수)</Text>
                      <Text style={T.meta}>{x.desc}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </GlassSheet>
        </Animated.View>
        {error && <Text accessibilityRole="alert" style={[T.meta, { color: C.danger }]}>{error}</Text>}
      </ScrollView>
      <View style={{ position: 'absolute', left: LAYOUT.side, right: LAYOUT.side, bottom: Math.max(inset.bottom, 16) + 8, gap: 6 }}>
        <Button label={step === 'promise' ? (registration ? '가입하고 계정 연결' : '탐험가로 등록하기') : '다음'} disabled={!valid[step]} loading={busy} onPress={next} />
        {i === 0 && <Pressable onPress={() => router.push('/login')} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}><Text style={[T.tag, { color: C.inkSub, fontFamily: F.medium }]}>이미 계정이 있어요</Text></Pressable>}
      </View>
    </KeyboardScreen>
  );
}
