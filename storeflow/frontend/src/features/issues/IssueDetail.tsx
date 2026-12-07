import React, {useState} from 'react';
import {Alert, Image, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {BottomSheet, PressableScale, Reveal, Toast} from '../../components/motion';
import type {AppIconName} from '../../components/AppIcon';
import {pdfStyles} from '../../components/pdfStyles';
import {ActionButton, Header, OutlinedField} from '../../components/PdfControls';
import {InlineBanner, StatusPill} from '../../components/PdfData';
import {MobilePage, SectionCard} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {IssueCategory, IssueResponse, IssueStatus, IssueType} from './model';
import {fullDateTime, issueStatus, issueTypes, issueTypeTone} from './workspaceHelpers';
import {issueStyles} from './workspaceStyles';
import type {ActionNotice, StaffOption} from './workspaceTypes';
import type {z} from 'zod';
import type {issueTimelineSchema} from './model';
import {PhotoViewer} from './PhotoViewer';
import {AnalysisCard, IssueProgress, pastFixes, PhotoCount, RecommendedActions, RelatedIssues, relatedIssues} from './IssueInsights';
import type {Shift} from '../workforce/model';

type Timeline = z.output<typeof issueTimelineSchema>;
type Props = {
  readonly issue: IssueResponse;
  readonly timeline: readonly Timeline[];
  readonly role: 'OWNER' | 'STAFF';
  readonly memberId: number;
  readonly staff: readonly StaffOption[];
  readonly categories: readonly IssueCategory[];
  readonly busy: boolean;
  readonly notice: ActionNotice | null;
  readonly attachmentUris: Readonly<Record<number, string>>;
  readonly onAssign: (memberId: number) => void;
  readonly onAddAttachments: () => void;
  readonly onDeleteAttachment: (attachmentId: number) => void;
  readonly onCategory: (categoryId: number | null) => void;
  readonly onBack: () => void;
  readonly onComment: (content: string) => void;
  readonly onUpdate: (input: {readonly content: string; readonly issueType: IssueType; readonly location: string}) => void;
  readonly onTransition: (status: IssueStatus, result?: string) => void;
  readonly onSetUrgent: (urgent: boolean) => void;
  /** The store's issues, for the analysis, past fixes and related list. */
  readonly issues?: readonly IssueResponse[];
  readonly onOpenIssue?: (issue: IssueResponse) => void;
  readonly onOpenAnalytics?: () => void;
  readonly onOpenChecklists?: () => void;
  /** Today's shifts, so the assign sheet can put people who are working now on top. */
  readonly shiftsToday?: readonly Shift[];
};

const avatarColors = ['#E896A5', '#4A73B5', '#8E9DB2', '#5AA9A0', '#E0A458', '#8C7BC7'];
function avatarColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 997;
  return avatarColors[hash % avatarColors.length] ?? palette.muted;
}

