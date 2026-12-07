import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Pressable, Text, TextInput, View} from 'react-native';
import {insightsApi} from '../../api/insightsApi';
import {AppIcon} from '../../components/AppIcon';
import {BottomSheet, Reveal} from '../../components/motion';
import {ActionButton, Header, SegmentedTabs} from '../../components/PdfControls';
import {MobilePage} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import {AnalyticsView, RepeatsView} from './AnalyticsView';
import {ImprovementView} from './ImprovementView';
import type {Analytics, ImprovementReport} from './model';
import {insightsStyles as styles} from './insightsStyles';
import {PeriodTabs} from './PeriodTabs';
import {formatDate, periodRange, shiftRange, validateRange} from './periodRange';
import type {DateRange, Period} from './periodRange';

type InsightsApi = Pick<typeof insightsApi,
  | 'getIssueAnalytics'
  | 'getImprovementRecommendations'
  | 'createChecklistTemplate'
  | 'assignChecklist'
  | 'completeChecklistTask'
  | 'downloadImprovementCsv'>;

type InsightsScreenProps = {
  readonly token: string;
  readonly storeId: number;
  readonly memberId: number;
  readonly view?: 'analytics' | 'improvement';
  readonly today?: string;
  readonly api?: InsightsApi;
  readonly onBack?: () => void;
  readonly tabBar?: React.ReactNode;
  readonly refreshToken?: number;
};

type InsightTab = 'analytics' | 'repeats' | 'improvement';
const insightTabs = [
  {key: 'analytics', label: '전체 분석'},
  {key: 'repeats', label: '반복 이슈'},
  {key: 'improvement', label: '개선 제안'},
] as const;

function reconciles(analytics: Analytics, report: ImprovementReport): boolean {
  const statuses = analytics.statusCounts.reduce((sum, item) => sum + item.count, 0);
  const types = analytics.typeRatios.reduce((sum, item) => sum + item.count, 0);
  const hourly = analytics.hourly.reduce((sum, item) => sum + item.count, 0);
  const daily = analytics.daily.reduce((sum, item) => sum + item.count, 0);
  const expectedRatio = analytics.totalCount === 0 ? 0 : 1;
  const ratioTotal = analytics.typeRatios.reduce((sum, item) => sum + item.ratio, 0);
  const ratiosMatchCounts = analytics.typeRatios.every(item =>
    Math.abs(item.ratio - (analytics.totalCount === 0 ? 0 : item.count / analytics.totalCount)) < 0.000_001,
  );
  return statuses === analytics.totalCount && types === analytics.totalCount &&
    hourly === analytics.totalCount && daily === analytics.totalCount &&
    Math.abs(ratioTotal - expectedRatio) < 0.000_001 && ratiosMatchCounts &&
    report.aggregates.totalIssues === analytics.totalCount;
}

