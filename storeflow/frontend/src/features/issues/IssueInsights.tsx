import React, {useEffect, useRef, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import type {z} from 'zod';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {Pop, PressableScale, Reveal, useReducedMotion} from '../../components/motion';
import {Animated, motionEnabled, useNativeDriver} from '../../components/motionRuntime';
import {StatusPill} from '../../components/PdfData';
import {SectionCard} from '../../components/PdfLayout';
import {palette, radius, spacing, stroke, typography} from '../../theme/palette';
import type {IssueResponse, issueTimelineSchema} from './model';
import {issueStatus, issueTypes, issueTypeTone, shortTime} from './workspaceHelpers';

type Timeline = z.output<typeof issueTimelineSchema>;

const DAY = 86_400_000;

function stamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return `${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')} ${shortTime(value)}`;
}

function longDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return `${date.getFullYear()}. ${String(date.getMonth() + 1).padStart(2, '0')}. ${String(date.getDate()).padStart(2, '0')} (${['일', '월', '화', '수', '목', '금', '토'][date.getDay()]}) ${shortTime(value)}`;
}

/** Issues of the same type, newest first, without the one being viewed. */
export function relatedIssues(issue: IssueResponse, issues: readonly IssueResponse[]): readonly IssueResponse[] {
  return issues
    .filter(item => item.issueId !== issue.issueId && item.issueType === issue.issueType)
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

function timeOfDay(hour: number): string {
  if (hour < 6) return '새벽';
  if (hour < 11) return '오전';
  if (hour < 14) return '점심';
  if (hour < 18) return '오후';
  return '저녁';
}

/** Counts and patterns from the store's own records — no model output is shown as analysis. */
export function analysisSummary(issue: IssueResponse, issues: readonly IssueResponse[], now = new Date()): string {
  const label = issueTypes.find(type => type.key === issue.issueType)?.label ?? '같은 유형';
  const since = now.valueOf() - 90 * DAY;
  const recent = [issue, ...relatedIssues(issue, issues)].filter(item => new Date(item.createdAt).valueOf() >= since);
  if (recent.length < 2) return `최근 3개월 동안 ${label} 이슈는 이번이 처음이에요. 비슷한 일이 다시 생기면 여기에서 패턴을 알려 드릴게요.`;
  const top = <T extends string>(values: readonly T[]) => {
    const counts = new Map<T, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts.entries()].sort((left, right) => right[1] - left[1])[0];
  };
  const [slot = '', slotCount = 0] = top(recent.map(item => timeOfDay(new Date(item.createdAt).getHours()))) ?? [];
  const [place = '', placeCount = 0] = top(recent.flatMap(item => item.location?.trim() ? [item.location.trim()] : [])) ?? [];
  const parts = [`최근 3개월간 ${label} 이슈가 ${recent.length}회 발생했어요.`];
  if (slotCount >= 2) parts.push(`주로 ${slot} 시간대에 발생했어요.`);
  if (placeCount >= 2) parts.push(`${place}에서 ${placeCount}회로 가장 많았어요.`);
  return parts.join(' ');
}

/** Fixes that worked before on resolved issues of the same type. */
export function pastFixes(issue: IssueResponse, issues: readonly IssueResponse[], limit = 4): readonly string[] {
  const seen = new Set<string>();
  const fixes: string[] = [];
  for (const item of relatedIssues(issue, issues)) {
    const text = item.processingResult?.trim();
    if (!text || (item.status !== 'RESOLVED' && item.status !== 'CLOSED')) continue;
    const line = text.split('\n')[0]!.trim();
    if (seen.has(line)) continue;
    seen.add(line);
    fixes.push(line);
    if (fixes.length === limit) break;
  }
  return fixes;
}

export function AnalysisCard({issue, issues, onMore}: {readonly issue: IssueResponse; readonly issues: readonly IssueResponse[]; readonly onMore?: () => void}) {
  return (
    <SectionCard title="분석 요약" titleIcon="sparkles-outline" linkLabel={onMore ? '자세히 보기' : undefined} onLink={onMore}>
      <View style={styles.analysisBody}>
        <View aria-hidden style={styles.analysisIcon}><AppIcon color={palette.royalBlue} name="stats-chart" size={22} /></View>
        <Text style={styles.analysisText}>{analysisSummary(issue, issues)}</Text>
      </View>
    </SectionCard>
  );
}

