import React, {useState} from 'react';
import {Image, PixelRatio, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {BottomSheet, PressableScale, Reveal, Toast} from '../../components/motion';
import {ActionButton, SegmentedTabs} from '../../components/PdfControls';
import {InlineBanner, StatusPill} from '../../components/PdfData';
import {StatePanel} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {IssueCategory, IssueResponse, IssueStatus, IssueType} from './model';
import {issueStatus, issueTypes, issueTime, issueTypeTone, shortDate} from './workspaceHelpers';
import {issueStyles} from './workspaceStyles';
import type {ActionNotice, StaffOption} from './workspaceTypes';

type Filter = 'ALL' | IssueStatus;
type ViewMode = 'list' | 'kanban';
type IssuePriority = 'HIGH' | 'NORMAL' | 'LOW';
type Sort = 'urgent' | 'latest' | 'oldest';
const priorityOptions: readonly {readonly key: IssuePriority; readonly label: string}[] = [{key: 'HIGH', label: '긴급'}, {key: 'NORMAL', label: '보통'}, {key: 'LOW', label: '낮음'}];
const sortOptions: readonly {readonly key: Sort; readonly label: string}[] = [{key: 'urgent', label: '긴급도순'}, {key: 'latest', label: '최신순'}, {key: 'oldest', label: '오래된순'}];

function Highlighted({text, query}: {readonly text: string; readonly query: string}) {
  const needle = query.trim().toLocaleLowerCase();
  const start = needle ? text.toLocaleLowerCase().indexOf(needle) : -1;
  if (start < 0) return <>{text}</>;
  return <>{text.slice(0, start)}<Text style={issueStyles.highlightText}>{text.slice(start, start + needle.length)}</Text>{text.slice(start + needle.length)}</>;
}

function SheetChip({label, active, onPress}: {readonly label: string; readonly active: boolean; readonly onPress: () => void}) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{selected: active}} onPress={onPress} style={[issueStyles.mineToggle, active && issueStyles.mineToggleActive]}>
      <Text style={[issueStyles.mineToggleText, active && issueStyles.mineToggleTextActive]}>{label}</Text>
    </Pressable>
  );
}
const urgentRank = (issue: IssueResponse) => issue.priority === 'HIGH' && (issue.status === 'OPEN' || issue.status === 'IN_PROGRESS') ? 1 : 0;

