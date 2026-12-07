import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {Header} from '../../components/PdfControls';
import {MetricCard} from '../../components/PdfData';
import {MobilePage, StatePanel} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {MemberRole} from '../../types/models';
import type {Dashboard} from './model';
import {styles} from './styles';

type DashboardScreenProps = {
  readonly role: MemberRole;
  readonly ownedStoreIds: readonly number[];
  readonly dashboard?: Dashboard;
  readonly loading?: boolean;
  readonly error?: string;
  readonly onRetry?: () => void;
  readonly onCreateStore?: () => void;
  readonly onBack?: () => void;
};

const totalKeys = [
  'unresolvedIssues', 'staleIssues', 'lowStockItems', 'recommendedOrderQuantity',
  'pendingRequests', 'approvedMinutes', 'estimatedPreTaxKrw',
] as const;

function reconciles(dashboard: Dashboard): boolean {
  return totalKeys.every(key =>
    dashboard.stores.reduce((sum, store) => sum + store.totals[key], 0) === dashboard.overall[key],
  );
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours}시간${remainder ? ` ${remainder}분` : ''}`;
}

function formatKrw(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`;
}

function Totals({totals}: {readonly totals: Dashboard['overall']}) {
  return (
    <View style={styles.metricGrid}>
      <View style={styles.metricCell}><MetricCard label="미해결 이슈" value={`${totals.unresolvedIssues}건`} tone="open" /></View>
      <View style={styles.metricCell}><MetricCard label="7일 이상" value={`${totals.staleIssues}건`} tone="pending" /></View>
      <View style={styles.metricCell}><MetricCard label="부족 재고" value={`${totals.lowStockItems}개`} tone="error" /></View>
      <View style={styles.metricCell}><MetricCard label="발주 권장" value={`${totals.recommendedOrderQuantity}개`} tone="pending" /></View>
      <View style={styles.metricCell}><MetricCard label="대기 요청" value={`${totals.pendingRequests}건`} tone="pending" /></View>
      <View style={styles.metricCell}><MetricCard label="승인 근무" value={formatMinutes(totals.approvedMinutes)} tone="done" /></View>
    </View>
  );
}

export function DashboardScreen({
  role,
  ownedStoreIds,
  dashboard,
  loading = false,
  error,
  onRetry,
  onCreateStore,
  onBack,
}: DashboardScreenProps) {
  const [selectedStoreId, setSelectedStoreId] = useState<number>();
  const header = <Header title="매장 운영 현황" onBack={onBack} />;

  if (role !== 'OWNER') {
    return <MobilePage header={header}><StatePanel kind="empty" message="사장님만 통합 대시보드를 볼 수 있습니다." /></MobilePage>;
  }
  if (error) {
    return <MobilePage header={header}><StatePanel kind="error" message="대시보드를 불러오지 못했습니다." actionLabel="다시 시도" onAction={onRetry} /></MobilePage>;
  }
  if (loading || !dashboard) {
    return <MobilePage header={header}><StatePanel kind="loading" message="대시보드를 불러오는 중입니다." /></MobilePage>;
  }

  const ownedIds = new Set(ownedStoreIds);
  if (dashboard.stores.some(store => !ownedIds.has(store.storeId))) {
    return <MobilePage header={header}><StatePanel kind="error" message="안전하지 않은 매장 데이터는 표시하지 않습니다." actionLabel="다시 시도" onAction={onRetry} /></MobilePage>;
  }
  if (!reconciles(dashboard)) {
    return <MobilePage header={header}><StatePanel kind="error" message="매장 합계가 맞지 않아 데이터를 표시하지 않습니다." actionLabel="다시 시도" onAction={onRetry} /></MobilePage>;
  }
  if (dashboard.stores.length === 0) {
    return <MobilePage header={header}><StatePanel kind="empty" message="운영 중인 매장이 없습니다. 첫 매장을 만들면 통합 현황을 볼 수 있습니다." actionLabel="첫 매장 만들기" onAction={onCreateStore} /></MobilePage>;
  }

  const selected = dashboard.stores.find(store => store.storeId === selectedStoreId);
  return (
    <MobilePage header={header}>
      <View style={styles.stack}>
        <View style={styles.headingBlock}>
          <Text accessibilityRole="header" style={styles.title}>전체 {dashboard.stores.length}개 매장</Text>
          <Text style={styles.meta}>{dashboard.month} · 소유 매장만 집계</Text>
        </View>
        <Totals totals={dashboard.overall} />
        <View style={styles.payroll}>
          <Text style={styles.payrollLabel}>승인 근무 예상 급여</Text>
          <Text style={styles.payrollValue}>{formatKrw(dashboard.overall.estimatedPreTaxKrw)}</Text>
          <Text style={styles.meta}>세전 예상액</Text>
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>매장별 현황</Text>
          {dashboard.stores.map(store => {
            const selectedStore = store.storeId === selectedStoreId;
            return (
            <Pressable
              accessibilityLabel={`${store.storeName} 상세 보기`}
              accessibilityRole="button"
              accessibilityState={{selected: selectedStore}}
              aria-selected={selectedStore}
              key={store.storeId}
              onPress={() => setSelectedStoreId(store.storeId)}
              style={({pressed}) => [styles.storeCard, selectedStore && styles.storeCardSelected, pressed && styles.pressed]}>
              <View style={styles.storeHeading}>
                <Text style={styles.storeName}>{store.storeName}</Text>
                <Text style={styles.selection}>{selectedStore ? '선택됨' : '상세 보기'}</Text>
                <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={18} />
              </View>
              <Text style={styles.summary}>미해결 {store.totals.unresolvedIssues} · 부족 재고 {store.totals.lowStockItems} · 대기 요청 {store.totals.pendingRequests}</Text>
            </Pressable>
            );
          })}
        </View>
        {selected ? (
          <View accessibilityLiveRegion="polite" style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{selected.storeName} 운영 상세</Text>
            <Totals totals={selected.totals} />
            <View style={styles.detailCard}>
              <Text style={styles.detailTitle}>분석과 개선</Text>
              <Text style={styles.detailText}>기간 이슈 {selected.analytics.totalCount}건 · 이전 기간 대비 {selected.analytics.totalChange >= 0 ? '+' : ''}{selected.analytics.totalChange}건</Text>
              <Text style={styles.detailText}>개선 제안 {selected.improvement.recommendations.length}건</Text>
              {selected.improvement.recommendations.map(item => (
                <View key={item.code} style={styles.recommendationRow}>
                  <AppIcon color={palette.royalBlue} name="sparkles-outline" size={16} />
                  <Text style={styles.recommendation}>{item.title}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </MobilePage>
  );
}
