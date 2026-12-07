import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { account } from '@/data/account';
import { C, T } from '@/theme';
import { formStyles } from './Form';
import { Button } from './ui';

type Props = { email: string; loginId?: string; token: string; onToken: (token: string) => void };
export function EmailVerification({email, loginId, token, onToken}: Props) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const run = async (verify: boolean) => {
    setBusy(true); setMessage('');
    try {
      if (verify) {
        const result = await account.verifyCode(email, code, loginId);
        if (active.current) onToken(result.token);
      } else {
        await account.requestCode(email, loginId);
        if (active.current) {
          setSent(true);
          setMessage(loginId ? '계정 정보가 일치하면 이메일로 인증번호가 도착해요. 10분 안에 입력해 주세요.'
            : '가입 가능한 주소로 인증번호를 보내요. 10분 안에 입력해 주세요.');
        }
      }
    } catch (err) { if (active.current) setMessage((err as Error).message); }
    finally { if (active.current) setBusy(false); }
  };
  if (token) return <View><Text style={T.meta}>이메일 인증을 마쳤어요.</Text>
    <Button tone="ghost" label="다시 인증하기" onPress={() => { onToken(''); setCode(''); setSent(false); setMessage(''); }} /></View>;
  return <View style={{ gap: 8 }}>
    <Button tone="ghost" label={sent ? '인증번호 다시 받기' : '이메일 인증번호 받기'} disabled={busy || !/^\S+@\S+\.\S+$/.test(email) || loginId === ''} onPress={() => run(false)} />
    {sent && <>
      <TextInput accessibilityLabel="이메일 인증번호" placeholder="인증번호 6자리" placeholderTextColor={C.inkMute} keyboardType="number-pad" autoComplete="one-time-code"
        maxLength={6} value={code} onChangeText={setCode} style={formStyles.input} />
      <Button label="인증번호 확인" disabled={busy || !/^\d{6}$/.test(code)} onPress={() => run(true)} />
      <Text style={T.meta}>재발송은 1분 후 가능해요. 스팸함도 확인해 주세요.</Text>
    </>}
    {!!message && <Text accessibilityLiveRegion="polite" style={T.meta}>{message}</Text>}
  </View>;
}
