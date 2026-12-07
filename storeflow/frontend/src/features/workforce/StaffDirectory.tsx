import React, {useCallback, useEffect, useState} from 'react';
import {Modal, Pressable, Text, View} from 'react-native';
import {storesApi} from '../../api/storesApi';
import {workforceApi} from '../../api/workforceApi';
import {ActionButton, Header, OutlinedField} from '../../components/PdfControls';
import {StatePanel} from '../../components/PdfLayout';
import type {StaffOption} from '../issues/workspaceTypes';
import {errorMessage} from './workforceUi';
import {confirmDestructive} from '../../utils/alert';
import type {StoreJoinRequest} from '../../types/models';
import {workforceStyles as styles} from './workforceStyles';

type Props = {
  readonly token: string;
  readonly storeId: number;
  readonly refreshToken?: number;
  readonly onBack: () => void;
  readonly onJoinRequestsChanged?: () => void;
};

export function StaffDirectory({token, storeId, refreshToken = 0, onBack, onJoinRequestsChanged}: Props) {
  const [staff, setStaff] = useState<readonly StaffOption[]>([]);
  const [joinRequests, setJoinRequests] = useState<readonly StoreJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [wages, setWages] = useState<Readonly<Record<number, number>>>({});
  const [target, setTarget] = useState<StaffOption | null>(null);
  const [wageInput, setWageInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setPageError('');
    return Promise.all([
      storesApi.getStaff(token, storeId),
      workforceApi.getWorkforceProfiles(token, storeId),
      storesApi.getPendingJoinRequests(token, storeId),
    ])
      .then(([nextStaff, profiles, requests]) => {
        setStaff(nextStaff);
        setWages(Object.fromEntries(profiles.map(profile => [profile.memberId, profile.hourlyWage])));
        setJoinRequests(requests);
      })
      .catch(error => setPageError(errorMessage(error)))
      .finally(() => setLoading(false));
  }, [storeId, token]);

  useEffect(() => { void load(); }, [load, refreshToken]);

  const openWage = (member: StaffOption) => {
    setTarget(member);
    setWageInput(wages[member.memberId] ? String(wages[member.memberId]) : '');
    setActionError('');
  };

  const saveWage = async () => {
    if (!target) return;
    const value = Number(wageInput);
    if (!value || value <= 0) {
      setActionError('시급을 올바르게 입력해 주세요.');
      return;
    }
    setSaving(true);
    setActionError('');
    try {
      const saved = await workforceApi.setHourlyWage(token, storeId, target.memberId, value);
      setWages(current => ({...current, [saved.memberId]: saved.hourlyWage}));
      setTarget(null);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const removeStaff = (member: StaffOption) => confirmDestructive('직원 퇴사 처리',
    `${member.name}님의 이 매장 접근을 해제합니다. 과거 기록과 다른 알바생의 매장 접근은 유지됩니다. 보안을 위해 이 매장의 합류 코드가 변경되므로, 아직 등록하지 않은 알바생에게는 새 코드를 알려주세요.`, '퇴사 처리', () => {
      setSaving(true);
      void storesApi.removeStaff(token, storeId, member.memberId).then(async () => {
        await load();
        onJoinRequestsChanged?.();
      }).catch(error => setPageError(errorMessage(error))).finally(() => setSaving(false));
    });

  const reviewJoinRequest = async (request: StoreJoinRequest, approve: boolean) => {
    setSaving(true);
    setActionError('');
    try {
      if (approve) await storesApi.approveJoinRequest(token, storeId, request.requestId);
      else await storesApi.rejectJoinRequest(token, storeId, request.requestId);
      await load();
      onJoinRequestsChanged?.();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.page}>
      <Header title="직원 관리" onBack={onBack} />
      <View style={styles.content}>
        <Text style={styles.meta}>코드로 합류를 요청한 직원을 승인한 뒤 매장 구성원으로 등록합니다.</Text>
        {loading ? <StatePanel kind="loading" message="직원 목록을 불러오는 중입니다." /> : null}
        {!loading && pageError ? <StatePanel actionLabel="다시 시도" kind="error" message={pageError} onAction={() => void load()} /> : null}
        {!loading && !pageError ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>합류 요청 {joinRequests.length}건</Text>
            {joinRequests.length === 0 ? <Text style={styles.meta}>대기 중인 요청이 없습니다.</Text> : joinRequests.map(request => (
              <View key={request.requestId} style={styles.staffRow}>
                <View style={styles.staffInfo}>
                  <Text style={styles.staffName}>{request.memberName}</Text>
                  <Text style={styles.staffWage}>합류 요청 · {new Date(request.requestedAt).toLocaleString('ko-KR')}</Text>
                </View>
                <ActionButton disabled={saving} label="승인" onPress={() => void reviewJoinRequest(request, true)} />
                <ActionButton disabled={saving} label="거부" onPress={() => confirmDestructive(
                  '합류 요청 거부', `${request.memberName}님의 매장 합류 요청을 거부하시겠습니까?`, '거부',
                  () => { void reviewJoinRequest(request, false); },
                )} variant="outline" />
              </View>
            ))}
          </View>
        ) : null}
        {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
        {!loading && !pageError && staff.length === 0 ? <StatePanel kind="empty" message="합류한 알바가 없습니다." /> : null}
        {!loading && !pageError && staff.map(member => (
          <View key={member.memberId} style={styles.staffRow}>
            <View style={styles.staffAvatar}><Text style={styles.staffAvatarText}>{member.name.slice(0, 1)}</Text></View>
            <View style={styles.staffInfo}>
              <Text style={styles.staffName}>{member.name}</Text>
              <Text style={styles.staffWage}>{wages[member.memberId] ? `시급 ${wages[member.memberId].toLocaleString('ko-KR')}원` : '시급 미설정'}</Text>
            </View>
            <Pressable accessibilityLabel={`${member.name} 시급 설정`} accessibilityRole="button" onPress={() => openWage(member)} style={styles.wageButton}>
              <Text style={styles.wageButtonText}>시급 설정</Text>
            </Pressable>
            <Pressable disabled={saving} accessibilityRole="button" accessibilityLabel={`${member.name} 퇴사 처리`} onPress={() => removeStaff(member)} style={styles.wageButton}>
              <Text style={styles.wageButtonText}>퇴사 처리</Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Modal animationType="fade" onRequestClose={() => setTarget(null)} transparent visible={target !== null}>
        <Pressable accessibilityLabel="닫기" onPress={() => setTarget(null)} style={styles.sheetScrim}>
          <Pressable onPress={event => event.stopPropagation()} style={styles.sheetPanel}>
            <Text style={styles.sectionTitle}>{target ? `${target.name} 시급 설정` : '시급 설정'}</Text>
            <OutlinedField keyboardType="number-pad" label="시급 (원)" placeholder="예: 10000" value={wageInput} onChangeText={setWageInput} />
            {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
            <ActionButton disabled={saving} label={saving ? '저장 중...' : '저장'} onPress={() => void saveWage()} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
