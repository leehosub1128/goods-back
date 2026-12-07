import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {AppRoute} from '../appNavigation';
import {AppIcon} from '../components/AppIcon';
import type {AppIconName} from '../components/AppIcon';
import {PressableScale, Reveal} from '../components/motion';
import {elevation, palette, radius, spacing, stroke, typography} from '../theme/palette';
import type {MemberRole} from '../types/models';

type MoreScreenProps = {
  readonly role: MemberRole;
  readonly unreadCount: number;
  readonly pendingJoinRequestCount?: number;
  readonly onNavigate: (route: AppRoute) => void;
};

type MoreItem = {
  readonly route: AppRoute;
  readonly label: string;
  readonly desc: string;
  readonly icon: AppIconName;
};

const standardItems: readonly MoreItem[] = [
  {route: 'calendar', label: '캘린더', desc: '날짜별 처리 이슈와 근무·공지 기록', icon: 'calendar-outline'},
  {route: 'checklists', label: '점검 체크리스트', desc: '배정된 점검 항목 확인과 완료', icon: 'clipboard-outline'},
  {route: 'attendance', label: '근태 관리', desc: '출퇴근과 요청 내역', icon: 'time-outline'},
  {route: 'inventory', label: '재고 관리', desc: '부족 재고와 발주', icon: 'archive-outline'},
  {route: 'notificationSettings', label: '알림 설정', desc: '기능별 알림 켜기/끄기', icon: 'notifications-outline'},
  {route: 'analytics', label: '이슈 분석', desc: '이슈 현황과 반복 문제 확인', icon: 'stats-chart-outline'},
  {route: 'stores', label: '매장 관리', desc: '매장 등록, 선택, 합류 코드', icon: 'storefront-outline'},
  {route: 'profile', label: '내 정보', desc: '프로필, 로그아웃, 계정 삭제', icon: 'person-circle-outline'},
] as const;

const ownerItems: readonly MoreItem[] = [
  {route: 'staffDirectory', label: '직원 관리', desc: '합류 요청 검토, 직원 목록과 시급 설정', icon: 'people-outline'},
  {route: 'payroll', label: '급여 관리', desc: '예상 급여와 지급 내역', icon: 'cash-outline'},
  {route: 'dashboard', label: '매장 운영 현황', desc: '사장님용 통합 대시보드', icon: 'analytics-outline'},
] as const;

const improvementItem: MoreItem = {route: 'improvement', label: '개선 제안 리포트', desc: '데이터 기반 개선 제안과 체크리스트', icon: 'trending-up-outline'};

export function MoreScreen({role, unreadCount, pendingJoinRequestCount = 0, onNavigate}: MoreScreenProps) {
  const items = role === 'OWNER' ? [...standardItems, improvementItem, ...ownerItems] : [...standardItems, improvementItem];
  return (
    <View style={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>더보기</Text>
      <Text style={styles.subtitle}>매장 운영에 필요한 기능을 선택하세요.</Text>
      <Reveal>
        <PressableScale pressedScale={0.98} accessibilityLabel={`알림 ${unreadCount}개`} accessibilityRole="button" onPress={() => onNavigate('notifications')} style={styles.alertRow}>
          <AppIcon color={palette.royalBlue} name="notifications-outline" size={22} />
          <View style={styles.copy}>
            <Text style={styles.label}>알림</Text>
            <Text style={styles.desc}>읽지 않은 알림</Text>
          </View>
          <Text style={styles.count}>{unreadCount}</Text>
        </PressableScale>
      </Reveal>
      {items.map((item, index) => (
        <Reveal delay={40 + Math.min(index, 8) * 35} key={item.route}>
          <PressableScale pressedScale={0.98} accessibilityLabel={item.route === 'staffDirectory' && pendingJoinRequestCount > 0 ? `${item.label}, 대기 중인 합류 요청 ${pendingJoinRequestCount}건` : item.label} accessibilityRole="button" onPress={() => onNavigate(item.route)} style={styles.row}>
            <AppIcon color={palette.royalBlue} name={item.icon} size={22} />
            <View style={styles.copy}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.desc}>{item.desc}</Text>
            </View>
            {item.route === 'staffDirectory' && pendingJoinRequestCount > 0 ? (
              <View accessibilityLabel={`대기 중인 합류 요청 ${pendingJoinRequestCount}건`} style={styles.joinBadge}>
                <Text style={styles.joinBadgeText}>{pendingJoinRequestCount > 99 ? '99+' : pendingJoinRequestCount}</Text>
              </View>
            ) : null}
            <AppIcon color={palette.muted} name="chevron-forward-outline" size={18} />
          </PressableScale>
        </Reveal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {gap: spacing.space2, paddingHorizontal: spacing.space4, paddingTop: spacing.space1, paddingBottom: spacing.space5},
  title: {color: palette.navy, ...typography.display},
  subtitle: {marginBottom: spacing.space2, color: palette.muted, ...typography.meta},
  alertRow: {minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.space3, paddingHorizontal: spacing.space4, borderWidth: stroke.hairline, borderColor: palette.paleBlueStrong, borderRadius: radius.card, backgroundColor: palette.paleBlue},
  row: {minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.space3, paddingHorizontal: spacing.space4, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface, ...elevation.card},
  copy: {flex: 1, minWidth: 0},
  label: {color: palette.navy, ...typography.bodyStrong},
  desc: {color: palette.muted, ...typography.caption},
  count: {minWidth: spacing.space6, paddingHorizontal: spacing.space2, borderRadius: radius.pill, color: palette.royalBlue, backgroundColor: palette.surface, textAlign: 'center', ...typography.label},
  joinBadge: {minWidth: 20, height: 20, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: palette.statusPending},
  joinBadgeText: {color: palette.surface, textAlign: 'center', ...typography.caption},
});
