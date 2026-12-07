import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {insightsApi} from '../../api/insightsApi';
import {issuesApi} from '../../api/issuesApi';
import {workforceApi} from '../../api/workforceApi';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {PressableScale, Reveal} from '../../components/motion';
import {Header} from '../../components/PdfControls';
import {StatusPill} from '../../components/PdfData';
import {MobilePage, SectionCard, StatePanel} from '../../components/PdfLayout';
import {elevation, palette, radius, spacing, stroke, typography} from '../../theme/palette';
import type {ChecklistAssignment} from '../insights/model';
import {formatDate} from '../insights/periodRange';
import type {IssueResponse} from '../issues/model';
import {issueStatus, issueTypes, issueTypeTone, responseDataUri, shortTime} from '../issues/workspaceHelpers';
import type {NoticeResponse} from '../notices/types';
import type {Shift} from '../workforce/model';
import {buildCalendar, emptyDay, monthGrid, monthLastDay, processedAt, shiftMonthKey} from './calendarEvents';

type CalendarApi = {
  readonly getIssueRecords: (token: string, storeId: number) => Promise<readonly IssueResponse[]>;
  readonly downloadIssueAttachment: (token: string, storeId: number, issueId: number, attachmentId: number) => Promise<Response>;
  readonly getShifts: (token: string, storeId: number, from: string, to: string) => Promise<readonly Shift[]>;
  readonly getChecklistAssignments: (token: string, storeId: number) => Promise<readonly ChecklistAssignment[]>;
};

const defaultApi: CalendarApi = {
  getIssueRecords: (token, storeId) => issuesApi.getIssueRecords(token, storeId),
  downloadIssueAttachment: (token, storeId, issueId, attachmentId) => issuesApi.downloadIssueAttachment(token, storeId, issueId, attachmentId),
  getShifts: (token, storeId, from, to) => workforceApi.getShifts(token, storeId, from, to),
  getChecklistAssignments: (token, storeId) => insightsApi.getChecklistAssignments(token, storeId),
};

type Props = {
  readonly token: string;
  readonly storeId: number;
  readonly notices: readonly NoticeResponse[];
  readonly today?: string;
  readonly refreshToken?: number;
  readonly api?: CalendarApi;
  readonly onBack: () => void;
  readonly onOpenIssue: (issueId: number) => void;
  readonly onOpenChecklists: () => void;
  readonly onOpenNotices: () => void;
  readonly onOpenAttendance: () => void;
};

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

function dayLabel(date: string): string {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  return `${month}월 ${day}일 (${weekdays[new Date(year, month - 1, day).getDay()]})`;
}

function IssueRow({issue, processed, photo, onPress}: {readonly issue: IssueResponse; readonly processed: boolean; readonly photo?: string; readonly onPress: () => void}) {
  const type = issueTypes.find(option => option.key === issue.issueType);
  const status = issueStatus(issue.status);
  const handled = processedAt(issue);
  const time = processed && handled ? `${shortTime(handled)} 처리` : `${shortTime(issue.createdAt)} 등록`;
  return (
    <PressableScale pressedScale={0.98} accessibilityLabel={`${issue.title} 상세 보기`} accessibilityRole="button" onPress={onPress} style={styles.issueRow}>
      <View style={styles.issueThumb}>
        {photo ? <Image accessibilityLabel={`${issue.title} 사진`} resizeMode="cover" source={{uri: photo}} style={styles.issueImage} /> : <AppIcon color={palette.royalBlue} name={type?.icon ?? 'image-outline'} size={20} />}
      </View>
      <View style={styles.issueBody}>
        <View style={styles.issuePills}>
          <StatusPill label={type?.label ?? '기타'} tone={issueTypeTone(issue.issueType)} />
          <StatusPill label={status.label} tone={status.tone} />
        </View>
        <Text numberOfLines={1} style={styles.issueTitle}>{issue.title}</Text>
        <Text numberOfLines={1} style={styles.issueMeta}>{time}{issue.assigneeName ? ` · 담당 ${issue.assigneeName}` : ''}</Text>
        {processed && issue.processingResult ? <Text numberOfLines={2} style={styles.issueResult}>{issue.processingResult}</Text> : null}
      </View>
      <AppIcon color={palette.muted} name="chevron-forward-outline" size={15} />
    </PressableScale>
  );
}

function Stat({icon, label, value, color, fill}: {readonly icon: AppIconName; readonly label: string; readonly value: number; readonly color: string; readonly fill: string}) {
  return (
    <View accessibilityLabel={`${label} ${value}건`} style={[styles.stat, {backgroundColor: fill}]}>
      <AppIcon color={color} name={icon} size={15} />
      <Text style={[styles.statValue, {color}]}>{value}</Text>
      <Text numberOfLines={1} style={[styles.statLabel, {color}]}>{label}</Text>
    </View>
  );
}