export function RecommendedActions({issue, issues, onUse}: {readonly issue: IssueResponse; readonly issues: readonly IssueResponse[]; readonly onUse: (text: string) => void}) {
  const fixes = pastFixes(issue, issues);
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  if (fixes.length === 0) return null;
  const toggle = (index: number) => setChecked(current => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });
  return (
    <SectionCard
      title="추천 조치사항"
      titleIcon="build-outline"
      trailing={issue.priority === 'HIGH' ? <View style={styles.priorityBadge}><Text style={styles.priorityText}>우선 순위 높음</Text></View> : undefined}>
      <Text style={styles.helper}>같은 유형 이슈를 해결했던 방법이에요.</Text>
      {fixes.map((fix, index) => {
        const on = checked.has(index);
        return (
          <Pressable
            accessibilityLabel={fix}
            accessibilityRole="checkbox"
            accessibilityState={{checked: on}}
            key={fix}
            onPress={() => toggle(index)}
            style={[styles.actionRow, index > 0 && styles.actionDivider]}>
            <View style={styles.actionNumber}><Text style={styles.actionNumberText}>{index + 1}</Text></View>
            <Text style={styles.actionText}>{fix}</Text>
            <Pop active={on}>
              <View style={[styles.checkbox, on && styles.checkboxOn]}>{on ? <AppIcon color={palette.surface} name="checkmark" size={14} /> : null}</View>
            </Pop>
          </Pressable>
        );
      })}
      {checked.size > 0 ? (
        <Reveal distance={6}>
          <PressableScale
            accessibilityLabel="체크한 항목 메모에 넣기"
            accessibilityRole="button"
            onPress={() => { onUse(fixes.filter((_, index) => checked.has(index)).join('\n')); setChecked(new Set()); }}
            pressedScale={0.96}
            style={styles.useButton}>
            <AppIcon color={palette.royalBlue} name="create-outline" size={15} />
            <Text style={styles.useButtonText}>체크한 항목 메모에 넣기</Text>
          </PressableScale>
        </Reveal>
      ) : null}
    </SectionCard>
  );
}

export function RelatedIssues({issue, issues, attachmentUris, onOpen, onMore}: {
  readonly issue: IssueResponse;
  readonly issues: readonly IssueResponse[];
  readonly attachmentUris: Readonly<Record<number, string>>;
  readonly onOpen: (issue: IssueResponse) => void;
  readonly onMore?: () => void;
}) {
  const related = relatedIssues(issue, issues).slice(0, 3);
  if (related.length === 0) return null;
  return (
    <SectionCard title="관련 이슈" titleIcon="time-outline" linkLabel={onMore ? '전체 보기' : undefined} onLink={onMore}>
      {related.map((item, index) => {
        const type = issueTypes.find(option => option.key === item.issueType);
        const photo = item.attachments[0] ? attachmentUris[item.attachments[0].attachmentId] : undefined;
        const status = issueStatus(item.status);
        return (
          <Reveal delay={index * 70} distance={14} from="right" key={item.issueId}>
            <PressableScale accessibilityLabel={`관련 이슈 ${item.title} 열기`} accessibilityRole="button" onPress={() => onOpen(item)} pressedScale={0.98} style={[styles.relatedRow, index > 0 && styles.actionDivider]}>
              <View style={styles.relatedThumb}>
                {photo ? <Image resizeMode="cover" source={{uri: photo}} style={styles.fill} /> : <AppIcon color={palette.royalBlue} name={type?.icon ?? 'image-outline'} size={20} />}
              </View>
              <View style={styles.relatedBody}>
                <Text numberOfLines={1} style={styles.relatedTitle}>{item.title}</Text>
                <View style={styles.relatedMeta}>
                  <StatusPill label={type?.label ?? '기타'} tone={issueTypeTone(item.issueType)} />
                  <Text style={styles.metaText}>{longDate(item.createdAt).slice(0, 16)}</Text>
                </View>
              </View>
              <View style={[styles.relatedStatus, (item.status === 'RESOLVED' || item.status === 'CLOSED') && styles.relatedStatusDone]}>
                <Text style={[styles.relatedStatusText, (item.status === 'RESOLVED' || item.status === 'CLOSED') && styles.relatedStatusTextDone]}>{item.status === 'RESOLVED' || item.status === 'CLOSED' ? '처리 완료' : status.label}</Text>
              </View>
            </PressableScale>
          </Reveal>
        );
      })}
    </SectionCard>
  );
}

