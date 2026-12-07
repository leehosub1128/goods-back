import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {PrimaryButton} from '../components/Buttons';
import {Field} from '../components/FormControls';
import {PageTitle} from '../components/Layout';
import {Header} from '../components/PdfControls';
import {styles} from '../components/styles';
import {palette, spacing, stroke, typography} from '../theme/palette';
import type {Member} from '../types/models';
import {confirmDestructive} from '../utils/alert';

export function ProfileScreen({
  member,
  onSave,
  onDelete,
  onLogout,
  onBack,
}: {
  member: Member;
  onSave: (member: Member) => Promise<void>;
  onDelete: (password: string) => void;
  onLogout: () => void;
  onBack?: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [email, setEmail] = useState(member.email);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    try {
      await onSave({...member, name, email});
      setSaved(true);
    } catch {
      // 실패 알림은 상위 화면에서 처리
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={profileStyles.page}>
      {onBack ? <Header title="설정" onBack={onBack} /> : null}
      <PageTitle title="내 정보" subtitle="회원 정보 수정, 로그아웃, 계정 삭제를 관리합니다." />
      <View style={profileStyles.profileCard}>
        <View style={profileStyles.avatar}><Text style={profileStyles.avatarText}>{member.name.slice(0, 1)}</Text></View>
        <Text style={profileStyles.loginId}>{member.loginId}</Text>
        <Text style={profileStyles.role}>{member.role === 'OWNER' ? '사장 계정' : '알바 계정'}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>기본 정보</Text>
        <Field label="이름" value={name} onChangeText={value => { setName(value); setSaved(false); }} />
        <Field label="이메일" value={email} onChangeText={value => { setEmail(value); setSaved(false); }} />
        <PrimaryButton disabled={saving} title={saving ? '저장 중...' : '내 정보 수정'} onPress={() => void handleSave()} />
        {saved ? <Text style={profileStyles.savedText}>내 정보를 저장했습니다.</Text> : null}
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>계정 관리</Text>
        <Pressable style={styles.outlineButton} onPress={onLogout}>
          <Text style={styles.outlineButtonText}>로그아웃</Text>
        </Pressable>
        <Field label="계정 삭제 비밀번호" value={password} onChangeText={setPassword} placeholder="비밀번호" secureTextEntry />
        <Pressable style={styles.deleteButton} onPress={() => confirmDestructive('계정 삭제', '계정을 삭제하면 되돌릴 수 없습니다. 정말 삭제하시겠습니까?', '삭제', () => onDelete(password))}>
          <Text style={styles.deleteButtonText}>회원 삭제</Text>
        </Pressable>
      </View>
    </View>
  );
}

const profileStyles = StyleSheet.create({
  page: {paddingHorizontal: spacing.space5, paddingVertical: spacing.space5, paddingBottom: spacing.space8 * 3},
  profileCard: {alignItems: 'center', gap: spacing.space2, padding: spacing.space5, marginBottom: spacing.space2, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: 18, backgroundColor: palette.surface},
  avatar: {width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.paleBlue},
  avatarText: {color: palette.royalBlue, ...typography.title},
  loginId: {color: palette.navy, ...typography.section},
  role: {color: palette.muted, ...typography.meta},
  savedText: {marginTop: spacing.space2, color: palette.teal, ...typography.metaStrong},
});