function Row({icon, title, meta, onPress, label}: {readonly icon: AppIconName; readonly title: string; readonly meta: string; readonly label: string; readonly onPress: () => void}) {
  return (
    <PressableScale pressedScale={0.98} accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={styles.plainRow}>
      <View style={styles.plainIcon}><AppIcon color={palette.royalBlue} name={icon} size={15} /></View>
      <View style={styles.issueBody}>
        <Text numberOfLines={1} style={styles.plainTitle}>{title}</Text>
        <Text numberOfLines={1} style={styles.issueMeta}>{meta}</Text>
      </View>
    </PressableScale>
  );
}

export function CalendarScreen({token, storeId, notices, today, refreshToken, api = defaultApi, onBack, onOpenIssue, onOpenChecklists, onOpenNotices, onOpenAttendance}: Props) {
  const currentDay = today ?? formatDate(new Date());
  const [month, setMonth] = useState(currentDay.slice(0, 7));
  const [selected, setSelected] = useState(currentDay);
  const [issues, setIssues] = useState<readonly IssueResponse[]>([]);
  const [shifts, setShifts] = useState<readonly Shift[]>([]);
  const [checklists, setChecklists] = useState<readonly ChecklistAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [partial, setPartial] = useState(false);
  const [reload, setReload] = useState(0);
  const [photos, setPhotos] = useState<Readonly<Record<number, string>>>({});

  const load = useCallback(async (current: () => boolean) => {
    setLoading(true);
    setFailed(false);
    const [nextIssues, nextShifts, nextChecklists] = await Promise.allSettled([
      api.getIssueRecords(token, storeId),
      api.getShifts(token, storeId, `${month}-01`, monthLastDay(month)),
      api.getChecklistAssignments(token, storeId),
    ]);
    if (!current()) return;
    if (nextIssues.status === 'fulfilled') setIssues(nextIssues.value); else setFailed(true);
    setShifts(nextShifts.status === 'fulfilled' ? nextShifts.value : []);
    setChecklists(nextChecklists.status === 'fulfilled' ? nextChecklists.value : []);
    setPartial(nextShifts.status === 'rejected' || nextChecklists.status === 'rejected');
    setLoading(false);
  }, [api, month, storeId, token]);

  useEffect(() => {
    let active = true;
    void load(() => active);
    return () => { active = false; };
  }, [load, refreshToken, reload]);

  const days = useMemo(() => buildCalendar({issues, shifts, notices, checklists}), [checklists, issues, notices, shifts]);
  const day = days.get(selected) ?? emptyDay;
  const grid = monthGrid(month);

  useEffect(() => {
    let active = true;
    for (const issue of [...day.processed, ...day.registered]) {
      const attachment = issue.attachments[0];
      if (!attachment || photos[issue.issueId]) continue;
      void api.downloadIssueAttachment(token, storeId, issue.issueId, attachment.attachmentId)
        .then(responseDataUri)
        .then(uri => { if (active) setPhotos(current => ({...current, [issue.issueId]: uri})); })
        .catch(() => undefined);
    }
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `photos` only guards repeat downloads
  }, [api, day, storeId, token]);

  const moveMonth = (offset: number) => {
    const next = shiftMonthKey(month, offset);
    setMonth(next);
    setSelected(next === currentDay.slice(0, 7) ? currentDay : `${next}-01`);
  };
  const isEmpty = day.processed.length + day.registered.length + day.shifts.length + day.notices.length + day.checklists.length === 0;

  return (
    <MobilePage header={<Header title="캘린더" onBack={onBack} />}>
      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.monthRow}>
            <PressableScale pressedScale={0.88} accessibilityLabel="이전 달" accessibilityRole="button" hitSlop={8} onPress={() => moveMonth(-1)} style={styles.monthArrow}><AppIcon color={palette.text} name="chevron-back-outline" size={15} /></PressableScale>
            <Text accessibilityLabel={`조회 월 ${month}`} style={styles.monthText}>{Number(month.slice(0, 4))}년 {Number(month.slice(5))}월</Text>
            <PressableScale pressedScale={0.88} accessibilityLabel="다음 달" accessibilityRole="button" hitSlop={8} onPress={() => moveMonth(1)} style={styles.monthArrow}><AppIcon color={palette.text} name="chevron-forward-outline" size={15} /></PressableScale>
          </View>
          <View style={styles.weekHead}>
            {weekdays.map((name, index) => <Text key={name} style={[styles.weekName, index === 0 && styles.sunday, index === 6 && styles.saturday]}>{name}</Text>)}
          </View>
          <Reveal distance={0} from="none" key={month}>
            {grid.map(week => (
              <View key={week.find(Boolean) ?? 'empty'} style={styles.week}>
                {week.map((date, index) => {
                  if (!date) return <View key={`blank-${index}`} style={styles.cell} />;
                  const info = days.get(date) ?? emptyDay;
                  const active = date === selected;
                  const hasOther = info.shifts.length + info.notices.length + info.checklists.length > 0;
                  return (
                    <PressableScale pressedScale={0.88}
                      accessibilityLabel={`${dayLabel(date)}, 처리 ${info.processed.length}건, 등록 ${info.registered.length}건`}
                      accessibilityRole="button"
                      accessibilityState={{selected: active}}
                      key={date}
                      onPress={() => setSelected(date)}
                      style={[styles.cell, active && styles.cellActive, !active && date === currentDay && styles.cellToday]}>
                      <Text style={[styles.cellDay, index === 0 && styles.sunday, index === 6 && styles.saturday, active && styles.cellDayActive]}>{Number(date.slice(8))}</Text>
                      {info.processed.length > 0 ? <View style={[styles.badge, styles.badgeProcessed, active && styles.badgeOnActive]}><Text style={[styles.badgeText, {color: palette.statusDone}]}>{info.processed.length}</Text></View> : null}
                      {info.registered.length > 0 ? <View style={[styles.badge, styles.badgeRegistered, active && styles.badgeOnActive]}><Text style={[styles.badgeText, {color: palette.royalBlue}]}>{info.registered.length}</Text></View> : null}
                      {hasOther ? <View aria-hidden style={[styles.otherDot, active && styles.otherDotActive]} /> : null}
                    </PressableScale>
                  );
                })}
              </View>
            ))}
          </Reveal>
          <View style={styles.legend}>
            <View style={styles.legendItem}><View style={[styles.legendSwatch, styles.badgeProcessed]} /><Text style={styles.legendText}>처리</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendSwatch, styles.badgeRegistered]} /><Text style={styles.legendText}>등록</Text></View>
            <View style={styles.legendItem}><View style={styles.otherDot} /><Text style={styles.legendText}>근무·공지·점검</Text></View>
          </View>
        </View>

        {failed ? <StatePanel kind="error" message="캘린더를 불러오지 못했습니다." actionLabel="다시 시도" onAction={() => setReload(value => value + 1)} /> : null}
        {!failed && loading && issues.length === 0 ? <StatePanel kind="loading" message="캘린더를 불러오는 중입니다." /> : null}
        {partial ? <Text accessibilityRole="alert" style={styles.partial}>근무 또는 점검 기록 일부를 불러오지 못했습니다.</Text> : null}

        {!failed && !(loading && issues.length === 0) ? (
          <Reveal distance={8} key={selected} style={styles.content}>
            <Text accessibilityRole="header" style={styles.dayTitle}>{dayLabel(selected)}</Text>
            <View style={styles.stats}>
              <Stat color={palette.statusDone} fill={palette.paleGreen} icon="checkmark-circle-outline" label="처리" value={day.processed.length} />
              <Stat color={palette.royalBlue} fill={palette.paleBlue} icon="add-circle-outline" label="등록" value={day.registered.length} />
              <Stat color={palette.text} fill={palette.softFill} icon="time-outline" label="근무" value={day.shifts.length} />
              <Stat color={palette.statusPending} fill={palette.paleOrange} icon="clipboard-outline" label="점검" value={day.checklists.length} />
            </View>
            {isEmpty ? <StatePanel kind="empty" message="이 날짜에 기록이 없습니다." /> : null}
            {day.processed.length > 0 ? (
              <SectionCard title="처리한 이슈" titleIcon="checkmark-circle-outline">
                {day.processed.map(issue => <IssueRow issue={issue} key={issue.issueId} onPress={() => onOpenIssue(issue.issueId)} photo={photos[issue.issueId]} processed />)}
              </SectionCard>
            ) : null}
            {day.registered.length > 0 ? (
              <SectionCard title="등록된 이슈" titleIcon="add-circle-outline">
                {day.registered.map(issue => <IssueRow issue={issue} key={issue.issueId} onPress={() => onOpenIssue(issue.issueId)} photo={photos[issue.issueId]} processed={false} />)}
              </SectionCard>
            ) : null}
            {day.checklists.length > 0 ? (
              <SectionCard title="완료한 점검" titleIcon="clipboard-outline">
                {day.checklists.map(item => <Row icon="checkmark-done-outline" key={item.assignmentId} label={`${item.title} 점검 보기`} meta={`이날 ${item.done}개 완료 · 전체 ${item.total}개`} onPress={onOpenChecklists} title={item.title} />)}
              </SectionCard>
            ) : null}
            {day.shifts.length > 0 ? (
              <SectionCard title="근무" titleIcon="time-outline">
                {day.shifts.map(shift => <Row icon="person-outline" key={shift.shiftId} label={`${shift.memberName} 근무 보기`} meta={`${shift.startTime.slice(0, 5)} ~ ${shift.endTime.slice(0, 5)}`} onPress={onOpenAttendance} title={shift.memberName} />)}
              </SectionCard>
            ) : null}
            {day.notices.length > 0 ? (
              <SectionCard title="공지" titleIcon="megaphone-outline">
                {day.notices.map(notice => <Row icon="megaphone-outline" key={notice.noticeId} label={`${notice.title} 공지 보기`} meta={notice.pinned ? '필독 공지' : '공지'} onPress={onOpenNotices} title={notice.title} />)}
              </SectionCard>
            ) : null}
          </Reveal>
        ) : null}
      </View>
    </MobilePage>
  );
}

