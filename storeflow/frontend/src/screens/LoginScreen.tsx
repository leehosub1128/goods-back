import React, {useState} from 'react';
import {LinearGradient} from 'expo-linear-gradient';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {AppIcon} from '../components/AppIcon';
import {Field} from '../components/FormControls';
import {Float, PopIn, PressableScale, Reveal} from '../components/motion';
import {palette, radius, spacing, stroke, typography} from '../theme/palette';
import {MemberRole} from '../types/models';
import {alert} from '../utils/alert';
import {AccountRecoveryScreen} from './AccountRecoveryScreen';
import {useSignupEmailVerification} from './useSignupEmailVerification';

type AuthMode = 'login' | 'signup';
type RecoveryMode = 'findId' | 'resetPassword';

// Scoped to the auth screens: the hero gradient and CTA shades.
const sky = {
  pale: '#F3F8FE',
  soft: palette.paleBlue,
  mid: palette.paleBlueStrong,
  accent: palette.primary,
  accentPressed: palette.royalBlue,
} as const;

export function LoginScreen({
  loading,
  onLogin,
  onSignup,
  onSocialLogin,
}: {
  loading: boolean;
  onLogin: (loginId: string, password: string) => void;
  onSignup: (
    loginId: string,
    password: string,
    email: string,
    name: string,
    role: MemberRole,
    emailVerificationId: string,
  ) => void;
  onSocialLogin: (provider: 'google' | 'kakao') => void;
}) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [recoveryMode, setRecoveryMode] = useState<RecoveryMode | null>(null);
  const [role, setRole] = useState<MemberRole>('OWNER');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const signupEmail = useSignupEmailVerification(email);
  const [name, setName] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');

  function submitLogin() {
    if (!loginId.trim() || !password) {
      alert('입력 필요', '아이디와 비밀번호를 입력해 주세요.');
      return;
    }
    onLogin(loginId.trim(), password);
  }

  function submitSignup() {
    if (!loginId.trim() || !password || !email.trim() || !name.trim()) {
      alert('입력 필요', '회원가입 정보를 모두 입력해 주세요.');
      return;
    }
    if (password.length < 8) {
      alert('비밀번호 확인', '비밀번호는 8자 이상이어야 합니다.');
      return;
    }
    if (password !== passwordConfirm) {
      alert('비밀번호 확인', '비밀번호가 서로 일치하지 않습니다.');
      return;
    }
    if (!signupEmail.verificationId) {
      alert('이메일 인증 필요', '이메일로 받은 인증번호를 확인한 뒤 가입해 주세요.');
      return;
    }
    onSignup(loginId.trim(), password, email.trim(), name.trim(), role, signupEmail.verificationId);
  }

  if (recoveryMode) {
    return <AccountRecoveryScreen mode={recoveryMode} initialLoginId={loginId}
      onBack={() => setRecoveryMode(null)}
      onUseLoginId={value => { setLoginId(value); setPassword(''); setRecoveryMode(null); }} />;
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={authStyles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={authStyles.keyboard}>
        <ScrollView contentContainerStyle={authStyles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={authStyles.frame}>
            <View style={authStyles.hero}>
              <LinearGradient colors={[sky.pale, sky.soft, sky.mid]} style={StyleSheet.absoluteFill} />
              <Float distance={14} duration={4200} style={authStyles.heroBlobLarge} />
              <Float distance={9} duration={3000} style={authStyles.heroBlobSmall} />
              <PopIn delay={80} from={0.6} style={authStyles.heroLogoSlot}><Image source={require('../../assets/storeflow-logo.png')} style={authStyles.heroLogo} resizeMode="contain" /></PopIn>
            </View>

            <Reveal delay={150} distance={40} style={authStyles.card}>
              <Text accessibilityRole="header" style={authStyles.title}>
                {mode === 'login' ? '매장 운영을 바로 확인하세요' : 'StoreFlow 계정 만들기'}
              </Text>
              <Text style={authStyles.subtitle}>
                {mode === 'login'
                  ? '아이디와 비밀번호만 입력하면 오늘의 이슈, 공지, 근무 현황으로 바로 이동합니다.'
                  : '사장은 매장을 등록하고, 알바는 합류 코드로 같은 매장에 참여합니다.'}
              </Text>

              <View style={authStyles.segment}>
                <AuthSwitchItem active={mode === 'login'} icon="log-in-outline" label="로그인" onPress={() => setMode('login')} />
                <AuthSwitchItem active={mode === 'signup'} icon="person-add-outline" label="회원가입" onPress={() => setMode('signup')} />
              </View>

              {mode === 'signup' ? (
                <View style={authStyles.block}>
                  <Text style={authStyles.groupLabel}>가입 유형</Text>
                  <View style={authStyles.roleGrid}>
                    <RoleItem active={role === 'OWNER'} icon="storefront-outline" label="사장" onPress={() => setRole('OWNER')} text="매장 등록과 관리" />
                    <RoleItem active={role === 'STAFF'} icon="people-outline" label="알바" onPress={() => setRole('STAFF')} text="합류 코드로 참여" />
                  </View>
                  <Field label="이름" value={name} onChangeText={setName} placeholder="홍길동" />
                  <Field
                    label="이메일"
                    value={email}
                    onChangeText={value => { setEmail(value); signupEmail.invalidate(); }}
                    placeholder="storeflow@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <Pressable accessibilityRole="button" disabled={loading || signupEmail.busy !== null || signupEmail.resendRemaining > 0 || signupEmail.isVerified}
                    onPress={() => void signupEmail.send()} style={authStyles.emailButton}>
                    <Text style={authStyles.helperText}>{signupEmail.busy === 'send' ? '인증번호 발송 중...' : signupEmail.isVerified ? '이메일 인증 완료' : signupEmail.resendRemaining > 0 ? `재전송 (${signupEmail.resendRemaining}초 후)` : signupEmail.hasCode ? '인증번호 재전송' : '인증번호 받기'}</Text>
                  </Pressable>
                  {signupEmail.hasCode && !signupEmail.isVerified ? <>
                    <Field label="이메일 인증번호" value={signupEmail.code} onChangeText={signupEmail.setCode} keyboardType="number-pad" placeholder="숫자 6자리" />
                    <Pressable accessibilityRole="button" disabled={loading || signupEmail.busy !== null || signupEmail.remaining === 0}
                      onPress={() => void signupEmail.confirm()} style={authStyles.emailButton}>
                      <Text style={authStyles.helperText}>{signupEmail.busy === 'confirm' ? '확인 중...' : '인증번호 확인'}</Text>
                    </Pressable>
                  </> : null}
                  <Text accessibilityLiveRegion="polite" style={[authStyles.emailHint, signupEmail.isVerified && authStyles.emailVerified]}>
                    {signupEmail.isVerified ? '이메일 인증이 완료되었습니다.' : signupEmail.hasCode ? signupEmail.remaining > 0 ? `유효 시간 ${Math.floor(signupEmail.remaining / 60)}:${String(signupEmail.remaining % 60).padStart(2, '0')} · 받은 인증번호를 확인해 주세요.` : '이메일 인증이 만료되었습니다. 인증번호를 다시 요청해 주세요.' : '실제로 받을 수 있는 이메일을 인증해야 가입할 수 있습니다.'}
                  </Text>
                  {signupEmail.error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={authStyles.emailError}>{signupEmail.error}</Text> : null}
                </View>
              ) : null}

              <View style={authStyles.block}>
                <Field label="아이디" value={loginId} onChangeText={setLoginId} placeholder="아이디" autoCapitalize="none" />
                <Field label="비밀번호" value={password} onChangeText={setPassword} placeholder="비밀번호" secureTextEntry />
                {mode === 'signup' ? (
                  <Field
                    label="비밀번호 확인"
                    value={passwordConfirm}
                    onChangeText={setPasswordConfirm}
                    placeholder="비밀번호 다시 입력"
                    secureTextEntry
                  />
                ) : null}
              </View>

              <PressableScale
                accessibilityRole="button"
                disabled={loading || (mode === 'signup' && (!signupEmail.isVerified || signupEmail.busy !== null))}
                onPress={mode === 'login' ? submitLogin : submitSignup}
                pressedScale={0.96}
                style={[authStyles.submit, (loading || (mode === 'signup' && !signupEmail.isVerified)) && authStyles.submitDisabled]}>
                <Text style={authStyles.submitText}>{loading ? '처리 중...' : mode === 'login' ? '로그인' : '회원가입 완료'}</Text>
              </PressableScale>

              {mode === 'login' ? <View style={authStyles.recoveryRow}>
                <Pressable accessibilityRole="button" disabled={loading} onPress={() => setRecoveryMode('findId')} style={authStyles.recoveryButton}><Text style={authStyles.helperText}>아이디 찾기</Text></Pressable>
                <Text style={authStyles.recoveryDivider}>|</Text>
                <Pressable accessibilityRole="button" disabled={loading} onPress={() => setRecoveryMode('resetPassword')} style={authStyles.recoveryButton}><Text style={authStyles.helperText}>비밀번호 찾기</Text></Pressable>
              </View> : null}

              {mode === 'login' ? <View style={authStyles.socialRow}>
                <PressableScale accessibilityRole="button" pressedScale={0.96} onPress={() => onSocialLogin('google')} style={authStyles.socialButton}><Text style={authStyles.socialText}>Google로 계속하기</Text></PressableScale>
                <PressableScale accessibilityRole="button" pressedScale={0.96} onPress={() => onSocialLogin('kakao')} style={[authStyles.socialButton, authStyles.kakaoButton]}><Text style={authStyles.socialText}>카카오로 계속하기</Text></PressableScale>
              </View> : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}
                style={authStyles.helperButton}>
                <Text style={authStyles.helperText}>
                  {mode === 'login' ? '계정이 없으면 회원가입' : '이미 계정이 있으면 로그인'}
                </Text>
              </Pressable>
            </Reveal>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function AuthSwitchItem({
  active,
  icon,
  label,
  onPress,
}: {
  active: boolean;
  icon: React.ComponentProps<typeof AppIcon>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{selected: active}}
      onPress={onPress}
      style={[authStyles.segmentItem, active && authStyles.segmentItemActive]}>
      <AppIcon color={active ? sky.accentPressed : palette.muted} name={icon} size={17} />
      <Text style={[authStyles.segmentText, active && authStyles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

function RoleItem({
  active,
  icon,
  label,
  onPress,
  text,
}: {
  active: boolean;
  icon: React.ComponentProps<typeof AppIcon>['name'];
  label: string;
  onPress: () => void;
  text: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{selected: active}}
      onPress={onPress}
      style={[authStyles.roleItem, active && authStyles.roleItemActive]}>
      <AppIcon color={sky.accentPressed} name={icon} size={22} />
      <View style={authStyles.roleCopy}>
        <Text style={authStyles.roleTitle}>{label}</Text>
        <Text style={authStyles.roleText}>{text}</Text>
      </View>
    </Pressable>
  );
}

const authStyles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: palette.surface},
  keyboard: {flex: 1},
  scroll: {flexGrow: 1},
  frame: {width: '100%', maxWidth: 430, alignSelf: 'center'},
  hero: {
    height: 240,
    paddingTop: spacing.space8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroBlobLarge: {position: 'absolute', top: -70, right: -60, width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(255,255,255,0.35)'},
  heroBlobSmall: {position: 'absolute', bottom: -40, left: -30, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.3)'},
  heroLogoSlot: {width: '100%', alignItems: 'center'},
  heroLogo: {width: '62%', height: 76},
  card: {
    marginTop: -28,
    paddingHorizontal: spacing.space5,
    paddingTop: spacing.space6,
    paddingBottom: spacing.space5,
    gap: spacing.space4,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: palette.surface,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: -4},
    elevation: 4,
  },
  title: {color: palette.navy, textAlign: 'center', ...typography.title},
  subtitle: {color: palette.text, textAlign: 'center', ...typography.body},
  segment: {flexDirection: 'row', gap: spacing.space2, padding: spacing.space1, borderRadius: radius.card, backgroundColor: palette.softFill},
  segmentItem: {flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.space1, borderRadius: radius.field},
  segmentItemActive: {backgroundColor: palette.surface, borderWidth: stroke.hairline, borderColor: sky.mid},
  segmentText: {color: palette.text, ...typography.label},
  segmentTextActive: {color: sky.accentPressed},
  block: {gap: spacing.space2},
  groupLabel: {color: palette.navy, ...typography.label},
  roleGrid: {flexDirection: 'row', gap: spacing.space2},
  roleItem: {flex: 1, minHeight: 76, gap: spacing.space2, padding: spacing.space3, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface},
  roleItemActive: {borderColor: sky.mid, backgroundColor: sky.pale},
  roleCopy: {gap: spacing.space1},
  roleTitle: {color: palette.navy, ...typography.bodyStrong},
  roleText: {color: palette.text, ...typography.caption},
  submit: {minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: sky.accent},
  submitDisabled: {backgroundColor: palette.disabledText},
  submitText: {color: '#FFFFFF', ...typography.bodyStrong},
  helperButton: {minHeight: 34, alignItems: 'center', justifyContent: 'center'},
  helperText: {color: sky.accentPressed, ...typography.metaStrong},
  recoveryRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.space2},
  recoveryButton: {minHeight: 44, paddingHorizontal: spacing.space2, justifyContent: 'center'},
  recoveryDivider: {color: palette.line},
  emailButton: {minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.field, backgroundColor: palette.softFill},
  emailHint: {color: palette.muted, ...typography.caption},
  emailVerified: {color: palette.statusDone},
  emailError: {color: palette.danger, ...typography.meta},
  socialRow: {gap: spacing.space2},
  socialButton: {minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: radius.field, borderWidth: stroke.hairline, borderColor: palette.line},
  kakaoButton: {backgroundColor: '#FEE500', borderColor: '#FEE500'},
  socialText: {color: palette.navy, ...typography.label},
});
