import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {z} from 'zod';
import {memberApi} from '../api/memberApi';
import {ApiEnvelopeError} from '../api/core';
import {Field} from '../components/FormControls';
import {palette, radius, spacing, stroke, typography} from '../theme/palette';
import type {EmailVerification} from '../types/models';

type RecoveryMode = 'findId' | 'resetPassword';
type RecoveryStep = 'details' | 'verify' | 'complete';

export function AccountRecoveryScreen({mode, initialLoginId, onBack, onUseLoginId}: {
  mode: RecoveryMode;
  initialLoginId: string;
  onBack: () => void;
  onUseLoginId: (loginId: string) => void;
}) {
  const [step, setStep] = useState<RecoveryStep>('details');
  const [loginId, setLoginId] = useState(initialLoginId);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [foundLoginId, setFoundLoginId] = useState('');
  const [verification, setVerification] = useState<EmailVerification | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const isPassword = mode === 'resetPassword';

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (step !== 'verify') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const resendRemaining = Math.max(0, Math.ceil((resendAt - now) / 1000));

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      if (!mounted.current) return;
      setError(failure instanceof ApiEnvelopeError && failure.status === 404
        ? '계정 찾기 서비스를 아직 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.'
        : failure instanceof Error ? failure.message : '요청을 처리하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function validDetails() {
    if (!name.trim() || !email.trim() || (isPassword && !loginId.trim())) {
      setError(isPassword ? '아이디, 이름, 이메일을 모두 입력해 주세요.' : '이름과 이메일을 모두 입력해 주세요.');
      return false;
    }
    if (name.trim().length > 50 || loginId.trim().length > 50 || email.trim().length > 255) {
      setError('이름과 아이디는 50자, 이메일은 255자 이내로 입력해 주세요.');
      return false;
    }
    if (!z.email().safeParse(email.trim()).success) {
      setError('올바른 이메일 주소를 입력해 주세요.');
      return false;
    }
    return true;
  }

  async function sendCode() {
    if (!validDetails()) return;
    await run(async () => {
      const identity = {loginId: loginId.trim(), name: name.trim(), email: email.trim()};
      const result = await memberApi.sendPasswordResetCode(identity);
      if (!mounted.current) return;
      const sentAt = Date.now();
      setLoginId(identity.loginId);
      setName(identity.name);
      setEmail(identity.email);
      setVerification(result);
      setExpiresAt(sentAt + result.expiresInSeconds * 1000);
      setResendAt(sentAt + 60_000);
      setNow(sentAt);
      setCode('');
      setStep('verify');
    });
  }

  async function submit() {
    if (step === 'details') {
      if (isPassword) { await sendCode(); return; }
      if (!validDetails()) return;
      await run(async () => {
        const result = await memberApi.findLoginId({name: name.trim(), email: email.trim()});
        if (!mounted.current) return;
        setFoundLoginId(result.loginId);
        setStep('complete');
      });
      return;
    }
    if (!verification || expiresAt <= Date.now()) { setError('인증번호가 만료되었습니다. 다시 요청해 주세요.'); return; }
    if (!/^\d{6}$/.test(code)) { setError('이메일로 받은 숫자 6자리 인증번호를 입력해 주세요.'); return; }
    if (password.length < 8 || password.length > 72) { setError('새 비밀번호는 8~72자로 입력해 주세요.'); return; }
    if (password !== passwordConfirm) { setError('새 비밀번호가 서로 일치하지 않습니다.'); return; }
    await run(async () => {
      await memberApi.resetPassword({verificationId: verification.verificationId, code, newPassword: password});
      if (!mounted.current) return;
      setCode('');
      setPassword('');
      setPasswordConfirm('');
      setVerification(null);
      setStep('complete');
    });
  }

  return <SafeAreaView edges={['bottom', 'left', 'right']} style={s.screen}>
    <View style={s.flex}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.frame}>
          <Pressable accessibilityRole="button" onPress={onBack} style={s.back}><Text style={s.link}>← 로그인으로 돌아가기</Text></Pressable>
          <View style={s.card}>
            <Text accessibilityRole="header" style={s.title}>{isPassword ? '비밀번호 찾기' : '아이디 찾기'}</Text>
            {step === 'complete' ? <>
              <Text accessibilityLiveRegion="polite" style={s.description}>{isPassword ? '비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.' : '가입하신 아이디를 찾았습니다.'}</Text>
              {!isPassword ? <Text selectable style={s.result}>{foundLoginId}</Text> : null}
              <Pressable accessibilityRole="button" onPress={() => onUseLoginId(isPassword ? loginId.trim() : foundLoginId)} style={s.primary}><Text style={s.primaryText}>로그인하기</Text></Pressable>
            </> : <>
              <Text style={s.description}>{isPassword
                ? step === 'details' ? '가입한 아이디, 이름, 이메일을 입력해 주세요. 이메일 인증 후 새 비밀번호를 설정할 수 있습니다.' : '입력한 회원 정보가 일치하면 인증번호를 이메일로 발송합니다. 받은 인증번호와 새 비밀번호를 입력해 주세요.'
                : '가입할 때 입력한 이름과 이메일로 아이디를 확인하세요.'}</Text>
              {step === 'details' ? <View style={s.fields}>
                {isPassword ? <Field label="아이디" value={loginId} onChangeText={setLoginId} autoCapitalize="none" placeholder="가입한 아이디" /> : null}
                <Field label="이름" value={name} onChangeText={setName} placeholder="가입한 이름" />
                <Field label="이메일" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="가입한 이메일" />
              </View> : <>
                <Text style={s.email}>{email.trim()}</Text>
                <Field label="인증번호" value={code} onChangeText={value => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="숫자 6자리" />
                <Text style={[s.caption, remaining === 0 && s.error]}>{remaining > 0 ? `유효 시간 ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : '인증번호가 만료되었습니다. 다시 요청해 주세요.'}</Text>
                <Pressable accessibilityRole="button" disabled={busy || resendRemaining > 0} onPress={() => void sendCode()} style={s.secondary}><Text style={[s.link, (busy || resendRemaining > 0) && s.disabledText]}>{resendRemaining > 0 ? `인증번호 재전송 (${resendRemaining}초 후)` : '인증번호 재전송'}</Text></Pressable>
                <Field label="새 비밀번호" value={password} onChangeText={setPassword} secureTextEntry placeholder="8자 이상" />
                <Field label="새 비밀번호 확인" value={passwordConfirm} onChangeText={setPasswordConfirm} secureTextEntry placeholder="새 비밀번호 다시 입력" />
              </>}
              {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.error}>{error}</Text> : null}
              <Pressable accessibilityRole="button" accessibilityState={{disabled: busy, busy}} disabled={busy} onPress={() => void submit()} style={[s.primary, busy && s.disabled]}>
                <Text style={s.primaryText}>{busy ? '처리 중...' : isPassword ? step === 'verify' ? '비밀번호 변경' : '인증번호 받기' : '아이디 확인'}</Text>
              </Pressable>
              {step === 'verify' ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setStep('details'); setError(''); setCode(''); setPassword(''); setPasswordConfirm(''); setVerification(null); }} style={s.secondary}><Text style={s.link}>회원 정보 다시 입력</Text></Pressable> : null}
            </>}
          </View>
        </View>
      </ScrollView>
    </View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: palette.canvas},
  flex: {flex: 1},
  scroll: {flexGrow: 1, paddingHorizontal: spacing.space5, paddingVertical: spacing.space6},
  frame: {width: '100%', maxWidth: 430, alignSelf: 'center', gap: spacing.space4},
  back: {minHeight: 44, justifyContent: 'center'},
  card: {padding: spacing.space5, gap: spacing.space4, backgroundColor: palette.surface, borderRadius: radius.card, borderWidth: stroke.hairline, borderColor: palette.line},
  title: {color: palette.navy, ...typography.title},
  description: {color: palette.text, ...typography.body},
  fields: {gap: spacing.space3},
  link: {color: palette.royalBlue, ...typography.metaStrong, textAlign: 'center'},
  primary: {minHeight: 52, backgroundColor: palette.primary, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.space4},
  primaryText: {color: '#FFFFFF', ...typography.bodyStrong},
  secondary: {minHeight: 44, justifyContent: 'center'},
  result: {color: palette.royalBlue, backgroundColor: palette.paleBlue, padding: spacing.space4, borderRadius: radius.field, textAlign: 'center', ...typography.section},
  email: {color: palette.navy, ...typography.bodyStrong},
  caption: {color: palette.muted, ...typography.caption},
  error: {color: palette.danger, ...typography.meta},
  disabled: {backgroundColor: palette.disabledText},
  disabledText: {color: palette.disabledText},
});