export function IssueDetail(props: Props) {
  const [comment, setComment] = useState('');
  const [result, setResult] = useState(props.issue.processingResult ?? '');
  const [viewer, setViewer] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(props.issue.content);
  const [location, setLocation] = useState(props.issue.location ?? '');
  const [issueType, setIssueType] = useState<IssueType>(props.issue.issueType);
  const [sheet, setSheet] = useState<'assign' | 'category' | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [contentOpen, setContentOpen] = useState(true);

  const status = issueStatus(props.issue.status);
  const assignedToMe = props.issue.assigneeId === props.memberId;
  const type = issueTypes.find(option => option.key === props.issue.issueType);
  const reporterName = props.timeline.find(item => item.action === 'CREATED')?.actorName
      ?? props.staff.find(member => member.memberId === props.issue.reporterId)?.name
      ?? '등록자';

  const showEditableResult = assignedToMe;
  const canEdit = props.issue.status === 'OPEN'
      && (props.role === 'OWNER' || props.issue.reporterId === props.memberId);

  const saveComment = () => {
    if (!comment.trim()) return;
    props.onComment(comment.trim());
    setComment('');
  };

  const photos = props.issue.attachments.flatMap(attachment => {
    const uri = props.attachmentUris[attachment.attachmentId];
    // API 통신 실패 등으로 이미지가 없으면 렌더링하지 않음
    return uri ? [{attachmentId: attachment.attachmentId, uri}] : [];
  });
  const pressPhoto = (attachmentId: number, uri: string) => {
    if (!editing) { setViewer(uri); return; }
    if (Platform.OS === 'web') {
      if (window.confirm('이 사진을 삭제하시겠습니까?')) props.onDeleteAttachment(attachmentId);
      return;
    }
    Alert.alert('사진 삭제', '이 사진을 삭제하시겠습니까?', [
      {text: '취소', style: 'cancel'},
      {text: '삭제', style: 'destructive', onPress: () => props.onDeleteAttachment(attachmentId)},
    ]);
  };

  const footerActions: readonly {readonly label: string; readonly variant?: 'outline'; readonly icon?: AppIconName; readonly disabled?: boolean; readonly disabledReason?: string; readonly onPress: () => void}[] = [
    ...(props.role === 'OWNER' && props.issue.assigneeId === null && (props.issue.status === 'OPEN' || props.issue.status === 'IN_PROGRESS') ? [{label: '담당자 지정하기', icon: 'person-add-outline' as const, onPress: () => setSheet('assign')}] : []),
    ...(assignedToMe && props.issue.status === 'OPEN' ? [{label: '처리 시작', icon: 'play-outline' as const, onPress: () => props.onTransition('IN_PROGRESS')}] : []),
    ...(assignedToMe && props.issue.status === 'IN_PROGRESS' ? [{label: '처리완료 · 검토요청', icon: 'checkmark-circle-outline' as const, disabled: !result.trim(), disabledReason: !result.trim() ? '처리 결과를 입력해 주세요.' : undefined, onPress: () => props.onTransition('RESOLVED', result.trim())}] : []),
    ...(props.role === 'OWNER' && (props.issue.status === 'RESOLVED' || props.issue.status === 'CLOSED') ? [{label: '다시 열기', variant: 'outline' as const, onPress: () => props.onTransition('OPEN')}] : []),
    ...(props.role === 'OWNER' && props.issue.status === 'RESOLVED' ? [{label: '해결완료 처리', icon: 'checkmark-circle-outline' as const, onPress: () => props.onTransition('CLOSED')}] : []),
  ];
  const footer = footerActions.length > 0 ? footerActions.map(action => (
    <View key={action.label} style={pdfStyles.footerCell}>
      <ActionButton icon={action.icon} label={action.label} variant={action.variant} disabled={action.disabled || props.busy} disabledReason={action.disabledReason} onPress={action.onPress} />
    </View>
  )) : undefined;

  return (
    <View style={issueStyles.page}>
      <MobilePage
        footer={footer}
        header={<Header title="이슈 상세" onBack={props.onBack} trailing={canEdit && !editing ? (
          <Pressable accessibilityLabel="이슈 내용 수정" accessibilityRole="button" disabled={props.busy} onPress={() => setEditing(true)} style={issueStyles.headerPill}>
            <Text style={issueStyles.headerPillText}>수정하기</Text>
          </Pressable>
        ) : undefined} />}>
        {props.notice?.kind === 'error' ? <View style={issueStyles.section}><InlineBanner kind="error" message={props.notice.text} /></View> : null}

        <Reveal distance={16} style={issueStyles.summaryCard}>
          <View style={issueStyles.summaryTop}>
            <View style={issueStyles.summaryThumb}>
              {photos[0] ? (
                <Pressable accessibilityLabel={`${editing ? '터치하여 삭제' : '첨부 사진 1'} 보기`} accessibilityRole="button" onPress={() => pressPhoto(photos[0]!.attachmentId, photos[0]!.uri)} style={issueStyles.thumbImage}>
                  <Image accessibilityLabel={editing ? '터치하여 삭제' : '첨부 사진 1'} resizeMode="cover" source={{uri: photos[0].uri}} style={issueStyles.thumbImage} />
                  <PhotoCount index={1} total={photos.length} />
                </Pressable>
              ) : <AppIcon color={palette.royalBlue} name={type?.icon ?? 'image-outline'} size={32} />}
            </View>
            <View style={issueStyles.summaryCopy}>
              <View style={issueStyles.cardTopRow}>
                <View style={issueStyles.cardPills}>
                  <StatusPill label={type?.label ?? '기타'} tone={issueTypeTone(props.issue.issueType)} />
                  {props.issue.priority === 'HIGH' ? <StatusPill label="긴급" tone="error" /> : null}
                </View>
                <StatusPill label={status.label} tone={status.tone} />
              </View>
              <Text style={issueStyles.summaryTitle}>{props.issue.title}</Text>
              <Text style={issueStyles.summaryMeta}>{fullDateTime(props.issue.createdAt)}{props.issue.location ? ` · ${props.issue.location}` : ''}</Text>
              <Text style={issueStyles.summaryMeta}>등록: {reporterName}</Text>
            </View>
          </View>
          {photos.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={issueStyles.summaryPhotos}>
                {photos.slice(1).map((photo, index) => {
                  const label = editing ? '터치하여 삭제' : `첨부 사진 ${index + 2}`;
                  return (
                    <Pressable accessibilityLabel={`${label} 보기`} accessibilityRole="button" key={photo.attachmentId} onPress={() => pressPhoto(photo.attachmentId, photo.uri)} style={issueStyles.summaryPhoto}>
                      <Image accessibilityLabel={label} resizeMode="cover" source={{uri: photo.uri}} style={issueStyles.thumbImage} />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
          {editing ? null : (
            <Pressable accessibilityLabel={`이슈 내용 ${contentOpen ? '접기' : '펼치기'}`} accessibilityRole="button" accessibilityState={{expanded: contentOpen}} onPress={() => setContentOpen(open => !open)} style={issueStyles.contentToggle}>
              <AppIcon color={palette.royalBlue} name={contentOpen ? 'chevron-down' : 'chevron-forward'} size={16} />
              <Text style={issueStyles.contentToggleText}>이슈 내용</Text>
            </Pressable>
          )}
          {editing || !contentOpen ? null : <Reveal distance={6} style={issueStyles.summaryContent}><Text style={issueStyles.contentBoxText}>{props.issue.content}</Text></Reveal>}
          <View style={issueStyles.buttonRow}>
            {props.issue.categoryName ? <View style={issueStyles.chip}><Text style={issueStyles.chipText}>{props.issue.categoryName}</Text></View> : null}
            {props.role === 'OWNER' ? (
              <Pressable accessibilityLabel={props.issue.priority === 'HIGH' ? '긴급 지정 해제' : '긴급으로 지정'} accessibilityRole="button" disabled={props.busy} onPress={() => props.onSetUrgent(props.issue.priority !== 'HIGH')} style={issueStyles.chipOutline}>
                <Text style={issueStyles.chipOutlineText}>{props.issue.priority === 'HIGH' ? '긴급 해제' : '긴급 지정'}</Text>
              </Pressable>
            ) : null}
            {props.role === 'OWNER' ? (
              <Pressable accessibilityLabel="태그 변경" accessibilityRole="button" disabled={props.busy} onPress={() => setSheet('category')} style={issueStyles.chipOutline}>
                <AppIcon color={palette.royalBlue} name="add" size={14} />
                <Text style={issueStyles.chipOutlineText}>태그 {props.issue.categoryName ? '변경' : '추가'}</Text>
              </Pressable>
            ) : null}
            {canEdit && props.issue.attachments.length < 5 ? (
              <Pressable accessibilityLabel="사진 추가" accessibilityRole="button" disabled={props.busy} onPress={props.onAddAttachments} style={issueStyles.chipOutline}>
                <AppIcon color={palette.royalBlue} name="camera-outline" size={14} />
                <Text style={issueStyles.chipOutlineText}>사진 추가</Text>
              </Pressable>
            ) : null}
          </View>
          {props.issue.status === 'RESOLVED' ? (
            <InlineBanner
              kind="success"
              message={props.role === 'OWNER' ? '담당자가 처리완료 후 검토를 요청했어요. 확인 후 해결완료로 처리하거나 다시 열어 주세요.' : '처리완료 후 사장님에게 검토를 요청했어요.'}
            />
          ) : null}
        </Reveal>

        {editing ? <View style={issueStyles.detailBlock}>
            <SectionCard title="내용 수정">
                <Text style={issueStyles.help}>처리가 시작되기 전까지 내용을 수정할 수 있으며, 위에서 기존 사진을 눌러 삭제할 수도 있습니다.</Text>
                <View style={issueStyles.typeGrid}>
                  {issueTypes.map(option => {
                    const active = option.key === issueType;
                    return (
                        <Pressable
                            accessibilityLabel={`${option.accessibilityLabel} 수정 유형`}
                            accessibilityRole="button"
                            accessibilityState={{selected: active}}
                            key={option.key}
                            onPress={() => setIssueType(option.key)}
                            style={[issueStyles.typeTile, active && issueStyles.typeTileActive]}
                        >
                          <AppIcon color={active ? palette.royalBlue : palette.navy} name={option.icon} size={24} />
                          <Text style={[issueStyles.typeLabel, active && issueStyles.typeLabelActive]}>{option.label}</Text>
                        </Pressable>
                    );
                  })}
                </View>
                <OutlinedField label="내용 수정" value={content} maxLength={300} multiline placeholder="상황을 간단히 입력해 주세요." onChangeText={setContent} />
                <OutlinedField label="발생 위치 수정" value={location} placeholder="예: 주방, 창고, 계산대" onChangeText={setLocation} />
                <View style={issueStyles.buttonRow}>
                  <View style={issueStyles.buttonCell}>
                    <ActionButton label="수정 취소" variant="outline" disabled={props.busy} onPress={() => { setContent(props.issue.content); setLocation(props.issue.location ?? ''); setIssueType(props.issue.issueType); setEditing(false); }} />
                  </View>
                  <View style={issueStyles.buttonCell}>
                    <ActionButton label="수정 저장" disabled={!content.trim() || props.busy} disabledReason={!content.trim() ? '내용을 입력해 주세요.' : undefined} onPress={() => { props.onUpdate({content: content.trim(), issueType, location: location.trim()}); setEditing(false); }} />
                  </View>
                </View>
            </SectionCard>
        </View> : null}

        {props.issues ? (
          <Reveal delay={80} style={issueStyles.detailBlock}>
            <AnalysisCard issue={props.issue} issues={props.issues} onMore={props.onOpenAnalytics} />
          </Reveal>
        ) : null}
        {props.issues && pastFixes(props.issue, props.issues).length > 0 ? (
          <Reveal delay={110} style={issueStyles.detailBlock}>
            <RecommendedActions issue={props.issue} issues={props.issues} onUse={text => setComment(current => current.trim() ? `${current.trim()}\n${text}` : text)} />
          </Reveal>
        ) : null}
        <Reveal delay={120} style={issueStyles.detailBlock}>
          <SectionCard title="담당자" titleIcon="person-outline">
            <View style={props.issue.assigneeName ? issueStyles.assignCard : issueStyles.assignEmpty}>
              <View style={[issueStyles.assignAvatar, {backgroundColor: props.issue.assigneeName ? avatarColor(props.issue.assigneeName) : palette.paleBlue}]}><Text style={[issueStyles.assignAvatarText, !props.issue.assigneeName && {color: palette.muted}]}>{(props.issue.assigneeName ?? '?').slice(0, 1)}</Text></View>
              <View style={issueStyles.personInfo}>
                <Text style={issueStyles.personName}>{props.issue.assigneeName ?? '아직 담당자가 없어요'}</Text>
                <Text style={issueStyles.assignSub}>{props.issue.assigneeName ? '담당자에게 알림을 보냈어요' : '지정하면 바로 알림이 가요'}</Text>
              </View>
              {props.role === 'OWNER' ? (
                <PressableScale accessibilityLabel="담당자 지정" accessibilityRole="button" disabled={props.busy} onPress={() => setSheet('assign')} pressedScale={0.92} style={issueStyles.chipOutline}>
                  <Text style={issueStyles.chipOutlineText}>{props.issue.assigneeName ? '변경' : '지정'}</Text>
                </PressableScale>
              ) : null}
            </View>
          </SectionCard>
        </Reveal>

        <Reveal delay={200} style={issueStyles.detailBlock}>
          <IssueProgress issue={props.issue} timeline={props.timeline} onPlanPrevention={props.role === 'OWNER' ? props.onOpenChecklists : undefined} />
        </Reveal>

        {showEditableResult ? (
          <View style={issueStyles.detailBlock}>
            <SectionCard title="처리 결과">
              <OutlinedField hideLabel label="처리 결과" value={result} multiline placeholder="해결 및 처리 결과를 입력해 주세요." onChangeText={setResult} />
            </SectionCard>
          </View>
        ) : null}
        {props.issues && props.onOpenIssue && relatedIssues(props.issue, props.issues).length > 0 ? (
          <Reveal delay={240} style={issueStyles.detailBlock}>
            <RelatedIssues issue={props.issue} issues={props.issues} attachmentUris={props.attachmentUris} onOpen={props.onOpenIssue} onMore={props.onBack} />
          </Reveal>
        ) : null}
        <Reveal delay={280} style={issueStyles.detailBlock}>
          <SectionCard title="메모" titleIcon="create-outline">
            <OutlinedField hideLabel label="메모 / 댓글" value={comment} multiline maxLength={2000} placeholder="진행 메모를 입력해 주세요." onChangeText={setComment} />
            <ActionButton label="메모 저장" variant="outline" disabled={!comment.trim() || props.busy} onPress={saveComment} />
          </SectionCard>
        </Reveal>

        <BottomSheet onClose={() => { setSheet(null); setPicked(null); }} visible={sheet !== null}>
              <Text style={issueStyles.sheetTitle}>{sheet === 'assign' ? '담당자 지정' : '태그 선택'}</Text>
              {sheet === 'assign' ? <Text style={issueStyles.sheetSubtitle}>{props.shiftsToday ? '지금 근무 중인 직원이 위에 보여요' : '지정하면 담당자에게 바로 알림이 가요'}</Text> : null}
              <ScrollView keyboardShouldPersistTaps="handled">
                {sheet === 'assign' && props.staff.length === 0 ? <Text style={issueStyles.help}>지정할 수 있는 직원이 없습니다.</Text> : null}
                {sheet === 'assign' ? sortByShift(props.staff, props.shiftsToday).map(({member, shift}) => {
                  const current = member.memberId === props.issue.assigneeId;
                  const active = picked === member.memberId;
                  return (
                    <Pressable accessibilityLabel={`${member.name} 선택`} accessibilityRole="button" accessibilityState={{selected: active}} disabled={props.busy || current} key={member.memberId} onPress={() => setPicked(member.memberId)} style={[issueStyles.staffRow, active && issueStyles.staffRowActive]}>
                      <View style={[issueStyles.assignAvatar, {backgroundColor: avatarColor(member.name)}]}><Text style={issueStyles.assignAvatarText}>{member.name.slice(0, 1)}</Text></View>
                      <View style={issueStyles.personInfo}>
                        <Text style={issueStyles.personName}>{member.name}</Text>
                        {shift ? <Text style={issueStyles.assignSub}>{shift.detail}</Text> : null}
                      </View>
                      {current ? <StatusPill label="현재 담당" tone="open" /> : shift ? <View style={[issueStyles.shiftChip, shift.state === 'working' && issueStyles.shiftChipOn]}><Text style={[issueStyles.shiftChipText, shift.state === 'working' && issueStyles.shiftChipTextOn]}>{shift.label}</Text></View> : null}
                    </Pressable>
                  );
                }) : null}
                {sheet === 'category' && props.categories.length === 0 ? <Text style={issueStyles.help}>등록된 태그가 없습니다. 이슈 관리의 필터에서 추가할 수 있어요.</Text> : null}
                {sheet === 'category' ? props.categories.map(category => {
                  const current = category.categoryId === props.issue.categoryId;
                  return (
                    <Pressable accessibilityLabel={category.name} accessibilityRole="button" accessibilityState={{selected: current}} disabled={props.busy} key={category.categoryId} onPress={() => { props.onCategory(category.categoryId); setSheet(null); }} style={[issueStyles.staffRow, current && issueStyles.staffRowActive]}>
                      <Text style={issueStyles.personName}>{category.name}</Text>
                    </Pressable>
                  );
                }) : null}
                {sheet === 'category' && props.issue.categoryId !== null ? (
                  <Pressable accessibilityLabel="카테고리 해제" accessibilityRole="button" disabled={props.busy} onPress={() => { props.onCategory(null); setSheet(null); }} style={issueStyles.staffRow}>
                    <Text style={issueStyles.personName}>태그 해제</Text>
                  </Pressable>
                ) : null}
              </ScrollView>
              {sheet === 'assign' ? <ActionButton label="지정하고 알림 보내기" disabled={picked === null || props.busy} onPress={() => { if (picked !== null) props.onAssign(picked); setSheet(null); setPicked(null); }} /> : null}
        </BottomSheet>
        <PhotoViewer uri={viewer} onClose={() => setViewer(null)} />
      </MobilePage>
      {props.notice?.kind === 'success' ? <Toast bottom={footer ? 92 : 20} message={props.notice.text} token={props.notice} /> : null}
    </View>
  );
}

export function timelineLabel(item: Timeline): string {
  const {action, detail} = item;
  switch (action) {
    case 'CREATED': return '이슈 등록';
    case 'ASSIGNED': return detail ? `담당자 배정 · ${detail}` : '담당자 배정';
    case 'STATUS_CHANGED': {
      const transition = item.fromStatus && item.toStatus
          ? `${issueStatus(item.fromStatus).label} → ${issueStatus(item.toStatus).label}`
          : null;
      const label = transition ? `상태 변경 · ${transition}` : '상태 변경';
      return detail ? `${label} · ${detail}` : label;
    }
    case 'COMMENTED': return detail ? `메모 · ${detail}` : '메모 등록';
    case 'ATTACHMENT_DELETED': return '첨부 사진 삭제';
    case 'UPDATED': return detail ?? '이슈 내용 수정';
    case 'ATTACHMENTS_ADDED': return '첨부 사진 추가';
  }
}

type ShiftState = {readonly state: 'working' | 'later' | 'done' | 'off'; readonly label: string; readonly detail: string};

/** Where each person stands against today's schedule, working-now first, as the assign sheet in the recording shows. */
export function sortByShift(staff: readonly StaffOption[], shifts: readonly Shift[] | undefined, now = new Date()): readonly {readonly member: StaffOption; readonly shift: ShiftState | null}[] {
  if (!shifts) return staff.map(member => ({member, shift: null}));
  const minutes = now.getHours() * 60 + now.getMinutes();
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const rank = {working: 0, later: 1, done: 2, off: 3} as const;
  return staff.map(member => {
    const mine = shifts.filter(item => (item.substituteMemberId ?? item.memberId) === member.memberId);
    const range = (item: Shift) => `${item.startTime.slice(0, 5)}-${item.endTime.slice(0, 5)}`;
    const working = mine.find(item => toMinutes(item.startTime) <= minutes && minutes < toMinutes(item.endTime));
    const later = mine.filter(item => toMinutes(item.startTime) > minutes).sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
    const shift: ShiftState = working ? {state: 'working', label: '근무 중', detail: `오늘 ${range(working)}`}
      : later ? {state: 'later', label: '근무 전', detail: `${later.startTime.slice(0, 5)} 출근 예정`}
      : mine.length > 0 ? {state: 'done', label: '퇴근', detail: `오늘 ${range(mine[mine.length - 1]!)}`}
      : {state: 'off', label: '휴무', detail: '오늘 근무 없음'};
    return {member, shift};
  }).sort((left, right) => rank[left.shift.state] - rank[right.shift.state]);
}
