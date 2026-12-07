import React, {useEffect} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {ActionButton} from '../../components/PdfControls';
import {StatePanel} from '../../components/PdfLayout';
import {PopIn, PressableScale, Reveal} from '../../components/motion';
import {palette, radius, spacing, stroke, typography} from '../../theme/palette';
import type {Notification} from './model';

export const typeLabels = {
  ISSUE_ASSIGNED: '이슈 배정',
  ISSUE_CREATED: '새 이슈',
  ISSUE_COMMENTED: '이슈 댓글',
  ISSUE_STATUS_CHANGED: '이슈 상태',
  ISSUE_URGENT_SET: '긴급 이슈',
  NOTICE_CREATED: '새 공지',
  WORKFORCE_REQUESTED: '직원 요청',
  WORKFORCE_DECIDED: '요청 처리',
  SUBSTITUTE_REQUESTED: '대타 요청',
  SUBSTITUTE_ASSIGNED: '대타 배정',
  CHECKLIST_ASSIGNED: '체크리스트',
  INVENTORY_UPDATED: '재고 변경',
  INVENTORY_LOW_STOCK: '재고 부족',
  ANALYTICS_UPDATED: '분석 업데이트',
  STORE_JOIN_REQUESTED: '매장 합류 요청',
  STORE_JOIN_APPROVED: '합류 승인',
  STORE_JOIN_REJECTED: '합류 거부',
  STORE_ACCESS_REVOKED: '매장 접근 해제',
  STORE_MEMBER_LEFT: '직원 탈퇴',
} as const;

type NotificationInboxProps = {
  readonly notifications: readonly Notification[];
  readonly onBack: () => void;
  readonly onRead: (notificationId: number) => void;
  readonly onReadAll: () => void;
  readonly onOpen: (notification: Notification) => void;
};

function formattedDate(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {dateStyle: 'short', timeStyle: 'short'}).format(new Date(value));
}

export function NotificationInbox({notifications, onBack, onRead, onReadAll, onOpen}: NotificationInboxProps) {
  const unread = notifications.filter(item => !item.read).length;
  return (
    <View style={notificationStyles.stack}>
      <View style={notificationStyles.header}>
        <Pressable accessibilityLabel="공지로 돌아가기" accessibilityRole="button" onPress={onBack} style={notificationStyles.back}>
          <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={22} />
          <Text style={notificationStyles.backText}>공지</Text>
        </Pressable>
        <Text accessibilityRole="header" style={notificationStyles.title}>알림</Text>
        <View style={notificationStyles.headerAction}>
          <ActionButton label="모두 읽음" disabled={unread === 0} onPress={onReadAll} variant="outline" />
        </View>
      </View>
      {notifications.length === 0 ? <StatePanel kind="empty" message="아직 도착한 알림이 없습니다." /> : notifications.map((notification, index) => (
        <Reveal delay={Math.min(index, 8) * 50} distance={16} key={notification.notificationId}>
        <PressableScale
          accessibilityLabel={`${notification.read ? '읽음' : '안 읽음'} ${notification.title}`}
          accessibilityRole="button"
          pressedScale={0.98}
          onPress={() => { onRead(notification.notificationId); onOpen(notification); }}
          style={[notificationStyles.card, !notification.read && notificationStyles.unreadCard]}>
          <View style={notificationStyles.row}>
            <Text style={notificationStyles.type}>{typeLabels[notification.type]}</Text>
            <Text style={notificationStyles.meta}>{formattedDate(notification.createdAt)}</Text>
          </View>
          <View style={notificationStyles.titleRow}>
            {!notification.read ? <PopIn delay={200 + Math.min(index, 8) * 50} from={0.2}><View accessibilityLabel="안 읽음" style={notificationStyles.dot} /></PopIn> : null}
            <Text style={notificationStyles.cardTitle}>{notification.title}</Text>
          </View>
          <Text style={notificationStyles.body}>{notification.body}</Text>
        </PressableScale>
        </Reveal>
      ))}
    </View>
  );
}

type LiveToastProps = {
  readonly notification: Notification;
  readonly onDismiss: () => void;
  readonly onOpen: (notification: Notification) => void;
};

const TOAST_AUTO_DISMISS_MS = 5000;

export function LiveToast({notification, onDismiss, onOpen}: LiveToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, TOAST_AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart the timer only when a genuinely new notification arrives
  }, [notification.notificationId]);

  return (
    <View accessibilityLiveRegion="polite" style={notificationStyles.toast}>
      <Pressable accessibilityLabel={`${typeLabels[notification.type]} 알림 ${notification.title}`} accessibilityRole="button" onPress={() => onOpen(notification)} style={notificationStyles.toastBody}>
        <Text style={notificationStyles.toastLabel}>{typeLabels[notification.type]}</Text>
        <Text style={notificationStyles.toastTitle}>{notification.title}</Text>
      </Pressable>
      <Pressable accessibilityLabel="알림 닫기" accessibilityRole="button" onPress={onDismiss} style={notificationStyles.dismiss}>
        <AppIcon color={palette.muted} name="close-outline" size={22} />
      </Pressable>
    </View>
  );
}

const notificationStyles = StyleSheet.create({
  stack: {gap: spacing.space3, paddingHorizontal: spacing.space5, paddingVertical: spacing.space5},
  header: {flexDirection: 'row', alignItems: 'center', gap: spacing.space2},
  back: {minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.space1},
  backText: {color: palette.royalBlue, ...typography.bodyStrong},
  title: {flex: 1, color: palette.navy, ...typography.title},
  headerAction: {minWidth: 96},
  card: {gap: spacing.space2, padding: spacing.space4, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: 16, backgroundColor: palette.surface},
  unreadCard: {borderColor: palette.paleBlueStrong, backgroundColor: palette.softFill},
  row: {flexDirection: 'row', justifyContent: 'space-between', gap: spacing.space2},
  type: {color: palette.royalBlue, ...typography.label},
  meta: {flexShrink: 1, color: palette.muted, ...typography.caption},
  titleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.space2},
  dot: {width: 7, height: 7, borderRadius: radius.pill, backgroundColor: palette.primary},
  cardTitle: {flex: 1, color: palette.navy, ...typography.bodyStrong},
  body: {color: palette.text, ...typography.body},
  // Floats just below the top header bar (not inline in scrollable content, not down by the
  // bottom tab bar) so a new notification appears where the user is already looking.
  toast: {position: 'absolute', left: spacing.space5, right: spacing.space5, top: 58 + spacing.space3, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.space4, borderWidth: stroke.hairline, borderColor: palette.paleBlueStrong, borderRadius: 16, backgroundColor: palette.surface, shadowColor: '#101828', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.12, shadowRadius: 12, elevation: 6},
  toastBody: {flex: 1, minHeight: 64, justifyContent: 'center'},
  toastLabel: {color: palette.royalBlue, ...typography.caption},
  toastTitle: {color: palette.navy, ...typography.bodyStrong},
  dismiss: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
});
