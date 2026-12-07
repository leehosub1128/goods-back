import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {insightsApi} from '../api/insightsApi';
import {issuesApi} from '../api/issuesApi';
import type {AppRoute} from '../appNavigation';
import {AppIcon} from '../components/AppIcon';
import type {AppIconName} from '../components/AppIcon';
import {PopIn, PressableScale, Reveal, useCountUp} from '../components/motion';
import {StatusPill} from '../components/PdfData';
import {ProgressRing} from '../components/ProgressRing';
import {SectionCard, StatePanel} from '../components/PdfLayout';
import type {Analytics} from '../features/insights/model';
import {formatDate, periodRange} from '../features/insights/periodRange';
import type {IssueResponse} from '../features/issues/model';
import {issueStatus, issueTime, issueTypes, issueTypeTone, responseDataUri} from '../features/issues/workspaceHelpers';
import {elevation, palette, radius, spacing, stroke, typography} from '../theme/palette';
import type {Store} from '../types/models';
import {showError} from '../utils/errors';

type HomeScreenProps = {
  readonly store: Store | null;
  readonly token: string;
  readonly storeId: number | null;
  readonly role: 'OWNER' | 'STAFF';
  readonly memberId: number;
  readonly issueRefreshToken: number;
  readonly noticeCount: number;
  readonly onMove: (route: AppRoute) => void;
  readonly onQuickIssue: () => void;
  readonly onOpenIssue?: (issueId: number) => void;
};

const PREVIEW_LIMIT = 2;
const byNewest = (a: IssueResponse, b: IssueResponse) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf();
const isActive = (issue: IssueResponse) => issue.status === 'OPEN' || issue.status === 'IN_PROGRESS';
const isUrgent = (issue: IssueResponse) => issue.priority === 'HIGH' && isActive(issue);

const tileTone = {
  urgent: {fill: palette.paleRed, color: palette.danger},
  progress: {fill: palette.paleBlue, color: palette.royalBlue},
  done: {fill: palette.paleGreen, color: palette.statusDone},
  review: {fill: palette.softFill, color: palette.muted},
} as const;

