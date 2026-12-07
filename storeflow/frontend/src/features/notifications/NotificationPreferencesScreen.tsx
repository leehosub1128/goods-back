import React, {useCallback, useEffect, useState} from 'react';
import {Platform, StyleSheet, Text, View} from 'react-native';
import {notificationPreferencesApi} from '../../api/notificationPreferencesApi';
import {webPushApi} from '../../api/webPushApi';
import {ActionButton, Header, OutlinedField} from '../../components/PdfControls';
import {StatePanel} from '../../components/PdfLayout';
import {palette, spacing, stroke, typography} from '../../theme/palette';
import {typeLabels} from './NotificationViews';
import {currentWebPushSubscription, isWebPushSupported, subscribeToWebPush, unsubscribeFromWebPush} from './webPush';
import type {NotificationPreference, NotificationPreferenceType} from './model';

type Props = {
  readonly token: string;
  readonly storeId: number;
  readonly storeName?: string;
  readonly onBack: () => void;
};

const descriptions: Record<NotificationPreferenceType, string> = {
  ISSUE_ASSIGNED: '이슈가 나에게 배정되면 알림을 받습니다.',
  ISSUE_CREATED: '직원이 새 이슈를 등록하면 알림을 받습니다.',
  ISSUE_COMMENTED: '담당 이슈에 댓글이 달리면 알림을 받습니다.',
  ISSUE_STATUS_CHANGED: '이슈 상태가 바뀌면 알림을 받습니다.',
  ISSUE_URGENT_SET: '이슈가 긴급으로 지정되면 알림을 받습니다.',
  NOTICE_CREATED: '새 공지가 등록되면 알림을 받습니다.',
  WORKFORCE_REQUESTED: '근무 요청이 새로 등록되면 알림을 받습니다.',
  WORKFORCE_DECIDED: '내 근무 요청이 처리되면 알림을 받습니다.',
  SUBSTITUTE_REQUESTED: '직원이 대타를 구하면 알림을 받습니다.',
  SUBSTITUTE_ASSIGNED: '내 근무에 대타가 배정되면 알림을 받습니다.',
  CHECKLIST_ASSIGNED: '체크리스트가 배정되면 알림을 받습니다.',
  INVENTORY_LOW_STOCK: '재고가 기준 이하로 떨어지면 알림을 받습니다. 기본은 발주 기준이며, 아래에 퍼센트를 지정하면 목표 수량 대비 그 비율로 대체됩니다.',
};

const order: readonly NotificationPreferenceType[] = [
  'ISSUE_CREATED', 'ISSUE_ASSIGNED', 'ISSUE_COMMENTED', 'ISSUE_STATUS_CHANGED', 'ISSUE_URGENT_SET', 'NOTICE_CREATED',
  'WORKFORCE_REQUESTED', 'WORKFORCE_DECIDED', 'SUBSTITUTE_REQUESTED', 'SUBSTITUTE_ASSIGNED',
  'CHECKLIST_ASSIGNED', 'INVENTORY_LOW_STOCK',
];