type StepState = 'done' | 'current' | 'todo';
type Step = {
  readonly key: string;
  readonly title: string;
  readonly icon: AppIconName;
  readonly state: StepState;
  readonly tone: 'blue' | 'green';
  readonly actor?: string;
  readonly at?: string;
  readonly notes: readonly {readonly id: number; readonly text: string; readonly actor: string; readonly at: string}[];
  readonly result?: string;
};

/** Folds the raw history into the five stages the screen-flow recording walks through. */
export function progressSteps(issue: IssueResponse, timeline: readonly Timeline[]): readonly Step[] {
  const created = timeline.find(item => item.action === 'CREATED');
  const assigned = [...timeline].reverse().find(item => item.action === 'ASSIGNED');
  const started = timeline.find(item => item.action === 'STATUS_CHANGED' && item.toStatus === 'IN_PROGRESS');
  const finished = [...timeline].reverse().find(item => item.action === 'STATUS_CHANGED' && (item.toStatus === 'RESOLVED' || item.toStatus === 'CLOSED'));
  const resolved = issue.status === 'RESOLVED' || issue.status === 'CLOSED';
  const reached = [true, issue.assigneeId !== null || !!assigned, issue.status !== 'OPEN', resolved, resolved];
  const currentIndex = reached.lastIndexOf(true);
  const stageOf = (at: string) => {
    const moment = new Date(at).valueOf();
    if (finished && moment >= new Date(finished.createdAt).valueOf()) return 3;
    if (started && moment >= new Date(started.createdAt).valueOf()) return 2;
    if (assigned && moment >= new Date(assigned.createdAt).valueOf()) return 1;
    return 0;
  };
  const notes: Step['notes'][number][][] = [[], [], [], [], []];
  for (const item of timeline) {
    if (item.action !== 'COMMENTED' || !item.detail) continue;
    notes[stageOf(item.createdAt)]!.push({id: item.historyId, text: item.detail, actor: item.actorName, at: item.createdAt});
  }
  const state = (index: number): StepState => (index < currentIndex || (index === currentIndex && index >= 3)) ? 'done' : index === currentIndex ? 'current' : 'todo';
  return [
    {key: 'created', title: '이슈 등록', icon: 'create-outline', state: state(0), tone: 'blue', actor: created?.actorName, at: created?.createdAt ?? issue.createdAt, notes: notes[0]!},
    {key: 'assigned', title: '담당자 배정', icon: 'person-outline', state: state(1), tone: 'blue', actor: assigned?.actorName, at: assigned?.createdAt, notes: notes[1]!, result: issue.assigneeName ? `${issue.assigneeName}님이 담당해요` : undefined},
    {key: 'progress', title: '처리 중', icon: 'construct-outline', state: state(2), tone: 'blue', actor: started?.actorName, at: started?.createdAt, notes: notes[2]!},
    {key: 'resolved', title: '해결 완료', icon: 'checkmark', state: state(3), tone: 'green', actor: finished?.actorName, at: finished?.createdAt, notes: notes[3]!, result: resolved ? issue.processingResult ?? undefined : undefined},
    {key: 'prevent', title: '예방 조치', icon: 'star-outline', state: state(4), tone: 'blue', notes: []},
  ];
}

function PulseRing({color}: {readonly color: string}) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motionEnabled || reduced) return;
    const animation = Animated.loop(Animated.timing(pulse, {toValue: 1, duration: 1600, useNativeDriver}));
    animation.start();
    return () => animation.stop();
  }, [pulse, reduced]);
  return (
    <Animated.View
      aria-hidden
      style={[styles.pulse, {borderColor: color, opacity: pulse.interpolate({inputRange: [0, 1], outputRange: [0.55, 0]}), transform: [{scale: pulse.interpolate({inputRange: [0, 1], outputRange: [1, 1.7]})}]}]}
    />
  );
}