export function HomeScreen({token, storeId, role, memberId, issueRefreshToken, onMove, onQuickIssue, onOpenIssue}: HomeScreenProps) {
  const [issues, setIssues] = useState<readonly IssueResponse[]>([]);
  const [thumbnails, setThumbnails] = useState<Readonly<Record<number, string>>>({});
  const [week, setWeek] = useState<Analytics | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let current = true;
    setLoadFailed(false);
    if (!token || storeId === null) {
      setIssues([]);
      setThumbnails({});
      setWeek(null);
      return () => { current = false; };
    }
    void issuesApi.getIssueRecords(token, storeId).then(records => {
      if (!current) return;
      setIssues(records);
      for (const issue of previewFor(records, role, memberId)) {
        const attachment = issue.attachments[0];
        if (!attachment) continue;
        void issuesApi.downloadIssueAttachment(token, storeId, issue.issueId, attachment.attachmentId)
          .then(responseDataUri)
          .then(uri => { if (current) setThumbnails(value => ({...value, [issue.issueId]: uri})); })
          .catch(() => undefined);
      }
    }).catch(error => {
      if (!current) return;
      setIssues([]);
      setLoadFailed(true);
      showError(error);
    });
    Promise.resolve(insightsApi.getIssueAnalytics(token, storeId, periodRange('week', formatDate(new Date()))))
      .then(next => { if (current) setWeek(next ?? null); })
      .catch(() => { if (current) setWeek(null); });
    return () => { current = false; };
  }, [issueRefreshToken, memberId, reload, role, storeId, token]);

  const today = formatDate(new Date());
  const urgentCount = issues.filter(isUrgent).length;
  const progressCount = issues.filter(issue => issue.status === 'IN_PROGRESS').length;
  const doneTodayCount = issues.filter(issue => issue.status === 'CLOSED' && formatDate(new Date(issue.closedAt ?? issue.updatedAt)) === today).length;
  const reviewCount = issues.filter(issue => issue.status === 'OPEN' || issue.status === 'RESOLVED').length;
  const preview = previewFor(issues, role, memberId);
  const openIssue = (issueId: number) => onOpenIssue ? onOpenIssue(issueId) : onMove('issues');
  const now = new Date();

  return (
    <View style={styles.page}>
      <Reveal style={styles.greetingRow}>
        <View style={styles.greetingCopy}>
          <Text style={styles.hello}>안녕하세요!</Text>
          <Text accessibilityRole="header" style={styles.pageTitle}>오늘도 좋은 하루예요!</Text>
          <Text style={styles.pageSubtitle}>매장의 모든 일이 끝까지 처리되도록 도와드릴게요.</Text>
        </View>
        <View style={styles.greetingSide}>
          <Text style={styles.date}>{now.getMonth() + 1}월 {now.getDate()}일 ({['일', '월', '화', '수', '목', '금', '토'][now.getDay()]})</Text>
          <PressableScale accessibilityLabel="오늘의 일정 보기" accessibilityRole="button" onPress={() => onMove('calendar')} pressedScale={0.94} style={styles.schedulePill}>
            <Text style={styles.schedulePillText}>오늘의 일정</Text>
            <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={13} />
          </PressableScale>
        </View>
      </Reveal>

      {loadFailed ? <StatePanel kind="error" message="이슈를 불러오지 못했습니다." actionLabel="다시 시도" onAction={() => setReload(value => value + 1)} /> : null}

      {loadFailed ? null : <Reveal delay={70}><SectionCard title="오늘의 이슈" linkLabel="전체 보기" onLink={() => onMove('issues')}>
        <View style={styles.tileRow}>
          <PopIn delay={160} style={styles.tileSlot}><Tile accessibilityLabel="home-urgent-issue-count" icon="alert-circle-outline" label="긴급" tone="urgent" value={urgentCount} onPress={() => onMove('issues')} /></PopIn>
          <PopIn delay={230} style={styles.tileSlot}><Tile accessibilityLabel="home-progress-issue-count" icon="sync-outline" label="처리 중" tone="progress" value={progressCount} onPress={() => onMove('issues')} /></PopIn>
          <PopIn delay={300} style={styles.tileSlot}><Tile accessibilityLabel="home-completed-issue-count" icon="checkmark-circle-outline" label="완료" tone="done" value={doneTodayCount} onPress={() => onMove('issues')} /></PopIn>
          <PopIn delay={370} style={styles.tileSlot}><Tile accessibilityLabel="home-review-issue-count" icon="document-text-outline" label="확인 필요" tone="review" value={reviewCount} onPress={() => onMove('issues')} /></PopIn>
        </View>
      </SectionCard></Reveal>}

      {loadFailed ? null : <Reveal delay={140}><SectionCard
        title="우선 확인할 이슈"
        badge={preview.length > 0 ? <PopIn delay={420} from={0.3}><View style={styles.countBadge}><Text style={styles.countBadgeText}>{preview.length}</Text></View></PopIn> : undefined}
        linkLabel="전체 보기"
        onLink={() => onMove('issues')}>
        {preview.length === 0 ? <Text style={styles.empty}>지금 확인할 이슈가 없습니다.</Text> : null}
        {preview.map((issue, index) => {
          const status = issueStatus(issue.status);
          const type = issueTypes.find(option => option.key === issue.issueType);
          const thumbnail = thumbnails[issue.issueId];
          return (
            <Reveal delay={260 + index * 90} distance={28} from="right" key={issue.issueId}>
            <PressableScale
              accessibilityLabel={`${issue.title} 상세 보기`}
              pressedScale={0.98}
              accessibilityRole="button"
              onPress={() => openIssue(issue.issueId)}
              style={[styles.previewRow, index > 0 && styles.previewDivider]}>
              <View style={styles.thumb}>
                {thumbnail
                  ? <Image accessibilityLabel={`${issue.title} 사진`} resizeMode="cover" source={{uri: thumbnail}} style={styles.thumbImage} />
                  : <AppIcon color={palette.royalBlue} name={type?.icon ?? 'image-outline'} size={26} />}
              </View>
              <View style={styles.previewBody}>
                <View style={styles.pillRow}>
                  <StatusPill label={type?.label ?? '기타'} tone={issueTypeTone(issue.issueType)} />
                </View>
                <Text style={styles.previewTitle}>{issue.title}</Text>
                <Text numberOfLines={1} style={styles.previewContent}>{issue.content}</Text>
                <View style={styles.previewMetaRow}>
                  <AppIcon color={palette.muted} name="time-outline" size={13} />
                  <Text style={styles.previewMeta}>{issueTime(issue.createdAt)}</Text>
                  {issue.priority === 'HIGH' ? <StatusPill label="긴급" tone="error" /> : <StatusPill label={status.label} tone={status.tone} />}
                  {role === 'OWNER' ? <Text numberOfLines={1} style={styles.previewAssignee}>{`담당 ${issue.assigneeName ?? '미지정'}`}</Text> : null}
                </View>
              </View>
              <AppIcon color={palette.muted} name="chevron-forward-outline" size={18} />
            </PressableScale>
            </Reveal>
          );
        })}
      </SectionCard></Reveal>}

      <View style={styles.actionRow}>
        <PopIn delay={300} style={styles.actionSlot}><QuickAction label="이슈 등록" detail="사진과 함께" icon="camera-outline" color={palette.royalBlue} fill="#F0F6FD" onPress={onQuickIssue} /></PopIn>
        <PopIn delay={370} style={styles.actionSlot}><QuickAction label="AI 브리핑" detail="교대 요약" icon="sparkles-outline" color={palette.royalBlue} fill="#F0F6FD" onPress={() => onMove('issues')} /></PopIn>
        <PopIn delay={440} style={styles.actionSlot}><QuickAction label="매장 리포트" detail="운영 현황" icon="stats-chart-outline" color={palette.statusDone} fill="#EEF9F7" onPress={() => onMove('analytics')} /></PopIn>
        <PopIn delay={510} style={styles.actionSlot}><QuickAction label="체크리스트" detail="점검 항목" icon="clipboard-outline" color={palette.statusPending} fill="#FDF9ED" onPress={() => onMove('checklists')} /></PopIn>
      </View>

      {week && !loadFailed ? <Reveal delay={280}><WeekSummary issues={issues} week={week} /></Reveal> : null}
    </View>
  );
}

