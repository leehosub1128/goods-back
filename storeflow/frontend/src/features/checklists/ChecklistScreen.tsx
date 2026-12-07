import React, {useCallback, useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {insightsApi} from '../../api/insightsApi';
import {AppIcon} from '../../components/AppIcon';
import {BottomSheet, Pop, PressableScale, Reveal, ScreenStack, Toast} from '../../components/motion';
import {ActionButton, Header, OutlinedField} from '../../components/PdfControls';
import {InlineBanner, StatusPill} from '../../components/PdfData';
import {MobilePage, StatePanel} from '../../components/PdfLayout';
import {ProgressRing} from '../../components/ProgressRing';
import {elevation, palette, radius, spacing, stroke, typography} from '../../theme/palette';
import type {ChecklistAssignment, ChecklistRepeat} from '../insights/model';
import type {StaffOption} from '../issues/workspaceTypes';

type ChecklistApi = {
  readonly getChecklistAssignments: (token: string, storeId: number) => Promise<readonly ChecklistAssignment[]>;
  readonly createChecklistTemplate: (token: string, storeId: number, input: {readonly title: string; readonly tasks: readonly string[]}) => Promise<{readonly templateId: number}>;
  readonly assignChecklist: (token: string, storeId: number, templateId: number, assigneeMemberId: number, repeat?: ChecklistRepeat) => Promise<ChecklistAssignment>;
  readonly completeChecklistTask: (token: string, storeId: number, assignmentId: number, taskId: number) => Promise<ChecklistAssignment>;
};

type Props = {
  readonly token: string;
  readonly storeId: number;
  readonly role: 'OWNER' | 'STAFF';
  readonly memberId: number;
  readonly staff: readonly StaffOption[];
  readonly refreshToken?: number;
  readonly api?: ChecklistApi;
  readonly onBack: () => void;
  readonly onReportIssue: () => void;
};

const doneCount = (assignment: ChecklistAssignment) => assignment.tasks.filter(task => task.completedAt !== null).length;
const isDone = (assignment: ChecklistAssignment) => assignment.tasks.length > 0 && doneCount(assignment) === assignment.tasks.length;

function ordered(assignment: ChecklistAssignment) {
  return [...assignment.tasks].sort((left, right) => left.position - right.position);
}

function shortDay(value: string): string {
  const date = new Date(value);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

const repeatOptions = [
  {key: 'ONCE', label: '한 번만'},
  {key: 'DAILY', label: '매일 반복'},
] as const;

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

/** Local YYYY-MM-DD for the last `count` days, oldest first, ending today. */
function recentDays(count: number, now = new Date()): readonly string[] {
  return Array.from({length: count}, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - index));
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  });
}

function localDay(value: string): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function doneOn(assignment: ChecklistAssignment, day: string): number {
  return new Set(assignment.completions.filter(item => item.completedOn === day).map(item => item.taskId)).size;
}