const styles = StyleSheet.create({
  content: {gap: 10},
  card: {gap: 6, padding: 12, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface, ...elevation.card},
  monthRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2},
  monthArrow: {width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: palette.line, backgroundColor: palette.surface},
  monthText: {color: palette.navy, ...typography.section},
  weekHead: {flexDirection: 'row'},
  weekName: {flex: 1, textAlign: 'center', color: palette.muted, ...typography.caption},
  sunday: {color: palette.danger},
  saturday: {color: palette.royalBlue},
  week: {flexDirection: 'row', gap: 2, marginTop: 2},
  cell: {flex: 1, minWidth: 0, minHeight: 58, alignItems: 'center', gap: 2, paddingTop: 4, paddingBottom: 3, borderRadius: 10},
  cellActive: {backgroundColor: palette.primary, ...elevation.raised},
  cellToday: {borderWidth: 1, borderColor: '#8FBBF3'},
  cellDay: {color: palette.navy, fontVariant: ['tabular-nums'], ...typography.metaStrong},
  cellDayActive: {color: palette.surface},
  badge: {minWidth: 18, alignItems: 'center', paddingHorizontal: 4, borderRadius: 5},
  badgeProcessed: {backgroundColor: palette.paleGreen},
  badgeRegistered: {backgroundColor: palette.paleBlue},
  badgeOnActive: {backgroundColor: palette.surface},
  badgeText: {fontSize: 11, lineHeight: 15, fontVariant: ['tabular-nums'], fontWeight: '600', fontFamily: typography.metaStrong.fontFamily},
  otherDot: {width: 4, height: 4, borderRadius: radius.pill, backgroundColor: palette.placeholder},
  otherDotActive: {backgroundColor: palette.surface},
  legend: {flexDirection: 'row', justifyContent: 'center', gap: 12, paddingTop: 6, borderTopWidth: stroke.hairline, borderTopColor: palette.line},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 4},
  legendSwatch: {width: 12, height: 9, borderRadius: 3},
  legendText: {color: palette.muted, ...typography.caption},
  partial: {color: palette.danger, ...typography.meta},
  dayTitle: {color: palette.navy, ...typography.section, paddingHorizontal: 2},
  stats: {flexDirection: 'row', gap: 6},
  stat: {flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 8, borderRadius: radius.field},
  statValue: {fontVariant: ['tabular-nums'], fontSize: 20, lineHeight: 26.5, fontWeight: '700', fontFamily: typography.title.fontFamily},
  statLabel: {...typography.caption},
  issueRow: {flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4},
  issueThumb: {width: 58, height: 52, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 9, backgroundColor: palette.paleBlue},
  issueImage: {width: '100%', height: '100%'},
  issueBody: {flex: 1, minWidth: 0, gap: 1},
  issuePills: {flexDirection: 'row', flexWrap: 'wrap', gap: 4},
  issueTitle: {color: palette.navy, ...typography.metaStrong},
  issueMeta: {color: palette.muted, ...typography.meta},
  issueResult: {marginTop: 2, paddingHorizontal: 7, paddingVertical: 4, overflow: 'hidden', borderRadius: 7, color: palette.statusDone, backgroundColor: palette.paleGreen, ...typography.caption},
  plainRow: {flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36},
  plainIcon: {width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: palette.paleBlue},
  plainTitle: {color: palette.navy, ...typography.metaStrong},
});
