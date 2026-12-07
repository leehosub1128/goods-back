import React, {useState} from 'react';
import {ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ActionButton} from '../components/PdfControls';
import {palette} from '../theme/palette';
import type {MemberRole} from '../types/models';

export function SocialRoleScreen({onSelect, onLogout}: {
  onSelect: (role: MemberRole) => Promise<void>;
  onLogout: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function select(role: MemberRole) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await onSelect(role); }
    catch { setError('역할을 저장하지 못했습니다. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  }
  return <SafeAreaView style={{flex: 1, backgroundColor: palette.canvas}}>
    <ScrollView contentContainerStyle={{flexGrow: 1, justifyContent: 'center', padding: 24}}>
      <View style={{width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20}}>
        <Text accessibilityRole="header" style={{fontSize: 26, fontWeight: '700', color: palette.navy}}>어떻게 시작할까요?</Text>
        <Text style={{fontSize: 16, color: palette.muted}}>처음 한 번 역할을 선택해 주세요. 다음 로그인부터 선택한 역할로 시작합니다.</Text>
        <ActionButton label="사장으로 시작" disabled={busy} onPress={() => { void select('OWNER'); }}/>
        <Text style={{color: palette.muted}}>매장을 만들고 직원과 운영 현황을 관리해요.</Text>
        <ActionButton label="알바로 시작" disabled={busy} variant="outline" onPress={() => { void select('STAFF'); }}/>
        <Text style={{color: palette.muted}}>초대받은 매장에 합류하고 근무와 업무를 확인해요.</Text>
        {error ? <Text accessibilityRole="alert" style={{color: palette.navy}}>{error}</Text> : null}
        <ActionButton label="로그아웃" disabled={busy} variant="outline" onPress={onLogout}/>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