const kanbanColumns = [
  {status: 'OPEN', label: '대기', color: palette.statusPending, match: (status: IssueStatus) => status === 'OPEN'},
  {status: 'IN_PROGRESS', label: '처리 중', color: palette.statusOpen, match: (status: IssueStatus) => status === 'IN_PROGRESS'},
  {status: 'RESOLVED', label: '완료', color: palette.statusDone, match: (status: IssueStatus) => status === 'RESOLVED' || status === 'CLOSED'},
] as const;
type Props = {
  readonly assistance?: React.ReactNode;
  readonly header?: React.ReactNode;
  readonly footer?: React.ReactNode;
  readonly highlightIssueId?: number | null;
  readonly onOpenCalendar?: () => void;
  readonly issues: readonly IssueResponse[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly notice?: ActionNotice | null;
  readonly filter: Filter;
  readonly query: string;
  readonly role: 'OWNER' | 'STAFF';
  readonly memberId?: number;
  readonly staff?: readonly StaffOption[];
  readonly categories: readonly IssueCategory[];
  readonly categoryFilter: number | null;
  readonly attachmentUris?: Readonly<Record<number, string>>;
  readonly largeText?: boolean;
  readonly onAssign?: (issueId: number, memberId: number) => void;
  readonly onFilter: (value: Filter) => void;
  readonly onCategoryFilter: (categoryId: number | null) => void;
  readonly onSaveCategory: (name: string) => void;
  readonly onDeleteCategory: (categoryId: number) => void;
  readonly onOpen: (issue: IssueResponse) => void;
  readonly onOpenPresets: () => void;
  readonly onQuery: (value: string) => void;
  readonly onRegister: () => void;
  readonly onRetry: () => void;
  readonly onTabChange: (key: 'home' | 'issues' | 'notices' | 'more') => void;
};

export function IssueList(props: Props) {
  const largeText = props.largeText ?? PixelRatio.getFontScale() >= 1.5;
  const [assignTarget, setAssignTarget] = useState<IssueResponse | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [managingCategories, setManagingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | null>(null);
  const [typeFilter, setTypeFilter] = useState<IssueType | null>(null);
  const [sort, setSort] = useState<Sort>('urgent');
  const [searchFocused, setSearchFocused] = useState(false);
  const canQuickAssign = props.role === 'OWNER' && Boolean(props.onAssign);
  const canFilterMine = props.role === 'STAFF' && props.memberId !== undefined;
  const searchable = props.issues.filter(issue =>
    (!canFilterMine || !onlyMine || issue.assigneeId === props.memberId) &&
    (props.categoryFilter === null || issue.categoryId === props.categoryFilter) &&
    (priorityFilter === null || issue.priority === priorityFilter) &&
    (typeFilter === null || issue.issueType === typeFilter) &&
    `${issue.title} ${issue.content}`.toLocaleLowerCase().includes(props.query.trim().toLocaleLowerCase()),
  ).sort((left, right) => {
    const byDate = left.createdAt.localeCompare(right.createdAt);
    if (sort === 'urgent') return urgentRank(right) - urgentRank(left) || -byDate;
    return sort === 'latest' ? -byDate : byDate;
  });
  const counts = (status?: IssueStatus) => status ? searchable.filter(issue => issue.status === status).length : searchable.length;
  const visible = searchable.filter(issue => props.filter === 'ALL' || issue.status === props.filter
      || (props.filter === 'RESOLVED' && issue.status === 'CLOSED'));
  const filtered = onlyMine || props.categoryFilter !== null || viewMode !== 'list' || priorityFilter !== null || typeFilter !== null || sort !== 'urgent';
  const resetFilters = () => { setOnlyMine(false); setPriorityFilter(null); setTypeFilter(null); setSort('urgent'); setViewMode('list'); props.onCategoryFilter(null); };
  const activeFilterLabels = [
    ...(priorityFilter ? [priorityOptions.find(option => option.key === priorityFilter)?.label ?? ''] : []),
    ...(typeFilter ? [issueTypes.find(option => option.key === typeFilter)?.label ?? ''] : []),
    ...(props.categoryFilter !== null ? [props.categories.find(category => category.categoryId === props.categoryFilter)?.name ?? ''] : []),
    ...(onlyMine ? ['내 담당'] : []),
    ...(sort !== 'urgent' ? [sortOptions.find(option => option.key === sort)?.label ?? ''] : []),
    ...(viewMode === 'kanban' ? ['칸반'] : []),
  ];
  const listKey = `${props.filter}:${priorityFilter}:${typeFilter}:${props.categoryFilter}:${onlyMine}:${sort}`;
  const tabs = [
    {key: 'ALL', label: '전체', count: counts()},
    {key: 'OPEN', label: '대기', count: counts('OPEN')},
    {key: 'IN_PROGRESS', label: '처리 중', count: counts('IN_PROGRESS')},
    {key: 'RESOLVED', label: '완료', count: counts('RESOLVED') + counts('CLOSED')},
  ] as const;

  const renderCard = (issue: IssueResponse, index = 0) => {
    const status = issueStatus(issue.status);
    const type = issueTypes.find(option => option.key === issue.issueType);
    const firstAttachment = issue.attachments[0];
    const thumbnail = firstAttachment ? props.attachmentUris?.[firstAttachment.attachmentId] : undefined;
    const urgent = urgentRank(issue) === 1;
    const card = (
      <PressableScale pressedScale={0.98}
        accessibilityLabel={`${urgent ? '긴급 ' : ''}${issue.title} 상세 보기`}
        accessibilityRole="button"
        onPress={() => props.onOpen(issue)}
        style={[issueStyles.card, issue.issueId === props.highlightIssueId && issueStyles.cardHighlight]}>
        <View style={issueStyles.cardThumb}>
          {thumbnail ? (
            <Image accessibilityLabel={`${issue.title} 사진`} resizeMode="cover" source={{uri: thumbnail}} style={issueStyles.thumbImage} />
          ) : (
            <AppIcon color={palette.royalBlue} name={type?.icon ?? 'image-outline'} size={24} />
          )}
        </View>
        <View style={issueStyles.cardBody}>
          <View style={issueStyles.cardTopRow}>
            <View style={issueStyles.cardPills}>
              <StatusPill label={type?.label ?? '기타'} tone={issueTypeTone(issue.issueType)} />
              {urgent ? <StatusPill label="긴급" tone="error" /> : null}
            </View>
            <StatusPill label={status.label} tone={status.tone} />
          </View>
          <Text style={issueStyles.rowTitle}><Highlighted query={props.query} text={issue.title} /></Text>
          <Text numberOfLines={1} style={issueStyles.cardContent}><Highlighted query={props.query} text={issue.content} /></Text>
          <View style={issueStyles.cardMetaRow}>
            <AppIcon color={palette.muted} name="time-outline" size={12} />
            <Text numberOfLines={1} style={issueStyles.cardMeta}>
              {issueTime(issue.createdAt)}
              {issue.categoryName ? ` · ${issue.categoryName}` : ''}
              {' · '}
              <Text style={issue.assigneeName ? undefined : issueStyles.metaUnassigned}>
                {issue.assigneeName ? `담당 ${issue.assigneeName}` : '담당자 미지정'}
              </Text>
            </Text>
            {canQuickAssign ? (
              <Pressable
                accessibilityLabel={`${issue.title} 담당자 ${issue.assigneeName ? '변경' : '배정'}`}
                hitSlop={8}
                onPress={event => { event.stopPropagation(); setAssignTarget(issue); }}
                style={issueStyles.cardAssign}>
                <Text style={issueStyles.assignGhostText}>{issue.assigneeName ? '변경' : '배정'}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </PressableScale>
    );
    return issue.issueId === props.highlightIssueId
      ? <Reveal delay={480} distance={24} from="down" key={issue.issueId}>{card}</Reveal>
      : <Reveal delay={Math.min(index, 8) * 55} distance={18} key={issue.issueId}>{card}</Reveal>;
  };

  return (
    <View style={issueStyles.page}>
      {props.header}
      <View style={issueStyles.listHeader}>
        <View style={issueStyles.listHeaderCopy}>
          <Text accessibilityRole="header" style={issueStyles.pageTitle}>이슈 관리</Text>
          <Text style={issueStyles.pageSubtitle}>매장의 모든 이슈를 확인하고 관리할 수 있어요.</Text>
        </View>
        <PressableScale pressedScale={0.94} accessibilityLabel="이슈 등록" accessibilityRole="button" onPress={props.onRegister} style={issueStyles.addPill}>
          <AppIcon color={palette.surface} name="add" size={15} />
          <Text style={issueStyles.addPillText}>이슈 등록</Text>
        </PressableScale>
      </View>
      <ScrollView contentContainerStyle={issueStyles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={issueStyles.scroll}>
        {viewMode === 'list' ? (
          <View style={issueStyles.section}>
            <ScrollView horizontal={largeText} showsHorizontalScrollIndicator={false}>
              <View style={largeText ? issueStyles.filterRailLarge : undefined}>
                <SegmentedTabs solid accessibilityLabel="이슈 상태 필터" activeKey={props.filter} options={tabs} onChange={key => props.onFilter(key === 'ALL' || key === 'OPEN' || key === 'IN_PROGRESS' || key === 'RESOLVED' ? key : 'ALL')} />
              </View>
            </ScrollView>
          </View>
        ) : null}
        <View style={issueStyles.searchRow}>
          <View style={[issueStyles.searchField, searchFocused && issueStyles.searchFieldFocused]}>
            <AppIcon color={searchFocused ? palette.royalBlue : palette.muted} name="search-outline" size={15} />
            <TextInput accessibilityLabel="이슈 검색" onBlur={() => setSearchFocused(false)} onFocus={() => setSearchFocused(true)} placeholder="이슈 검색 (제목, 내용)" placeholderTextColor={palette.placeholder} style={issueStyles.searchInput} value={props.query} onChangeText={props.onQuery} />
          </View>
          <PressableScale pressedScale={0.94} accessibilityLabel="이슈 필터" accessibilityRole="button" accessibilityState={{expanded: filterOpen}} onPress={() => setFilterOpen(current => !current)} style={[issueStyles.filterButton, (filterOpen || filtered) && issueStyles.filterButtonActive]}>
            <AppIcon color={filterOpen || filtered ? palette.royalBlue : palette.text} name="funnel-outline" size={13} />
            <Text style={issueStyles.filterButtonText}>필터</Text>
          </PressableScale>
        </View>
        {activeFilterLabels.length > 0 ? (
          <Reveal distance={6} from="down" style={issueStyles.activeFilters}>
            {activeFilterLabels.map(label => <View key={label} style={issueStyles.activeFilterChip}><Text style={issueStyles.activeFilterText}>{label}</Text></View>)}
            <Pressable accessibilityLabel="필터 초기화" accessibilityRole="button" hitSlop={8} onPress={resetFilters} style={issueStyles.activeFilterReset}>
              <Text style={issueStyles.activeFilterResetText}>초기화</Text>
              <AppIcon color={palette.muted} name="close-outline" size={14} />
            </Pressable>
          </Reveal>
        ) : null}
        {props.assistance ? <View style={issueStyles.section}>{props.assistance}</View> : null}
        {props.notice?.kind === 'error' ? <View style={issueStyles.section}><InlineBanner kind="error" message={props.notice.text} /></View> : null}
        {props.loading ? <View style={issueStyles.section}><StatePanel kind="loading" message="이슈를 불러오는 중입니다." /></View> : null}
        {!props.loading && props.error ? <View style={issueStyles.section}><StatePanel kind="error" message="이슈를 불러오지 못했습니다." actionLabel="다시 시도" onAction={props.onRetry} /><Text style={issueStyles.error}>{props.error}</Text></View> : null}
        {!props.loading && !props.error && viewMode === 'list' && visible.length === 0 ? <View style={issueStyles.section}><StatePanel kind="empty" message={props.issues.length === 0 ? '등록된 이슈가 없습니다.' : '조건에 맞는 이슈가 없습니다.'} actionLabel="이슈 등록" onAction={props.onRegister} /></View> : null}
        {viewMode === 'list' ? <Reveal distance={0} from="none" key={listKey} style={issueStyles.list}>{visible.map(renderCard)}</Reveal> : null}
        {viewMode === 'kanban' && !props.loading && !props.error ? kanbanColumns.map(column => {
          const columnIssues = searchable.filter(issue => column.match(issue.status));
          return (
            <View key={column.status} style={issueStyles.kanbanColumn}>
              <View style={issueStyles.kanbanColumnHeader}>
                <View style={[issueStyles.kanbanColumnDot, {backgroundColor: column.color}]} />
                <Text style={issueStyles.kanbanColumnLabel}>{column.label}</Text>
                <Text style={issueStyles.kanbanColumnCount}>{columnIssues.length}</Text>
              </View>
              {columnIssues.length === 0 ? (
                <Text style={issueStyles.kanbanEmpty}>해당 이슈가 없습니다.</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={issueStyles.kanbanCardRow}>
                    {columnIssues.map(issue => {
                      const type = issueTypes.find(option => option.key === issue.issueType);
                      return (
                        <PressableScale pressedScale={0.97} accessibilityLabel={`${issue.title} 상세 보기`} accessibilityRole="button" key={issue.issueId} onPress={() => props.onOpen(issue)} style={issueStyles.kanbanCard}>
                          <Text style={issueStyles.kanbanCardType}>{type?.label ?? '기타'}</Text>
                          <Text numberOfLines={2} style={issueStyles.kanbanCardTitle}>{issue.title}</Text>
                          <Text style={issueStyles.kanbanCardMeta}>담당자 {issue.assigneeName ?? '미지정'}</Text>
                          <Text style={issueStyles.kanbanCardMeta}>{shortDate(issue.createdAt)}</Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                </ScrollView>
              )}
            </View>
          );
        }) : null}
      </ScrollView>
      <BottomSheet closeLabel="필터 닫기" onClose={() => setFilterOpen(false)} visible={filterOpen}>
        <View style={issueStyles.sheetHeaderRow}>
          <Text style={issueStyles.sheetTitle}>필터</Text>
          <Pressable accessibilityLabel="필터 시트 초기화" accessibilityRole="button" onPress={resetFilters} style={issueStyles.sheetReset}>
            <Text style={issueStyles.sheetResetText}>초기화</Text>
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={issueStyles.sheetGroup}>
            <Text style={issueStyles.sheetGroupLabel}>긴급도</Text>
            <View style={issueStyles.sheetChips}>
              {priorityOptions.map(option => <SheetChip active={priorityFilter === option.key} key={option.key} label={option.label} onPress={() => setPriorityFilter(current => current === option.key ? null : option.key)} />)}
            </View>
          </View>
          <View style={issueStyles.sheetGroup}>
            <Text style={issueStyles.sheetGroupLabel}>유형</Text>
            <View style={issueStyles.sheetChips}>
              {issueTypes.map(option => <SheetChip active={typeFilter === option.key} key={option.key} label={option.label} onPress={() => setTypeFilter(current => current === option.key ? null : option.key)} />)}
            </View>
          </View>
          <View style={issueStyles.sheetGroup}>
            <Text style={issueStyles.sheetGroupLabel}>정렬</Text>
            <View style={issueStyles.sheetChips}>
              {sortOptions.map(option => <SheetChip active={sort === option.key} key={option.key} label={option.label} onPress={() => setSort(option.key)} />)}
            </View>
          </View>
              <View style={issueStyles.filterPanelRow}>
                <Text style={issueStyles.filterPanelLabel}>보기</Text>
                <Pressable
                  accessibilityLabel="목록으로 보기"
                  accessibilityRole="button"
                  accessibilityState={{selected: viewMode === 'list'}}
                  onPress={() => setViewMode('list')}
                  style={[issueStyles.mineToggle, viewMode === 'list' && issueStyles.mineToggleActive]}>
                  <AppIcon color={viewMode === 'list' ? palette.royalBlue : palette.muted} name="list-outline" size={16} />
                  <Text style={[issueStyles.mineToggleText, viewMode === 'list' && issueStyles.mineToggleTextActive]}>목록</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="칸반으로 보기"
                  accessibilityRole="button"
                  accessibilityState={{selected: viewMode === 'kanban'}}
                  onPress={() => setViewMode('kanban')}
                  style={[issueStyles.mineToggle, viewMode === 'kanban' && issueStyles.mineToggleActive]}>
                  <AppIcon color={viewMode === 'kanban' ? palette.royalBlue : palette.muted} name="grid-outline" size={16} />
                  <Text style={[issueStyles.mineToggleText, viewMode === 'kanban' && issueStyles.mineToggleTextActive]}>칸반</Text>
                </Pressable>
                {props.onOpenCalendar ? (
                  <Pressable accessibilityLabel="캘린더로 보기" accessibilityRole="button" onPress={() => { setFilterOpen(false); props.onOpenCalendar?.(); }} style={issueStyles.mineToggle}>
                    <AppIcon color={palette.muted} name="calendar-outline" size={16} />
                    <Text style={issueStyles.mineToggleText}>캘린더</Text>
                  </Pressable>
                ) : null}
                {canFilterMine ? (
                  <Pressable
                    accessibilityLabel="내 담당 이슈만 보기"
                    accessibilityRole="button"
                    accessibilityState={{selected: onlyMine}}
                    onPress={() => setOnlyMine(current => !current)}
                    style={[issueStyles.mineToggle, onlyMine && issueStyles.mineToggleActive]}>
                    <AppIcon color={onlyMine ? palette.royalBlue : palette.muted} name={onlyMine ? 'checkbox' : 'square-outline'} size={16} />
                    <Text style={[issueStyles.mineToggleText, onlyMine && issueStyles.mineToggleTextActive]}>내 담당만 보기</Text>
                  </Pressable>
                ) : null}
                {props.role === 'OWNER' ? (
                  <Pressable accessibilityLabel="빠른 등록 관리" accessibilityRole="button" onPress={props.onOpenPresets} style={issueStyles.mineToggle}>
                    <AppIcon color={palette.royalBlue} name="flash-outline" size={16} />
                    <Text style={issueStyles.mineToggleText}>빠른 등록 관리</Text>
                  </Pressable>
                ) : null}
              </View>
              {props.categories.length > 0 || props.role === 'OWNER' ? (
                <View style={issueStyles.filterPanelRow}>
                  <Text style={issueStyles.filterPanelLabel}>태그</Text>
                  <Pressable
                    accessibilityLabel="전체 카테고리 보기"
                    accessibilityRole="button"
                    accessibilityState={{selected: props.categoryFilter === null}}
                    onPress={() => props.onCategoryFilter(null)}
                    style={[issueStyles.mineToggle, props.categoryFilter === null && issueStyles.mineToggleActive]}>
                    <Text style={[issueStyles.mineToggleText, props.categoryFilter === null && issueStyles.mineToggleTextActive]}>전체</Text>
                  </Pressable>
                  {props.categories.map(category => (
                    <Pressable
                      accessibilityLabel={`${category.name} 카테고리만 보기`}
                      accessibilityRole="button"
                      accessibilityState={{selected: props.categoryFilter === category.categoryId}}
                      key={category.categoryId}
                      onPress={() => props.onCategoryFilter(category.categoryId)}
                      style={[issueStyles.mineToggle, props.categoryFilter === category.categoryId && issueStyles.mineToggleActive]}>
                      <Text style={[issueStyles.mineToggleText, props.categoryFilter === category.categoryId && issueStyles.mineToggleTextActive]}>{category.name}</Text>
                    </Pressable>
                  ))}
                  {props.role === 'OWNER' ? (
                    <Pressable accessibilityLabel="카테고리 관리" accessibilityRole="button" onPress={() => setManagingCategories(true)} style={issueStyles.mineToggle}>
                      <AppIcon color={palette.royalBlue} name="options-outline" size={16} />
                      <Text style={issueStyles.mineToggleText}>관리</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
        </ScrollView>
        <ActionButton label="결과 보기" onPress={() => setFilterOpen(false)} />
      </BottomSheet>
      <BottomSheet closeLabel="담당자 배정 닫기" onClose={() => setAssignTarget(null)} visible={assignTarget !== null}>
            <Text style={issueStyles.sheetTitle}>{assignTarget ? `${assignTarget.title} 담당자 ${assignTarget.assigneeName ? '변경' : '배정'}` : '담당자 배정'}</Text>
            <ScrollView>
              {(props.staff ?? []).filter(member => member.memberId !== assignTarget?.assigneeId).length === 0 ? <Text style={issueStyles.help}>배정할 수 있는 다른 알바가 없습니다.</Text> : null}
              {(props.staff ?? []).filter(member => member.memberId !== assignTarget?.assigneeId).map(member => (
                <Pressable
                  accessibilityLabel={`${member.name}에게 배정`}
                  accessibilityRole="button"
                  key={member.memberId}
                  onPress={() => {
                    if (assignTarget) props.onAssign?.(assignTarget.issueId, member.memberId);
                    setAssignTarget(null);
                  }}
                  style={issueStyles.sheetOption}>
                  <Text style={issueStyles.sheetOptionText}>{member.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable accessibilityLabel="취소" accessibilityRole="button" onPress={() => setAssignTarget(null)} style={issueStyles.quietButton}>
              <Text style={issueStyles.quietButtonText}>취소</Text>
            </Pressable>
      </BottomSheet>
      <BottomSheet closeLabel="카테고리 관리 닫기" onClose={() => setManagingCategories(false)} visible={managingCategories}>
            <Text style={issueStyles.sheetTitle}>카테고리 관리</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              {props.categories.length === 0 ? <Text style={issueStyles.help}>등록된 카테고리가 없습니다.</Text> : null}
              {props.categories.map(category => (
                <View key={category.categoryId} style={issueStyles.presetManageRow}>
                  <Text style={issueStyles.presetName}>{category.name}</Text>
                  <Pressable accessibilityLabel={`${category.name} 삭제`} accessibilityRole="button" onPress={() => props.onDeleteCategory(category.categoryId)} style={issueStyles.quietButton}>
                    <Text style={issueStyles.quietButtonText}>삭제</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
            <TextInput accessibilityLabel="새 카테고리 이름" maxLength={40} placeholder="새 카테고리 이름" placeholderTextColor={palette.placeholder} style={issueStyles.search} value={newCategoryName} onChangeText={setNewCategoryName} />
            <ActionButton label="카테고리 추가" disabled={!newCategoryName.trim()} onPress={() => {
              props.onSaveCategory(newCategoryName.trim());
              setNewCategoryName('');
            }} />
            <Pressable accessibilityLabel="닫기" accessibilityRole="button" onPress={() => setManagingCategories(false)} style={issueStyles.quietButton}>
              <Text style={issueStyles.quietButtonText}>닫기</Text>
            </Pressable>
      </BottomSheet>
      {props.footer}
      {props.notice?.kind === 'success' ? <Toast bottom={props.footer ? 92 : 20} message={props.notice.text} token={props.notice} /> : null}
    </View>
  );
}