function previewFor(issues: readonly IssueResponse[], role: 'OWNER' | 'STAFF', memberId: number): readonly IssueResponse[] {
  const active = issues.filter(isActive).slice().sort(byNewest);
  // STAFF sees their own assigned work first; OWNER sees issues that still need an assignee first.
  const rank = (issue: IssueResponse) => (isUrgent(issue) ? 2 : 0)
    + ((role === 'STAFF' ? issue.assigneeId === memberId : issue.assigneeId === null) ? 1 : 0);
  return active.slice().sort((left, right) => rank(right) - rank(left)).slice(0, PREVIEW_LIMIT);
}

function WeekSummary({issues, week}: {readonly issues: readonly IssueResponse[]; readonly week: Analytics}) {
  const completed = week.statusCounts.filter(item => item.status === 'RESOLVED' || item.status === 'CLOSED').reduce((sum, item) => sum + item.count, 0);
  const rate = week.totalCount === 0 ? 0 : Math.round((completed / week.totalCount) * 100);
  const durations = issues.flatMap(issue => {
    const finishedAt = issue.resolvedAt ?? issue.closedAt;
    if (!finishedAt || finishedAt.slice(0, 10) < week.from || finishedAt.slice(0, 10) > week.to) return [];
    const minutes = (new Date(finishedAt).valueOf() - new Date(issue.createdAt).valueOf()) / 60000;
    return minutes >= 0 ? [minutes] : [];
  });
  const average = durations.length === 0 ? null : Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);
  return (
    <SectionCard title="이번 주 처리 현황" trailing={<View style={styles.weekChip}><Text style={styles.weekChipText}>이번 주</Text></View>}>
      <View style={styles.weekBody}>
        <ProgressRing accessibilityLabel={`이슈 해결률 ${rate}%`} percent={rate} />
        <View style={styles.weekLead}>
          <Text style={styles.weekLabel}>이슈 해결률</Text>
          <Text style={styles.previewMeta}>{week.totalCount}건 중 {completed}건</Text>
        </View>
        <View aria-hidden style={styles.weekDivider} />
        <View style={styles.weekRows}>
          <WeekRow icon="time-outline" label="평균 처리 시간" value={average === null ? '-' : formatMinutes(average)} />
          <WeekRow icon="document-text-outline" label="총 이슈" value={`${week.totalCount}건`} delta={week.totalChange} />
          <WeekRow icon="repeat-outline" label="반복 이슈" value={`${week.repeats.length}건`} />
        </View>
      </View>
    </SectionCard>
  );
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}분`;
  const remainder = minutes % 60;
  return `${Math.floor(minutes / 60)}시간${remainder ? ` ${remainder}분` : ''}`;
}

function WeekRow({icon, label, value, delta}: {readonly icon: AppIconName; readonly label: string; readonly value: string; readonly delta?: number}) {
  return (
    <View style={styles.weekRow}>
      <Text style={styles.weekRowLabel}>{label}</Text>
      <Text style={styles.weekRowValue}>{value}</Text>
      {delta ? <Text accessibilityLabel={`지난주 대비 ${Math.abs(delta)}건 ${delta > 0 ? '증가' : '감소'}`} style={{color: delta > 0 ? palette.danger : palette.statusDone, ...typography.label}}>{delta > 0 ? '↑' : '↓'}{Math.abs(delta)}</Text> : null}
    </View>
  );
}

function Tile({accessibilityLabel, icon, label, tone, value, onPress}: {
  readonly accessibilityLabel: string;
  readonly icon: AppIconName;
  readonly label: string;
  readonly tone: keyof typeof tileTone;
  readonly value: number;
  readonly onPress: () => void;
}) {
  const colors = tileTone[tone];
  const shown = Math.round(useCountUp(value, 250));
  return (
    <PressableScale accessibilityLabel={accessibilityLabel} accessibilityRole="button" onPress={onPress} pressedScale={0.94} style={[styles.tile, {backgroundColor: colors.fill}]}>
      <AppIcon color={colors.color} name={icon} size={21} />
      <Text style={[styles.tileLabel, {color: colors.color}]}>{label}</Text>
      <Text style={[styles.tileValue, {color: colors.color}]}>{shown}</Text>
    </PressableScale>
  );
}

function QuickAction({label, detail, icon, color, fill, onPress}: {
  readonly label: string;
  readonly detail: string;
  readonly icon: AppIconName;
  readonly color: string;
  readonly fill: string;
  readonly onPress: () => void;
}) {
  return (
    <PressableScale accessibilityLabel={label} accessibilityRole="button" onPress={onPress} pressedScale={0.94} style={[styles.action, {backgroundColor: fill}]}>
      <AppIcon color={color} name={icon} size={20} />
      <Text numberOfLines={1} style={styles.actionLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.actionDetail}>{detail}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  page: {gap: 10, paddingHorizontal: spacing.screen, paddingTop: spacing.space1, paddingBottom: spacing.space4},
  greetingRow: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.space2, paddingHorizontal: 2, paddingBottom: 2},
  greetingCopy: {flex: 1, minWidth: 0},
  hello: {color: palette.text, ...typography.body},
  pageTitle: {color: palette.navy, ...typography.display},
  pageSubtitle: {color: palette.muted, ...typography.meta},
  greetingSide: {alignItems: 'flex-end', gap: 6},
  date: {color: palette.muted, ...typography.meta},
  schedulePill: {minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 9, borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: palette.paleBlueStrong, backgroundColor: palette.surface},
  schedulePillText: {color: palette.royalBlue, ...typography.label},
  tileRow: {flexDirection: 'row', gap: 6},
  tileSlot: {flex: 1, minWidth: 0},
  tile: {flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 8, borderRadius: radius.field},
  tileLabel: {marginTop: 4, ...typography.label},
  tileValue: {fontVariant: ['tabular-nums'], fontSize: 24.5, lineHeight: 29.5, fontWeight: '700', fontFamily: typography.display.fontFamily},
  countBadge: {minWidth: 18, height: 18, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: palette.red},
  countBadgeText: {color: palette.surface, ...typography.label},
  empty: {color: palette.muted, ...typography.body},
  previewRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  previewDivider: {paddingTop: 10, borderTopWidth: stroke.hairline, borderTopColor: palette.line},
  thumb: {width: 62, height: 50, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: radius.field, backgroundColor: palette.softFill},
  thumbImage: {width: '100%', height: '100%'},
  previewBody: {flex: 1, minWidth: 0, gap: 1},
  pillRow: {flexDirection: 'row', gap: spacing.space1},
  previewTitle: {color: palette.navy, ...typography.bodyStrong},
  previewContent: {color: palette.muted, ...typography.meta},
  previewMetaRow: {flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2},
  previewMeta: {color: palette.muted, ...typography.meta},
  previewAssignee: {flexShrink: 1, color: palette.muted, ...typography.meta},
  actionRow: {flexDirection: 'row', gap: 6},
  actionSlot: {flex: 1, minWidth: 0},
  action: {flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: spacing.space1, borderWidth: stroke.hairline, borderColor: '#E3EDF7', borderRadius: radius.field},
  actionLabel: {color: palette.navy, ...typography.metaStrong},
  actionDetail: {color: palette.muted, ...typography.caption},
  weekBody: {flexDirection: 'row', alignItems: 'center', gap: 10},
  weekLead: {gap: 2},
  weekDivider: {width: stroke.hairline, alignSelf: 'stretch', backgroundColor: palette.line},
  weekChip: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: palette.softFill},
  weekChipText: {color: palette.text, ...typography.caption},
  weekRows: {flex: 1, minWidth: 0, gap: 5},
  weekLabel: {color: palette.navy, ...typography.bodyStrong},
  weekRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.space1},
  weekRowLabel: {flex: 1, color: palette.muted, ...typography.meta},
  weekRowValue: {color: palette.navy, fontVariant: ['tabular-nums'], ...typography.metaStrong},
});