export function IssueProgress({issue, timeline, onPlanPrevention}: {
  readonly issue: IssueResponse;
  readonly timeline: readonly Timeline[];
  /** Offered once an issue is fixed, so the owner can add a recurring check. */
  readonly onPlanPrevention?: () => void;
}) {
  const steps = progressSteps(issue, timeline);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(steps.filter(step => step.state !== 'todo').map(step => step.key)));
  const toggle = (key: string) => setOpen(current => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  return (
    <SectionCard title="처리 기록" titleIcon="time-outline">
      {timeline.length === 0 ? <Text style={styles.helper}>진행 기록을 불러오는 중입니다.</Text> : null}
      {steps.map((step, index) => {
        const color = step.state === 'todo' ? palette.placeholder : step.tone === 'green' ? palette.statusDone : palette.royalBlue;
        const expanded = open.has(step.key) && step.state !== 'todo';
        const hasBody = step.notes.length > 0 || !!step.result || (step.key === 'prevent' && step.state !== 'todo');
        return (
          <Reveal delay={120 + index * 90} distance={14} key={step.key}>
            <View style={styles.step}>
              <View style={styles.rail}>
                <View style={styles.markerSlot}>
                  {step.state === 'current' ? <PulseRing color={color} /> : null}
                  <View style={[styles.marker, step.state === 'todo' ? styles.markerTodo : {backgroundColor: color}]}>
                    <AppIcon color={step.state === 'todo' ? palette.placeholder : palette.surface} name={step.state === 'done' ? 'checkmark' : step.icon} size={15} />
                  </View>
                </View>
                {index < steps.length - 1 ? <View style={[styles.railLine, steps[index + 1]!.state !== 'todo' && {backgroundColor: palette.paleBlueStrong}]} /> : null}
              </View>
              <View style={styles.stepBody}>
                <Pressable
                  accessibilityLabel={`${step.title} ${expanded ? '접기' : '펼치기'}`}
                  accessibilityRole="button"
                  accessibilityState={{expanded}}
                  disabled={!hasBody || step.state === 'todo'}
                  onPress={() => toggle(step.key)}
                  style={styles.stepHead}>
                  <View style={styles.stepHeadText}>
                    <Text style={[styles.stepTitle, {color: step.state === 'todo' ? palette.placeholder : step.tone === 'green' ? palette.statusDone : palette.navy}]}>{step.title}</Text>
                    {step.actor || step.at ? (
                      <View style={styles.stepMeta}>
                        {step.actor ? <View style={styles.actorDot}><Text style={styles.actorDotText}>{step.actor.slice(0, 1)}</Text></View> : null}
                        <Text style={styles.metaText}>{[step.actor, step.at ? stamp(step.at) : null].filter(Boolean).join(' · ')}</Text>
                      </View>
                    ) : step.state === 'todo' ? <Text style={styles.metaText}>아직 진행 전이에요</Text> : null}
                  </View>
                  {hasBody && step.state !== 'todo' ? <AppIcon color={palette.muted} name={expanded ? 'chevron-up' : 'chevron-down'} size={16} /> : null}
                </Pressable>
                {expanded && step.result && step.key === 'resolved' ? (
                  <Reveal distance={6} style={styles.resultCard}>
                    <View style={styles.resultHead}>
                      <AppIcon color={palette.statusDone} name="checkmark-circle" size={18} />
                      <Text style={styles.resultTitle}>처리 완료</Text>
                    </View>
                    <Text style={styles.resultText}>{step.result}</Text>
                  </Reveal>
                ) : null}
                {expanded && step.result && step.key !== 'resolved' ? <Text style={styles.noteText}>{step.result}</Text> : null}
                {expanded ? step.notes.map(note => (
                  <Reveal distance={6} key={note.id} style={styles.noteBox}>
                    <Text style={styles.noteText}>{note.text}</Text>
                    <Text style={styles.noteMeta}>{note.actor} · {stamp(note.at)}</Text>
                  </Reveal>
                )) : null}
                {expanded && step.key === 'prevent' ? (
                  <Reveal distance={6} style={styles.preventCard}>
                    <Text style={styles.preventText}>같은 문제가 다시 생기지 않도록 정기 점검 항목으로 넣어 보세요.</Text>
                    {onPlanPrevention ? (
                      <PressableScale accessibilityLabel="점검표 만들기" accessibilityRole="button" onPress={onPlanPrevention} pressedScale={0.95} style={styles.preventButton}>
                        <AppIcon color={palette.royalBlue} name="clipboard-outline" size={15} />
                        <Text style={styles.useButtonText}>점검표 만들기</Text>
                      </PressableScale>
                    ) : null}
                  </Reveal>
                ) : null}
              </View>
            </View>
          </Reveal>
        );
      })}
    </SectionCard>
  );
}

export function PhotoCount({index, total}: {readonly index: number; readonly total: number}) {
  if (total < 2) return null;
  return <View style={styles.photoCount}><Text style={styles.photoCountText}>{index}/{total}</Text></View>;
}

const MARKER = 28;