export function InsightsScreen({
  token,
  storeId,
  memberId,
  view = 'analytics',
  today,
  api = insightsApi,
  onBack,
  tabBar,
  refreshToken,
}: InsightsScreenProps) {
  const referenceToday = today ?? formatDate(new Date());
  const [periodOpen, setPeriodOpen] = useState(false);
  const [tab, setTab] = useState<InsightTab>(view === 'improvement' ? 'improvement' : 'analytics');
  const [period, setPeriod] = useState<Period>('week');
  const [range, setRange] = useState<DateRange>(() => periodRange('week', referenceToday));
  const [draft, setDraft] = useState<DateRange>(range);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [report, setReport] = useState<ImprovementReport | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [completedCodes, setCompletedCodes] = useState<ReadonlySet<string>>(() => new Set());
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(false);
    void Promise.all([
      api.getIssueAnalytics(token, storeId, range),
      api.getImprovementRecommendations(token, storeId, range),
    ]).then(([nextAnalytics, nextReport]) => {
      if (!current) return;
      if (!reconciles(nextAnalytics, nextReport)) {
        setLoadError(true);
        return;
      }
      setAnalytics(nextAnalytics);
      setReport(nextReport);
      setCompletedCodes(new Set());
    }).catch(() => {
      if (current) setLoadError(true);
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [api, range, refreshToken, reload, storeId, token]);

  function selectPeriod(key: Period): void {
    if (key === 'custom') {
      setPeriod('custom');
      setDraft(range);
      return;
    }
    if (key === 'day' || key === 'week' || key === 'month') {
      setPeriod(key);
      setRange(periodRange(key, referenceToday));
      setRangeError(null);
    }
  }

  function applyCustomRange(): void {
    const error = validateRange(draft);
    setRangeError(error);
    if (!error) setRange(draft);
  }

  async function completeRecommendation(code: string): Promise<void> {
    const recommendation = report?.recommendations.find(item => item.code === code);
    if (!recommendation) return;
    setPendingCode(code);
    setActionMessage(null);
    try {
      const template = await api.createChecklistTemplate(token, storeId, {
        title: recommendation.title,
        tasks: [recommendation.description],
      });
      const assignment = await api.assignChecklist(token, storeId, template.templateId, memberId);
      const task = assignment.tasks[0];
      if (!task) {
        setActionMessage('실행 항목을 완료하지 못했습니다. 다시 시도해 주세요.');
        return;
      }
      await api.completeChecklistTask(token, storeId, assignment.assignmentId, task.taskId);
      setCompletedCodes(previous => new Set([...previous, code]));
      setActionMessage('실행 항목을 완료했습니다.');
    } catch {
      setActionMessage('실행 항목을 완료하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setPendingCode(null);
    }
  }

  async function download(): Promise<void> {
    setActionMessage(null);
    try {
      await api.downloadImprovementCsv(token, storeId, range);
      setActionMessage('리포트를 저장했습니다.');
    } catch {
      setActionMessage('이 기기에서는 리포트를 공유할 수 없습니다.');
    }
  }

  const periodLabel = period === 'month' ? `${range.from.slice(0, 4)}년 ${Number(range.from.slice(5, 7))}월` : range.from === range.to ? range.from.replaceAll('-', '.') : `${range.from.slice(5).replace('-', '.')} ~ ${range.to.slice(5).replace('-', '.')}`;
  const header = (
    <Header
      title="이슈 분석"
      onBack={onBack}
      trailing={(
        <Pressable accessibilityLabel={`조회 기간 변경, ${periodLabel}`} accessibilityRole="button" onPress={() => setPeriodOpen(true)} style={styles.periodPill}>
          <AppIcon color={palette.text} name="calendar-outline" size={13} />
          <Text style={styles.periodPillText}>{periodLabel}</Text>
          <AppIcon color={palette.muted} name="chevron-down-outline" size={12} />
        </Pressable>
      )}
    />
  );
  return (
    <View style={styles.screen}>
      <MobilePage header={header} tabBar={tabBar}>
        <View style={styles.content}>
        <SegmentedTabs accessibilityLabel="분석 보기" activeKey={tab} options={insightTabs} onChange={key => setTab(key === 'repeats' || key === 'improvement' ? key : 'analytics')} />
        {loading && !analytics ? (
          <View accessibilityState={{busy: true}} style={styles.state}>
            <ActivityIndicator color={palette.royalBlue} />
            <Text style={styles.stateText}>통계와 운영 개선을 불러오는 중입니다.</Text>
          </View>
        ) : null}
        {loadError ? (
          <View accessibilityLabel="통계와 운영 개선을 불러오지 못했습니다." accessibilityRole="alert" style={styles.state}>
            <Text style={styles.stateText}>통계와 운영 개선을 불러오지 못했습니다.</Text>
            <ActionButton label="다시 시도" onPress={() => setReload(value => value + 1)} variant="outline" />
          </View>
        ) : null}
        {!loadError && tab !== 'improvement' && analytics?.totalCount === 0 ? (
          <View style={styles.state}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>데이터 부족</Text>
            <Text style={styles.stateText}>선택한 기간에 분석할 이슈 데이터가 없습니다.</Text>
          </View>
        ) : null}
        {!loadError && tab === 'analytics' && analytics && analytics.totalCount > 0 ? <Reveal distance={40} from="right" key="analytics" style={styles.content}><AnalyticsView analytics={analytics} /></Reveal> : null}
        {!loadError && tab === 'repeats' && analytics && analytics.totalCount > 0 ? <Reveal distance={40} from="right" key="repeats" style={styles.content}><RepeatsView analytics={analytics} /></Reveal> : null}
        {!loadError && tab === 'improvement' && report ? (
          <Reveal distance={40} from="right" key="improvement" style={styles.content}>
          <ImprovementView
            completedCodes={completedCodes}
            message={actionMessage}
            onComplete={code => { void completeRecommendation(code); }}
            onDownload={() => { void download(); }}
            pendingCode={pendingCode}
            report={report}
          />
          </Reveal>
        ) : null}
        {loading && analytics ? <ActivityIndicator accessibilityLabel="통계 갱신 중" color={palette.royalBlue} /> : null}
        </View>
      </MobilePage>
      <BottomSheet closeLabel="조회 기간 닫기" onClose={() => setPeriodOpen(false)} visible={periodOpen}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>조회 기간</Text>
        <View style={styles.custom}>
        <PeriodTabs active={period} onChange={selectPeriod} />
        {period === 'custom' ? (
          <View style={styles.custom}>
            <View style={styles.dateFields}>
              <TextInput accessibilityLabel="시작일" onChangeText={from => setDraft({...draft, from})} placeholder="YYYY-MM-DD" style={styles.dateField} value={draft.from} />
              <TextInput accessibilityLabel="종료일" onChangeText={to => setDraft({...draft, to})} placeholder="YYYY-MM-DD" style={styles.dateField} value={draft.to} />
            </View>
            {rangeError ? <Text accessibilityRole="alert" style={styles.error}>{rangeError}</Text> : null}
            <ActionButton label="기간 적용" onPress={applyCustomRange} variant="outline" />
          </View>
        ) : null}
        <View style={styles.rangeRow}>
          <Pressable accessibilityLabel="이전 기간" accessibilityRole="button" onPress={() => setRange(shiftRange(range, -1))} style={styles.arrow}>
            <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={20} />
          </Pressable>
          <Text accessibilityLabel={`조회 기간 ${range.from}부터 ${range.to}까지`} style={styles.rangeText}>
            {range.from.replaceAll('-', '.')} ~ {range.to.replaceAll('-', '.')}
          </Text>
          <Pressable accessibilityLabel="다음 기간" accessibilityRole="button" onPress={() => setRange(shiftRange(range, 1))} style={styles.arrow}>
            <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={20} />
          </Pressable>
        </View>

          <ActionButton label="닫기" onPress={() => setPeriodOpen(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

type FocusedInsightsProps = Omit<InsightsScreenProps, 'view'>;

export function AnalyticsScreen(props: FocusedInsightsProps) {
  return <InsightsScreen {...props} view="analytics" />;
}

export function ImprovementScreen(props: FocusedInsightsProps) {
  return <InsightsScreen {...props} view="improvement" />;
}
