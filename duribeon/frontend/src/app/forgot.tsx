import { KeyboardScreen } from '@/components/KeyboardScreen';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, Text, TextInput } from 'react-native';
import { EmailVerification } from '@/components/EmailVerification';
import { formStyles as st } from '@/components/Form';
import { PageBackdrop, PageHeader } from '@/components/Page';
import { Button } from '@/components/ui';
import { account } from '@/data/account';
import { C, LAYOUT, T } from '@/theme';

export default function Forgot() {
  const params = useLocalSearchParams<{ token?: string; mode?: string }>();
  const oldLink = params.token || (Platform.OS === 'web' ? new URLSearchParams(globalThis.location?.hash.slice(1)).get('token') : '') || '';
  const [mode, setMode] = useState<'id'|'password'>(params.mode === 'id' ? 'id' : 'password');
  const [email, setEmail] = useState('');
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [token, setToken] = useState(oldLink);
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const findId = mode === 'id';
  const submit = async () => {
    setBusy(true); setError('');
    try {
      if (findId) await account.findId(email.trim(), name.trim(), phone);
      else await account.completeReset(token, password);
      setDone(true);
    } catch(e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const changeMode = () => {
    setMode(findId ? 'password' : 'id'); setToken(''); setPassword(''); setError(''); setDone(false);
  };
  return <KeyboardScreen style={{flex:1}}>
    <PageBackdrop /><PageHeader title={findId ? '아이디 찾기' : '비밀번호 찾기'} kind="back" />
    <ScrollView contentContainerStyle={{paddingHorizontal:LAYOUT.side, paddingBottom:60, gap:14}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {done ? <>
        <Text style={T.body}>{findId ? '입력한 정보가 일치하면 가입 이메일로 아이디를 보내드려요.' : '새 비밀번호로 변경했어요.'}</Text>
        <Button label="로그인으로 돌아가기" onPress={() => router.replace('/login')} />
      </> : <>
        {!token && <>
          {findId ? <>
            <TextInput style={st.input} accessibilityLabel="본명" placeholder="가입한 본명" value={name} onChangeText={setName} maxLength={80} />
            <TextInput style={st.input} accessibilityLabel="전화번호" placeholder="가입한 전화번호" keyboardType="phone-pad" value={phone} onChangeText={s=>setPhone(s.replace(/\D/g,''))} maxLength={15} />
          </> : <TextInput style={st.input} accessibilityLabel="아이디" placeholder="가입한 아이디" autoCapitalize="none" value={id} onChangeText={setId} maxLength={40} />}
          <TextInput style={st.input} accessibilityLabel="이메일" placeholder="가입한 이메일" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        </>}
        {findId ? <Button label="이메일로 아이디 받기" disabled={busy || !name.trim() || !/^\d{9,15}$/.test(phone) || !email.includes('@')} onPress={submit} /> :
          token ? <>
            <Text style={T.meta}>새 비밀번호를 입력해 주세요.</Text>
            <TextInput style={st.input} accessibilityLabel="새 비밀번호" placeholder="새 비밀번호 (8자 이상)" secureTextEntry value={password} onChangeText={setPassword} autoComplete="new-password" />
            <Button label="비밀번호 변경" disabled={busy || password.length<8 || new TextEncoder().encode(password).length>72} onPress={submit} />
            <Button tone="ghost" label="인증 다시 받기" onPress={()=>{setToken('');setError('');}} />
          </> : <EmailVerification key={JSON.stringify([email,id])} email={email.trim()} loginId={id.trim()} token={token} onToken={setToken} />}
        {!!error && <Text style={[T.meta,{color:C.danger}]}>{error}</Text>}
      </>}
      <Button tone="ghost" label={findId ? '비밀번호 찾기' : '아이디 찾기'} disabled={busy} onPress={changeMode} />
    </ScrollView>
  </KeyboardScreen>;
}