function clock(value: string): string {
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function ChecklistScreen({token, storeId, role, memberId, staff, refreshToken, api = insightsApi, onBack, onReportIssue}: Props) {
  const [assignments, setAssignments] = useState<readonly ChecklistAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [pendingTask, setPendingTask] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<{readonly text: string} | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [tasks, setTasks] = useState('');
  const [assignee, setAssignee] = useState<number | null>(null);
  const [repeat, setRepeat] = useState<ChecklistRepeat>('ONCE');
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const load = useCallback(async (current: () => boolean) => {
    setLoading(true);
    setLoadError(false);
    try {
      const next = await api.getChecklistAssignments(token, storeId);
      if (current()) setAssignments(next);
    } catch {
      if (current()) setLoadError(true);
    } finally {
      if (current()) setLoading(false);
    }
  }, [api, storeId, token]);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void load(() => active);
    return () => { active = false; };
  }, [load, refreshToken, reload]);

  const open = assignments.find(item => item.assignmentId === openId) ?? null;
  const nameOf = (id: number) => id === memberId ? '나' : staff.find(member => member.memberId === id)?.name ?? '담당자';
  const ownerLabel = (id: number) => id === memberId ? '내 담당' : `담당 ${nameOf(id)}`;
  const active = assignments.filter(item => !isDone(item));
  const finished = assignments.filter(isDone);
  const canComplete = (assignment: ChecklistAssignment) => role === 'OWNER' || assignment.assigneeMemberId === memberId;

  const completeTask = async (assignment: ChecklistAssignment, taskId: number) => {
    setPendingTask(taskId);
    setActionError(null);
    try {
      const updated = await api.completeChecklistTask(token, storeId, assignment.assignmentId, taskId);
      setAssignments(current => current.map(item => item.assignmentId === updated.assignmentId ? updated : item));
    } catch {
      setActionError('항목을 완료하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setPendingTask(null);
    }
  };

  const taskLines = tasks.split('\n').map(line => line.trim()).filter(Boolean);
  const canCreate = title.trim().length > 0 && taskLines.length > 0 && assignee !== null && !saving;
  const create = async () => {
    if (assignee === null) return;
    setSaving(true);
    setCreateError(null);
    try {
      const template = await api.createChecklistTemplate(token, storeId, {title: title.trim(), tasks: taskLines});
      const assignment = await api.assignChecklist(token, storeId, template.templateId, assignee, repeat);
      setAssignments(current => [assignment, ...current]);
      setCreating(false);
      setTitle(''); setTasks(''); setAssignee(null); setRepeat('ONCE');
      const target = nameOf(assignment.assigneeMemberId) === '나' ? '내게' : `${nameOf(assignment.assigneeMemberId)} 님에게`;
      setToast({text: assignment.repeat === 'DAILY' ? `${target} 매일 점검을 배정했어요` : `${target} 점검을 배정했어요`});
    } catch {
      setCreateError('점검을 배정하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  const card = (assignment: ChecklistAssignment, index: number) => {
    const done = doneCount(assignment);
    const complete = isDone(assignment);
    return (
      <Reveal delay={Math.min(index, 6) * 60} key={assignment.assignmentId}>
        <PressableScale pressedScale={0.98} accessibilityLabel={`${assignment.templateTitle} 점검 열기`} accessibilityRole="button" onPress={() => { setActionError(null); setOpenId(assignment.assignmentId); }} style={[styles.card, !complete && done > 0 && styles.cardActive]}>
          <View style={[styles.cardIcon, complete && styles.cardIconDone]}>
            <AppIcon color={complete ? palette.statusDone : palette.royalBlue} name={complete ? 'checkmark' : 'clipboard-outline'} size={18} />
          </View>
          <View style={styles.cardBody}>
            <View style={styles.titleRow}>
              <Text numberOfLines={1} style={styles.cardTitleFlex}>{assignment.templateTitle}</Text>
              {assignment.repeat === 'DAILY' ? <View style={styles.repeatBadge}><AppIcon color={palette.royalBlue} name="repeat-outline" size={10} /><Text style={styles.repeatBadgeText}>매일</Text></View> : null}
            </View>
            <Text numberOfLines={1} style={styles.cardMeta}>{ownerLabel(assignment.assigneeMemberId)} · {assignment.repeat === 'DAILY' ? '오늘 점검' : `${shortDay(assignment.assignedAt)} 배정`}</Text>
          </View>
          <View style={styles.cardSide}>
            <Text style={[styles.cardCount, complete && styles.cardCountDone]}>{done}/{assignment.tasks.length}</Text>
            <Text style={styles.cardState}>{complete ? '완료' : done > 0 ? '진행 중' : '시작 전'}</Text>
          </View>
        </PressableScale>
      </Reveal>
    );
  };

  const list = (
    <View style={styles.page}>
      <MobilePage header={<Header title="점검 체크리스트" onBack={onBack} trailing={role === 'OWNER' ? (
        <PressableScale pressedScale={0.94} accessibilityLabel="점검 추가" accessibilityRole="button" onPress={() => setCreating(true)} style={styles.addPill}>
          <AppIcon color={palette.surface} name="add" size={14} />
          <Text style={styles.addPillText}>추가</Text>
        </PressableScale>
      ) : undefined} />}>
        <View style={styles.content}>
          {loading && assignments.length === 0 ? <StatePanel kind="loading" message="점검을 불러오는 중입니다." /> : null}
          {loadError ? <StatePanel kind="error" message="점검을 불러오지 못했습니다." actionLabel="다시 시도" onAction={() => setReload(value => value + 1)} /> : null}
          {!loading && !loadError && assignments.length === 0 ? <StatePanel kind="empty" message={role === 'OWNER' ? '아직 배정한 점검이 없습니다.' : '내게 배정된 점검이 없습니다.'} actionLabel={role === 'OWNER' ? '점검 추가' : undefined} onAction={role === 'OWNER' ? () => setCreating(true) : undefined} /> : null}
          {assignments.length > 0 ? (
            <View style={styles.summary}>
              <ProgressRing accessibilityLabel={`점검 ${assignments.length}개 중 ${finished.length}개 완료`} label={`${finished.length}/${assignments.length}`} percent={(finished.length / assignments.length) * 100} size={50} strokeWidth={5} />
              <View style={styles.cardBody}>
                <Text style={styles.summaryTitle}>점검 {assignments.length}개 중 {finished.length}개 완료</Text>
                <Text style={styles.cardMeta}>{active.length > 0 ? '남은 점검을 순서대로 진행해 주세요.' : '모든 점검을 마쳤어요.'}</Text>
                {assignments.some(item => item.repeat === 'DAILY') ? <Text style={styles.cardMeta}>매일 점검은 자정에 새로 시작돼요.</Text> : null}
              </View>
            </View>
          ) : null}
          {active.map(card)}
          {finished.length > 0 ? <Text accessibilityRole="header" style={styles.sectionLabel}>완료한 점검</Text> : null}
          {finished.map(card)}
        </View>
      </MobilePage>
      {toast ? <Toast message={toast.text} token={toast} /> : null}
      <BottomSheet closeLabel="점검 추가 닫기" onClose={() => setCreating(false)} visible={creating}>
        <Text accessibilityRole="header" style={styles.sheetTitle}>점검 추가</Text>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.sheetBody}>
            <OutlinedField label="점검 이름" maxLength={120} placeholder="예: 마감 점검" value={title} onChangeText={setTitle} />
            <OutlinedField label="점검 항목 (한 줄에 하나씩)" multiline placeholder={'냉장고 온도 확인\n문 패킹 상태 확인'} value={tasks} onChangeText={setTasks} />
            <Text style={styles.fieldLabel}>반복</Text>
            <View accessibilityRole="radiogroup" style={styles.segment}>
              {repeatOptions.map(option => (
                <Pressable accessibilityLabel={option.label} accessibilityRole="radio" accessibilityState={{checked: repeat === option.key}} aria-checked={repeat === option.key} key={option.key} onPress={() => setRepeat(option.key)} style={[styles.segmentItem, repeat === option.key && styles.segmentItemActive]}>
                  <Text style={[styles.segmentText, repeat === option.key && styles.segmentTextActive]}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            {repeat === 'DAILY' ? <Text style={styles.cardMeta}>매일 자정에 항목이 비워지고, 지난 기록은 캘린더에 남아요.</Text> : null}
            <Text style={styles.fieldLabel}>담당자</Text>
            <View style={styles.chips}>
              {staff.map(member => (
                <PressableScale pressedScale={0.94} accessibilityLabel={`${member.name} 담당`} accessibilityRole="button" accessibilityState={{selected: assignee === member.memberId}} key={member.memberId} onPress={() => setAssignee(member.memberId)} style={[styles.chip, assignee === member.memberId && styles.chipActive]}>
                  <Text style={[styles.chipText, assignee === member.memberId && styles.chipTextActive]}>{member.name}</Text>
                </PressableScale>
              ))}
            </View>
            {createError ? <Text accessibilityRole="alert" style={styles.error}>{createError}</Text> : null}
          </View>
        </ScrollView>
        <ActionButton disabled={!canCreate} label={saving ? '배정 중...' : '점검 배정하기'} onPress={() => void create()} />
      </BottomSheet>
    </View>
  );

  const detail = open ? (
    <MobilePage
      footer={(
        <View style={styles.footerCell}>
          <ActionButton
            disabled={!isDone(open)}
            disabledReason={isDone(open) ? undefined : '모든 항목을 확인하면 완료할 수 있어요.'}
            label="점검 완료"
            onPress={() => { setToast({text: `${open.templateTitle}을 완료했어요`}); setOpenId(null); }}
          />
        </View>
      )}
      header={<Header title={open.templateTitle} onBack={() => setOpenId(null)} />}>
      <View style={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.introText}><Text style={styles.introStrong}>{ownerLabel(open.assigneeMemberId)}</Text> · {open.repeat === 'DAILY' ? `매일 반복 · 오늘 ${doneCount(open)}/${open.tasks.length} 완료` : `${shortDay(open.assignedAt)} 배정 · ${doneCount(open)}/${open.tasks.length} 완료`}</Text>
        </View>
        {open.repeat === 'DAILY' ? (
          <View accessibilityLabel="최근 7일 점검 기록" style={styles.history}>
            {recentDays(7).map(day => {
              const count = doneOn(open, day);
              const before = day < localDay(open.assignedAt);
              const full = open.tasks.length > 0 && count >= open.tasks.length;
              const date = new Date(`${day}T00:00:00`);
              return (
                <View accessibilityLabel={before ? `${date.getMonth() + 1}월 ${date.getDate()}일 배정 전` : `${date.getMonth() + 1}월 ${date.getDate()}일 ${count}/${open.tasks.length} 완료`} key={day} style={styles.historyDay}>
                  <Text style={styles.historyWeekday}>{weekdays[date.getDay()]}</Text>
                  <View style={[styles.historyDot, count > 0 && styles.historyDotPartial, full && styles.historyDotFull]}>
                    {full ? <AppIcon color={palette.surface} name="checkmark" size={11} /> : <Text style={[styles.historyCount, count > 0 && styles.historyCountPartial]}>{before ? '–' : count}</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
        {actionError ? <InlineBanner kind="error" message={actionError} /> : null}
        {ordered(open).map(task => {
          const done = task.completedAt !== null;
          const editable = canComplete(open) && !done && pendingTask === null;
          return (
            <PressableScale pressedScale={0.98}
              accessibilityLabel={task.title}
              accessibilityRole="checkbox"
              accessibilityState={{checked: done, disabled: !editable}}
              disabled={!editable}
              key={task.taskId}
              onPress={() => void completeTask(open, task.taskId)}
              style={styles.task}>
              <Pop active={done}>
                <View aria-hidden style={[styles.check, done && styles.checkDone]}>
                  {done ? <AppIcon color={palette.surface} name="checkmark" size={14} /> : null}
                </View>
              </Pop>
              <View style={styles.cardBody}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                {done && task.completedAt ? <Text style={styles.cardMeta}>{clock(task.completedAt)} 완료</Text> : null}
              </View>
              {pendingTask === task.taskId ? <StatusPill label="저장 중" tone="open" /> : null}
            </PressableScale>
          );
        })}
        <PressableScale pressedScale={0.98} accessibilityLabel="문제 발견, 이슈 등록" accessibilityRole="button" onPress={onReportIssue} style={styles.report}>
          <AppIcon color={palette.danger} name="alert-circle-outline" size={15} />
          <Text style={styles.reportText}>점검 중 문제를 발견했나요? 이슈로 등록</Text>
          <AppIcon color={palette.muted} name="chevron-forward-outline" size={14} />
        </PressableScale>
      </View>
    </MobilePage>
  ) : null;

  return (
    <ScreenStack kindFor={(_, next) => next === 'list' ? 'pop' : 'push'} screenKey={open ? `task-${open.assignmentId}` : 'list'}>
      {detail ?? list}
    </ScreenStack>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1, minHeight: 0, backgroundColor: palette.canvas},
  content: {gap: 8},
  footerCell: {flex: 1},
  addPill: {minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: palette.primary},
  addPillText: {color: palette.surface, ...typography.label},
  summary: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface, ...elevation.card},
  summaryTitle: {color: palette.navy, ...typography.bodyStrong},
  sectionLabel: {marginTop: 6, paddingHorizontal: 2, color: palette.muted, ...typography.metaStrong},
  card: {flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface, ...elevation.card},
  cardActive: {borderColor: '#8FBBF3'},
  cardIcon: {width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: palette.paleBlue},
  cardIconDone: {backgroundColor: palette.paleGreen},
  cardBody: {flex: 1, minWidth: 0, gap: 1},
  cardTitle: {color: palette.navy, ...typography.bodyStrong},
  titleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  cardTitleFlex: {flexShrink: 1, color: palette.navy, ...typography.bodyStrong},
  repeatBadge: {flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: palette.paleBlue},
  repeatBadgeText: {color: palette.royalBlue, ...typography.caption},
  history: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.field, backgroundColor: palette.surface},
  historyDay: {alignItems: 'center', gap: 4},
  historyWeekday: {color: palette.muted, ...typography.caption},
  historyDot: {width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.softFill},
  historyDotPartial: {backgroundColor: palette.paleBlue},
  historyDotFull: {backgroundColor: palette.statusDone},
  historyCount: {color: palette.muted, fontVariant: ['tabular-nums'], ...typography.caption},
  historyCountPartial: {color: palette.royalBlue},
  segment: {flexDirection: 'row', padding: 3, gap: 3, borderRadius: radius.field, backgroundColor: palette.softFill},
  segmentItem: {flex: 1, minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8},
  segmentItemActive: {backgroundColor: palette.surface, ...elevation.card},
  segmentText: {color: palette.muted, ...typography.label},
  segmentTextActive: {color: palette.navy},
  cardMeta: {color: palette.muted, ...typography.meta},
  cardSide: {alignItems: 'flex-end'},
  cardCount: {color: palette.navy, fontVariant: ['tabular-nums'], ...typography.bodyStrong},
  cardCountDone: {color: palette.statusDone},
  cardState: {color: palette.muted, ...typography.caption},
  intro: {padding: 12, borderWidth: stroke.hairline, borderColor: palette.paleBlueStrong, borderRadius: radius.field, backgroundColor: palette.paleBlue},
  introText: {color: palette.text, ...typography.meta},
  introStrong: {color: palette.navy, fontWeight: '600', fontFamily: typography.metaStrong.fontFamily},
  task: {minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.field, backgroundColor: palette.surface},
  check: {width: 22, height: 22, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1.5, borderColor: '#B8C5D6', backgroundColor: palette.surface},
  checkDone: {borderColor: palette.primary, backgroundColor: palette.primary},
  taskTitle: {color: palette.navy, ...typography.metaStrong},
  report: {minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: radius.field, backgroundColor: palette.paleRed},
  reportText: {flex: 1, color: palette.danger, ...typography.label},
  sheetTitle: {color: palette.navy, ...typography.section},
  sheetBody: {gap: 10},
  fieldLabel: {color: palette.navy, ...typography.label},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  chip: {minHeight: 30, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: palette.line, backgroundColor: palette.surface},
  chipActive: {borderColor: '#8FBBF3', backgroundColor: palette.paleBlue},
  chipText: {color: palette.text, ...typography.label},
  chipTextActive: {color: palette.royalBlue},
  error: {color: palette.danger, ...typography.meta},
});