export function NotificationPreferencesScreen({token, storeId, storeName, onBack}: Props) {
  const [preferences, setPreferences] = useState<readonly NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [savingType, setSavingType] = useState<NotificationPreferenceType | null>(null);
  const [actionError, setActionError] = useState('');
  const [percentInput, setPercentInput] = useState('');
  const [percentSaved, setPercentSaved] = useState(false);
  const [webPushState, setWebPushState] = useState<'unsupported' | 'blocked' | 'unsubscribed' | 'subscribed'>('unsubscribed');
  const [webPushBusy, setWebPushBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setPageError('');
    return notificationPreferencesApi.getNotificationPreferences(token, storeId)
      .then(result => {
        setPreferences(result);
        setPercentInput(String(result.find(p => p.type === 'INVENTORY_LOW_STOCK')?.thresholdPercent ?? ''));
      })
      .catch(error => setPageError(error instanceof Error ? error.message : '알림 설정을 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  }, [storeId, token]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (!isWebPushSupported()) { setWebPushState('unsupported'); return; }
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') { setWebPushState('blocked'); return; }
    void currentWebPushSubscription().then(subscription => {
      if (!subscription) { setWebPushState('unsubscribed'); return; }
      setWebPushState('subscribed');
      void webPushApi.registerWebPushSubscription(token, subscription).catch(() => undefined);
    });
  }, [token]);

  const preferenceFor = (type: NotificationPreferenceType): NotificationPreference =>
    preferences.find(p => p.type === type) ?? {type, enabled: type !== 'INVENTORY_LOW_STOCK', thresholdPercent: null};

  const applyUpdate = (type: NotificationPreferenceType, input: {readonly enabled: boolean; readonly thresholdPercent: number | null}) => {
    setSavingType(type);
    setActionError('');
    return notificationPreferencesApi.updateNotificationPreference(token, storeId, type, input)
      .then(saved => { setPreferences(current => [...current.filter(p => p.type !== type), saved]); return true; })
      .catch(error => { setActionError(error instanceof Error ? error.message : '알림 설정을 저장하지 못했습니다.'); return false; })
      .finally(() => setSavingType(null));
  };

  const toggleType = (type: NotificationPreferenceType) => {
    const current = preferenceFor(type);
    applyUpdate(type, {enabled: !current.enabled, thresholdPercent: current.thresholdPercent});
  };

  const savePercent = () => {
    setPercentSaved(false);
    const trimmed = percentInput.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    if (parsed !== null && (!Number.isInteger(parsed) || parsed < 1 || parsed > 100)) {
      setActionError('퍼센트는 1~100 사이의 정수로 입력해 주세요.');
      return;
    }
    void applyUpdate('INVENTORY_LOW_STOCK', {enabled: preferenceFor('INVENTORY_LOW_STOCK').enabled, thresholdPercent: parsed})
      .then(success => { if (success) setPercentSaved(true); });
  };

  const subscribeWebPush = async () => {
    setWebPushBusy(true);
    setActionError('');
    try {
      const {publicKey} = await webPushApi.getVapidPublicKey(token);
      const subscription = await subscribeToWebPush(publicKey);
      await webPushApi.registerWebPushSubscription(token, subscription);
      setWebPushState('subscribed');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '푸시 구독에 실패했습니다.');
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') setWebPushState('blocked');
    } finally {
      setWebPushBusy(false);
    }
  };

  const unsubscribeWebPush = async () => {
    setWebPushBusy(true);
    setActionError('');
    try {
      const endpoint = await unsubscribeFromWebPush();
      if (endpoint) await webPushApi.unregisterWebPushSubscription(token, endpoint);
      setWebPushState('unsubscribed');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '푸시 해제에 실패했습니다.');
    } finally {
      setWebPushBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <Header title={storeName ? `${storeName} 알림 설정` : '알림 설정'} onBack={onBack} />
      <View style={styles.content}>
        <Text style={styles.meta}>기능별로 알림을 켜고 끌 수 있습니다. 설정은 나에게만 적용됩니다.</Text>
        {loading ? <StatePanel kind="loading" message="알림 설정을 불러오는 중입니다." /> : null}
        {!loading && pageError ? <StatePanel actionLabel="다시 시도" kind="error" message={pageError} onAction={() => void load()} /> : null}
        {!loading && !pageError && order.map(type => {
          const preference = preferenceFor(type);
          return (
            <View key={type} style={styles.row}>
              <View style={styles.rowHeader}>
                <View style={styles.copy}>
                  <Text style={styles.label}>{typeLabels[type]}</Text>
                  <Text style={styles.desc}>{descriptions[type]}</Text>
                </View>
                <ActionButton
                  disabled={savingType === type}
                  label={preference.enabled ? '켜짐' : '꺼짐'}
                  onPress={() => toggleType(type)}
                  variant={preference.enabled ? 'primary' : 'outline'} />
              </View>
              {type === 'INVENTORY_LOW_STOCK' && preference.enabled ? (
                <>
                  <View style={styles.percentRow}>
                    <View style={styles.percentField}>
                      <OutlinedField
                        keyboardType="number-pad"
                        label="목표 수량 대비 알림 기준(%, 비워두면 발주 기준 사용)"
                        onChangeText={value => { setPercentInput(value); setPercentSaved(false); }}
                        placeholder="예: 30"
                        value={percentInput} />
                    </View>
                    <ActionButton disabled={savingType === 'INVENTORY_LOW_STOCK'} label="저장" onPress={savePercent} variant="outline" />
                  </View>
                  {percentSaved ? <Text style={styles.saved}>저장했습니다.</Text> : null}
                </>
              ) : null}
            </View>
          );
        })}
        {Platform.OS === 'web' ? (
          <View style={styles.row}>
            <View style={styles.rowHeader}>
              <View style={styles.copy}>
                <Text style={styles.label}>브라우저 푸시</Text>
                <Text style={styles.desc}>
                  {webPushState === 'unsupported' ? '이 브라우저는 푸시 알림을 지원하지 않습니다.'
                    : webPushState === 'blocked' ? '브라우저 설정에서 알림 권한을 허용해 주세요.'
                    : '탭을 닫아도 이 브라우저로 알림을 받습니다.'}
                </Text>
              </View>
              {webPushState === 'subscribed' ? (
                <ActionButton disabled={webPushBusy} label="이 브라우저 푸시 끄기" onPress={() => void unsubscribeWebPush()} variant="outline" />
              ) : (
                <ActionButton
                  disabled={webPushBusy || webPushState === 'unsupported' || webPushState === 'blocked'}
                  label="구독하기"
                  onPress={() => void subscribeWebPush()} />
              )}
            </View>
          </View>
        ) : null}
        {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1},
  content: {gap: spacing.space3, paddingHorizontal: spacing.space5, paddingVertical: spacing.space5},
  meta: {color: palette.muted, ...typography.body},
  row: {gap: spacing.space3, padding: spacing.space4, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: 16, backgroundColor: palette.surface},
  rowHeader: {flexDirection: 'row', alignItems: 'center', gap: spacing.space3},
  copy: {flex: 1, minWidth: 0, gap: 2},
  label: {color: palette.navy, ...typography.bodyStrong},
  desc: {color: palette.muted, ...typography.caption},
  percentRow: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.space2},
  percentField: {flex: 1},
  error: {color: palette.danger, ...typography.meta},
  saved: {color: palette.teal, ...typography.meta},
});