const styles = StyleSheet.create({
  fill: {width: '100%', height: '100%'},
  helper: {color: palette.muted, ...typography.meta},
  metaText: {color: palette.muted, ...typography.caption},
  analysisBody: {flexDirection: 'row', alignItems: 'center', gap: spacing.space3, padding: spacing.space3, borderRadius: radius.field, backgroundColor: '#F1F6FC'},
  analysisIcon: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.paleBlueStrong},
  analysisText: {flex: 1, color: palette.text, ...typography.meta},
  priorityBadge: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.tag, backgroundColor: palette.paleRed},
  priorityText: {color: palette.danger, ...typography.label},
  actionRow: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.space3, paddingVertical: spacing.space2},
  actionDivider: {borderTopWidth: stroke.hairline, borderTopColor: palette.line},
  actionNumber: {width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: palette.softFill},
  actionNumberText: {color: palette.text, ...typography.label},
  actionText: {flex: 1, color: palette.navy, ...typography.meta},
  checkbox: {width: 22, height: 22, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1.5, borderColor: '#C3CFDD', backgroundColor: palette.surface},
  checkboxOn: {borderColor: palette.royalBlue, backgroundColor: palette.royalBlue},
  useButton: {minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.field, backgroundColor: palette.paleBlue},
  useButtonText: {color: palette.royalBlue, ...typography.metaStrong},
  relatedRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.space3, paddingVertical: spacing.space2},
  relatedThumb: {width: 52, height: 52, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 10, backgroundColor: palette.paleBlue},
  relatedBody: {flex: 1, minWidth: 0, gap: 4},
  relatedTitle: {color: palette.navy, ...typography.metaStrong},
  relatedMeta: {flexDirection: 'row', alignItems: 'center', gap: 6},
  relatedStatus: {paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.tag, backgroundColor: palette.paleBlue},
  relatedStatusDone: {backgroundColor: palette.softFill},
  relatedStatusText: {color: palette.royalBlue, ...typography.label},
  relatedStatusTextDone: {color: palette.text},
  step: {flexDirection: 'row', gap: spacing.space3},
  rail: {width: MARKER, alignItems: 'center'},
  markerSlot: {width: MARKER, height: MARKER, alignItems: 'center', justifyContent: 'center'},
  marker: {width: MARKER, height: MARKER, alignItems: 'center', justifyContent: 'center', borderRadius: MARKER / 2},
  markerTodo: {borderWidth: 1.5, borderColor: '#D3DCE7', backgroundColor: palette.surface},
  pulse: {position: 'absolute', width: MARKER, height: MARKER, borderRadius: MARKER / 2, borderWidth: 2},
  railLine: {flex: 1, width: 2, minHeight: 14, marginVertical: 2, backgroundColor: palette.line},
  stepBody: {flex: 1, minWidth: 0, gap: 6, paddingBottom: spacing.space4},
  stepHead: {minHeight: MARKER, flexDirection: 'row', alignItems: 'center', gap: spacing.space2},
  stepHeadText: {flex: 1, gap: 2},
  stepTitle: {...typography.bodyStrong},
  stepMeta: {flexDirection: 'row', alignItems: 'center', gap: 5},
  actorDot: {width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#4A73B5'},
  actorDotText: {color: palette.surface, fontSize: 10, lineHeight: 12, fontWeight: '700'},
  resultCard: {gap: 6, padding: spacing.space3, borderRadius: radius.field, borderWidth: stroke.hairline, borderColor: '#BFE6D3', backgroundColor: palette.paleGreen},
  resultHead: {flexDirection: 'row', alignItems: 'center', gap: 6},
  resultTitle: {color: palette.statusDone, ...typography.metaStrong},
  resultText: {color: palette.text, ...typography.meta},
  noteBox: {gap: 3, paddingHorizontal: spacing.space3, paddingVertical: spacing.space2, borderRadius: 10, backgroundColor: '#F1F5FA'},
  noteText: {color: palette.text, ...typography.meta},
  noteMeta: {color: palette.placeholder, ...typography.caption},
  preventCard: {gap: spacing.space2, padding: spacing.space3, borderRadius: radius.field, borderWidth: stroke.hairline, borderColor: '#CFE0F7', backgroundColor: '#F5F9FF'},
  preventText: {color: palette.text, ...typography.meta},
  preventButton: {alignSelf: 'flex-start', minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.space3, borderRadius: radius.pill, backgroundColor: palette.paleBlue},
  photoCount: {position: 'absolute', right: 5, bottom: 5, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: 'rgba(15, 27, 51, 0.6)'},
  photoCountText: {color: palette.surface, ...typography.caption},
});
