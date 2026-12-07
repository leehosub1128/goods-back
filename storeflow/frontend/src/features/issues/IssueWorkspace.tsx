import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Image, Text, View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ApiEnvelopeError} from '../../api/core';
import {AppIcon} from '../../components/AppIcon';
import {ScreenStack, SuccessDialog, type TransitionKind} from '../../components/motion';
import {palette} from '../../theme/palette';
import {issuesApi} from '../../api/issuesApi';
import type {CreateIssue, IssueCategory, IssuePresetInput, IssueResponse, IssueStatus, IssueType} from './model';
import {IssueDetail} from './IssueDetail';
import {IssueList} from './IssueList';
import {IssuePresets} from './IssuePresets';
import {IssueRegistration} from './IssueRegistration';
import {assistanceApi} from '../../api/assistanceApi';
import {AssistancePanel} from './AssistancePanel';
import {issueError, issueTypes, responseDataUri, transitionNoticeText, validatePickedImages} from './workspaceHelpers';
import {issueStyles} from './workspaceStyles';
import type {ActionNotice, IssueClient, PickedImage, PickImages, StaffOption} from './workspaceTypes';
import type {Shift} from '../workforce/model';

export type ViewName = 'list' | 'register' | 'detail' | 'presets';
type Filter = 'ALL' | IssueStatus;
type Props = {
  readonly storeId: number;
  readonly token: string;
  readonly role: 'OWNER' | 'STAFF';
  readonly memberId: number;
  readonly staff: readonly StaffOption[];
  readonly refreshToken?: number;
  readonly registerToken?: number;
  readonly targetIssueId?: number;
  readonly initialView?: ViewName;
  readonly initialIssues?: readonly IssueResponse[];
  readonly api?: IssueClient;
  readonly pickImages?: PickImages;
  readonly onLegacyCreate?: (input: CreateIssue) => Promise<IssueResponse>;
  readonly onTabChange: (key: 'home' | 'issues' | 'notices' | 'more') => void;
  readonly onViewChange?: (view: ViewName) => void;
  readonly listHeader?: React.ReactNode;
  readonly listFooter?: React.ReactNode;
  readonly onOpenCalendar?: () => void;
  readonly onOpenAnalytics?: () => void;
  readonly onOpenChecklists?: () => void;
  /** Today's shifts for the assign sheet; owners only. */
  readonly loadShiftsToday?: () => Promise<readonly Shift[]>;
  /** Set when a deep link opened the detail, so back returns where it came from. */
  readonly onTargetBack?: () => void;
};

function viewTransition(previous: string, next: string, registeredDone: boolean): TransitionKind {
  if (next === 'register' && previous === 'list') return 'modal';
  if (previous === 'register' && next === 'list') return registeredDone ? 'push' : 'modalClose';
  return next === 'list' ? 'pop' : 'push';
}

export function IssueWorkspace({api = issuesApi, pickImages = defaultPickImages, ...props}: Props) {
  const [view, setView] = useState<ViewName>(props.initialView ?? 'list');
  const [records, setRecords] = useState<readonly IssueResponse[]>(props.initialIssues ?? []);
  const [presets, setPresets] = useState<Awaited<ReturnType<IssueClient['getIssuePresets']>>>([]);
  const [categories, setCategories] = useState<readonly IssueCategory[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [selected, setSelected] = useState<IssueResponse | null>(null);
  const [timeline, setTimeline] = useState<Awaited<ReturnType<IssueClient['getIssueTimeline']>>>([]);
  const [shiftsToday, setShiftsToday] = useState<readonly Shift[] | undefined>(undefined);
  const [attachmentUris, setAttachmentUris] = useState<Readonly<Record<number, string>>>({});
  const [loading, setLoading] = useState(Boolean(props.token));
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listNotice, setListNotice] = useState<ActionNotice | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [detailNotice, setDetailNotice] = useState<ActionNotice | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');
  const [content, setContent] = useState('');
  const [issueType, setIssueType] = useState<IssueType | null>(null);
  const [location, setLocation] = useState('');
  const [photos, setPhotos] = useState<readonly PickedImage[]>([]);
  const [pendingInput, setPendingInput] = useState<CreateIssue | null>(null);
  const [registerCategoryId, setRegisterCategoryId] = useState<number | null>(null);
  const [registered, setRegistered] = useState<IssueResponse | null>(null);
  const [highlightIssueId, setHighlightIssueId] = useState<number | null>(null);
  const registeredDone = useRef(false);
  const suggest = useCallback((text: string) => assistanceApi.draft(props.token, props.storeId, text), [props.token, props.storeId]);

  const loadList = useCallback(async () => {
    if (!props.token) {
      setRecords(props.initialIssues ?? []);
      setLoading(false);
      return;
    }
    setLoading(true);
    setListError(null);
    try {
      const [nextRecords, nextPresets, nextCategories] = await Promise.all([
        api.getIssueRecords(props.token, props.storeId),
        api.getIssuePresets(props.token, props.storeId),
        api.getIssueCategories(props.token, props.storeId),
      ]);
      setRecords(nextRecords);
      setPresets(nextPresets);
      setCategories(nextCategories);
      const downloads = await Promise.allSettled(nextRecords.flatMap(issue => {
        const attachment = issue.attachments[0];
        return attachment ? [api.downloadIssueAttachment(props.token, props.storeId, issue.issueId, attachment.attachmentId).then(responseDataUri).then(uri => [attachment.attachmentId, uri] as const)] : [];
      }));
      const entries = downloads.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      setAttachmentUris(current => ({...current, ...Object.fromEntries(entries)}));
    } catch (error) {
      setListError(issueError(error));
    } finally {
      setLoading(false);
    }
  }, [api, props.initialIssues, props.storeId, props.token]);

  useEffect(() => { void loadList(); }, [loadList, props.refreshToken]);

  useEffect(() => {
    if (!props.targetIssueId || !props.token) return;
    let current = true;
    void Promise.all([api.getIssue(props.token, props.storeId, props.targetIssueId),
      api.getIssueTimeline(props.token, props.storeId, props.targetIssueId)])
      .then(async ([issue, history]) => {
        if (!current) return;
        setSelected(issue);
        setTimeline(history);
        setView('detail');
        const downloads = await Promise.allSettled(issue.attachments.map(async attachment => [attachment.attachmentId,
          await responseDataUri(await api.downloadIssueAttachment(props.token, props.storeId, issue.issueId, attachment.attachmentId))] as const));
        if (current) setAttachmentUris(value => ({...value, ...Object.fromEntries(downloads.flatMap(result => result.status === 'fulfilled' ? [result.value] : []))}));
      }).catch(error => { if (current) setListError(issueError(error)); });
    return () => { current = false; };
  }, [api, props.targetIssueId, props.storeId, props.token]);

  useEffect(() => { props.onViewChange?.(view); }, [props.onViewChange, view]);

  const seenRegisterToken = useRef(props.registerToken);
  useEffect(() => {
    if (props.registerToken === undefined || props.registerToken === seenRegisterToken.current) return;
    seenRegisterToken.current = props.registerToken;
    setMessage(null);
    setPendingInput(null);
    setView('register');
  }, [props.registerToken]);

  const replaceRecord = (next: IssueResponse) => {
    setSelected(next);
    setRecords(current => current.some(item => item.issueId === next.issueId)
        ? current.map(item => item.issueId === next.issueId ? next : item)
        : [next, ...current]);
  };

  const refreshDetail = async (issueId: number) => {
    if (!props.token) return;
    const [nextIssue, nextTimeline] = await Promise.all([
      api.getIssue(props.token, props.storeId, issueId),
      api.getIssueTimeline(props.token, props.storeId, issueId),
    ]);
    replaceRecord(nextIssue);
    setTimeline(nextTimeline);
  };

  const openDetail = async (issue: IssueResponse) => {
    setSelected(issue);
    setView('detail');
    setMessage(null);
    setDetailNotice(null);
    if (!props.token) return;
    try {
      await refreshDetail(issue.issueId);
      const uriSettled = await Promise.allSettled(
          issue.attachments.map(async attachment => [
            attachment.attachmentId,
            await responseDataUri(await api.downloadIssueAttachment(props.token, props.storeId, issue.issueId, attachment.attachmentId)),
          ] as const)
      );
      const uriEntries = uriSettled.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
      setAttachmentUris(current => ({...current, ...Object.fromEntries(uriEntries)}));
    } catch (error) {
      setDetailNotice({kind: 'error', text: issueError(error)});
    }
  };

  const choosePhotos = async () => {
    setMessage(null);
    const picked = await pickImages();
    if (!picked.granted) {
      setMessage('사진 접근 권한이 필요합니다.');
      return;
    }
    const invalid = validatePickedImages(photos.length, picked.images);
    if (invalid) {
      setMessage(invalid);
      return;
    }
    setPhotos(current => [...current, ...picked.images]);
  };

  const createIssue = async (input: CreateIssue) => {
    setPendingInput(input);
    setBusy(true);
    setMessage(null);
    try {
      let created: IssueResponse | null = null;
      if (props.token) {
        created = await api.createIssue(props.token, props.storeId, input);
      }
      if (!created && props.onLegacyCreate) {
        created = await props.onLegacyCreate(input);
      }
      if (!created) {
        created = {
          issueId: Date.now(),
          storeId: props.storeId,
          reporterId: props.memberId,
          assigneeId: null,
          assigneeName: null,
          inventoryItemId: input.inventoryItemId ?? null,
          inventoryItemName: null,
          categoryId: null,
          categoryName: null,
          title: input.title,
          content: input.content,
          issueType: input.issueType,
          location: input.location ?? null,
          status: 'OPEN',
          priority: input.priority ?? 'NORMAL',
          processingResult: null,
          resolvedAt: null,
          closedAt: null,
          version: 0,
          attachments: (input.images ?? []).map((img, idx) => ({
            attachmentId: Date.now() + idx,
            originalName: img.name,
            contentType: img.mimeType,
            size: 1024,
            createdAt: new Date().toISOString(),
          })),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }

      if (registerCategoryId !== null) {
        if (props.token && created.categoryId === null) {
          try {
            created = await api.linkCategory(props.token, props.storeId, created.issueId, registerCategoryId, created.version);
          } catch (e) { /* 이슈 등록은 성공했으므로 무시 — 상세 화면에서 다시 지정 가능 */ }
        } else if (!props.token) {
          created = {...created, categoryId: registerCategoryId, categoryName: categories.find(c => c.categoryId === registerCategoryId)?.name ?? null};
        }
      }

      replaceRecord(created);
      setPendingInput(null);
      setRegistered(created);

      if (input.images) {
        const localUris = Object.fromEntries(
            created.attachments.map((att, idx) => [att.attachmentId, input.images![idx]?.uri ?? ''])
        );
        setAttachmentUris(current => ({...current, ...localUris}));
      }
    } catch (error) {
      setMessage(issueError(error));
    } finally {
      setBusy(false);
    }
  };

  const addAttachments = async () => {
    if (!selected) return;
    setDetailNotice(null);
    const picked = await pickImages();
    if (!picked.granted) {
      setDetailNotice({kind: 'error', text: '사진 접근 권한이 필요합니다.'});
      return;
    }
    const invalid = validatePickedImages(selected.attachments.length, picked.images);
    if (invalid) {
      setDetailNotice({kind: 'error', text: invalid});
      return;
    }
    if (picked.images.length === 0) return;
    setBusy(true);
    try {
      let updated: IssueResponse | null = null;
      if (props.token) {
        try {
          updated = await api.addIssueAttachments(
              props.token,
              props.storeId,
              selected.issueId,
              picked.images.map(({uri, name, mimeType}) => ({uri, name, mimeType}))
          );
          replaceRecord(updated);
          setTimeline(await api.getIssueTimeline(props.token, props.storeId, selected.issueId).catch(() => timeline));
          const uriSettled = await Promise.allSettled(
              updated.attachments.map(async attachment => {
                if (attachmentUris[attachment.attachmentId]) return [attachment.attachmentId, attachmentUris[attachment.attachmentId]] as const;
                const res = await api.downloadIssueAttachment(props.token, props.storeId, selected.issueId, attachment.attachmentId);
                return [attachment.attachmentId, await responseDataUri(res)] as const;
              })
          );
          const uriEntries = uriSettled.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
          setAttachmentUris(current => ({...current, ...Object.fromEntries(uriEntries)}));
        } catch (error) {
          throw error;
        }
      }

      if (!updated) {
        const newAttachments = picked.images.map((img, idx) => ({
          attachmentId: Date.now() + idx,
          originalName: img.name,
          contentType: img.mimeType,
          size: img.size,
          createdAt: new Date().toISOString(),
        }));
        updated = {
          ...selected,
          attachments: [...selected.attachments, ...newAttachments],
          version: selected.version + 1,
        };
        const localUris = Object.fromEntries(newAttachments.map((att, idx) => [att.attachmentId, picked.images[idx].uri]));
        setAttachmentUris(current => ({...current, ...localUris}));
      }

      replaceRecord(updated);
      setDetailNotice({kind: 'success', text: '사진을 추가했습니다.'});
    } catch (error) {
      setDetailNotice({kind: 'error', text: issueError(error)});
    } finally {
      setBusy(false);
    }
  };

  const deleteAttachment = async (attachmentId: number) => {
    if (!selected) return;
    setBusy(true);
    setDetailNotice(null);
    try {
      let updated: IssueResponse | null = null;
      if (props.token) {
        try {
          await api.deleteIssueAttachment(props.token, props.storeId, selected.issueId, attachmentId);
          setTimeline(await api.getIssueTimeline(props.token, props.storeId, selected.issueId));
          updated = await api.getIssue(props.token, props.storeId, selected.issueId);
        } catch (error) {
          throw error;
        }
      }

      if (!updated) {
        updated = {
          ...selected,
          attachments: selected.attachments.filter(a => a.attachmentId !== attachmentId),
          version: selected.version + 1,
        };
        const newTimelineItem = {
          historyId: Date.now(),
          action: 'ATTACHMENT_DELETED' as const,
          actorId: props.memberId,
          actorName: props.role === 'OWNER' ? '사장님' : '담당자',
          fromStatus: selected.status,
          toStatus: selected.status,
          detail: '첨부 사진 삭제',
          createdAt: new Date().toISOString()
        };
        setTimeline(curr => [...curr, newTimelineItem]);
      }

      replaceRecord(updated);
      setDetailNotice({kind: 'success', text: '사진을 삭제했습니다.'});
    } catch (error) {
      setDetailNotice({kind: 'error', text: issueError(error)});
    } finally {
      setBusy(false);
    }
  };

  const mutateWithFallback = async (
      successText: string,
      apiOperation: (issue: IssueResponse) => Promise<IssueResponse>,
      fallbackOperation: (issue: IssueResponse) => IssueResponse
  ) => {
    if (!selected) return;
    setBusy(true);
    setDetailNotice(null);
    try {
      let updated: IssueResponse;
      if (props.token) {
        updated = await apiOperation(selected);
      } else {
        updated = fallbackOperation(selected);
      }
      replaceRecord(updated);
      setDetailNotice({kind: 'success', text: successText});
      if (props.token) {
        try { setTimeline(await api.getIssueTimeline(props.token, props.storeId, updated.issueId)); }
        catch { setDetailNotice({kind: 'error', text: '변경은 저장됐지만 이력을 불러오지 못했습니다. 상세 화면을 다시 열어 주세요.'}); }
      }
    } catch (error) {
      if (error instanceof ApiEnvelopeError && error.status === 409) {
        try {
          await refreshDetail(selected.issueId);
          setDetailNotice({kind: 'error', text: '다른 사용자의 변경 내용을 반영했습니다. 다시 시도해 주세요.'});
        } catch {
          setDetailNotice({kind: 'error', text: '다른 사용자가 변경했습니다. 최신 내용을 불러오지 못했으니 상세 화면을 다시 열어 주세요.'});
        }
      } else {
        setDetailNotice({kind: 'error', text: issueError(error)});
      }
    } finally {
      setBusy(false);
    }
  };

  const assignFromList = async (issueId: number, assigneeId: number) => {
    const issue = records.find(item => item.issueId === issueId);
    if (!issue) return;
    setListError(null);
    setListNotice(null);
    try {
      let updated = issue;
      if (props.token) {
        updated = await api.assignIssue(props.token, props.storeId, issueId, assigneeId, issue.version);
      } else {
        updated = {...issue, assigneeId, assigneeName: props.staff.find(m => m.memberId === assigneeId)?.name ?? '담당자', version: issue.version + 1};
      }
      setRecords(current => current.map(item => item.issueId === issueId ? updated : item));
      const assigneeName = props.staff.find(member => member.memberId === assigneeId)?.name ?? '담당자';
      setListNotice({kind: 'success', text: `${assigneeName}님에게 배정했습니다.`});
    } catch (error) {
      setListNotice({kind: 'error', text: issueError(error)});
    }
  };

  const saveCategory = async (name: string) => {
    setListError(null);
    try {
      const saved = props.token
          ? await api.createIssueCategory(props.token, props.storeId, {name})
          : {categoryId: Date.now(), name};
      setCategories(current => [...current, saved]);
    } catch (error) {
      setListError(issueError(error));
    }
  };

  const deleteCategory = async (categoryId: number) => {
    setListError(null);
    try {
      if (props.token) {
        await api.deleteIssueCategory(props.token, props.storeId, categoryId);
      }
      setCategories(current => current.filter(item => item.categoryId !== categoryId));
      setCategoryFilter(current => current === categoryId ? null : current);
    } catch (error) {
      setListError(issueError(error));
    }
  };

  const savePreset = async (input: IssuePresetInput, presetId?: number) => {
    setBusy(true); setMessage(null);
    try {
      const saved = props.token
          ? await (presetId === undefined
              ? api.createIssuePreset(props.token, props.storeId, input)
              : api.updateIssuePreset(props.token, props.storeId, presetId, input))
          : {presetId: presetId ?? Date.now(), ...input};
      setPresets(current => current.some(item => item.presetId === saved.presetId) ? current.map(item => item.presetId === saved.presetId ? saved : item) : [...current, saved]);
    } catch (error) { setMessage(issueError(error)); }
    finally { setBusy(false); }
  };

  const targetPending = Boolean(props.targetIssueId && props.token && !selected && !listError);
  const screen = () => {
  if (targetPending) return <View style={issueStyles.page} />;
  if (view === 'register') return <IssueRegistration suggest={props.token ? suggest : undefined} categories={categories} categoryId={registerCategoryId} content={content} error={message} issueType={issueType} location={location} photos={photos} role={props.role} submitting={busy} onBack={() => setView('list')} onChangeContent={setContent} onChangeLocation={setLocation} onPickPhotos={() => void choosePhotos()} onRemovePhoto={index => setPhotos(current => current.filter((_, currentIndex) => currentIndex !== index))} onRetry={() => pendingInput ? createIssue(pendingInput) : choosePhotos()} onSaveCategory={name => void saveCategory(name)} onSelectCategory={setRegisterCategoryId} onSelectType={setIssueType} onSubmit={createIssue} />;
  if (view === 'presets') return <IssuePresets presets={presets} error={message} busy={busy} onBack={() => setView('list')} onDelete={presetId => { setBusy(true); void (props.token ? api.deleteIssuePreset(props.token, props.storeId, presetId) : Promise.resolve()).then(() => setPresets(current => current.filter(item => item.presetId !== presetId))).catch(error => setMessage(issueError(error))).finally(() => setBusy(false)); }} onSave={(input, presetId) => void savePreset(input, presetId)} onUse={preset => { setContent(preset.content); setIssueType(preset.issueType); setLocation(preset.location ?? ''); setView('register'); }} />;
  if (view === 'detail' && selected) return <IssueDetail issue={selected} timeline={timeline} role={props.role} memberId={props.memberId} staff={props.staff} categories={categories} busy={busy} notice={detailNotice} attachmentUris={attachmentUris} onAssign={assigneeId => void mutateWithFallback(`${props.staff.find(member => member.memberId === assigneeId)?.name ?? '담당자'}님에게 배정했습니다.`, issue => api.assignIssue(props.token, props.storeId, issue.issueId, assigneeId, issue.version), issue => ({...issue, assigneeId, assigneeName: props.staff.find(m => m.memberId === assigneeId)?.name ?? '담당자', version: issue.version + 1}))} onCategory={categoryId => void mutateWithFallback(categoryId === null ? '카테고리를 해제했습니다.' : `${categories.find(item => item.categoryId === categoryId)?.name ?? '카테고리'}로 설정했습니다.`, issue => api.linkCategory(props.token, props.storeId, issue.issueId, categoryId, issue.version), issue => ({...issue, categoryId, categoryName: categories.find(c => c.categoryId === categoryId)?.name ?? null, version: issue.version + 1}))} onAddAttachments={() => void addAttachments()} onDeleteAttachment={attachmentId => void deleteAttachment(attachmentId)} onBack={() => props.onTargetBack ? props.onTargetBack() : setView('list')} onComment={comment => { setBusy(true); setDetailNotice(null); (async () => { try { if (props.token) { await api.addIssueComment(props.token, props.storeId, selected.issueId, comment); setDetailNotice({kind: 'success', text: '메모를 저장했습니다.'}); try { setTimeline(await api.getIssueTimeline(props.token, props.storeId, selected.issueId)); } catch { setDetailNotice({kind: 'error', text: '메모는 저장됐지만 이력을 불러오지 못했습니다. 상세 화면을 다시 열어 주세요.'}); } return; } const newComment = {historyId: Date.now(), action: 'COMMENTED' as const, actorId: props.memberId, actorName: props.role === 'OWNER' ? '사장님' : '담당자', fromStatus: selected.status, toStatus: selected.status, detail: comment, createdAt: new Date().toISOString()}; setTimeline(curr => [...curr, newComment]); setDetailNotice({kind: 'success', text: '메모를 저장했습니다.'}); } catch (err) { setDetailNotice({kind: 'error', text: issueError(err)}); } finally { setBusy(false); } })(); }} onUpdate={input => void mutateWithFallback('이슈 내용을 수정했습니다.', issue => api.updateIssue(props.token, props.storeId, issue.issueId, {title: input.content.split('\n')[0]?.slice(0, 120) || '현장 이슈', content: input.content, issueType: input.issueType, location: input.location || undefined, priority: issue.priority, version: issue.version}), issue => ({...issue, title: input.content.split('\n')[0]?.slice(0, 120) || '현장 이슈', content: input.content, issueType: input.issueType, location: input.location || null, version: issue.version + 1}))} onTransition={(status, result) => void mutateWithFallback(transitionNoticeText(status), issue => api.transitionIssue(props.token, props.storeId, issue.issueId, {status, processingResult: result, version: issue.version}), issue => ({...issue, status, processingResult: result ?? null, version: issue.version + 1}))} onSetUrgent={urgent => void mutateWithFallback(urgent ? '긴급으로 지정했습니다.' : '긴급 지정을 해제했습니다.', issue => api.setIssueUrgent(props.token, props.storeId, issue.issueId, urgent, issue.version), issue => ({...issue, priority: urgent ? 'HIGH' : 'NORMAL', version: issue.version + 1}))}  issues={records} onOpenIssue={issue => void openDetail(issue)} onOpenAnalytics={props.onOpenAnalytics} onOpenChecklists={props.onOpenChecklists} shiftsToday={shiftsToday} />;
  return <IssueList onOpenCalendar={props.onOpenCalendar} header={props.listHeader} footer={props.listFooter} highlightIssueId={highlightIssueId} assistance={props.token ? <AssistancePanel key={props.storeId} token={props.token} storeId={props.storeId} role={props.role}
    onRecordResult={text => { setContent(text); setIssueType('INSPECTION'); setMessage(null); setPendingInput(null); setView('register'); }}
    onOpen={id => { void api.getIssue(props.token, props.storeId, id).then(openDetail).catch(error => setListError(issueError(error))); }} /> : undefined}
    issues={records} loading={loading} error={listError} notice={listNotice} filter={filter} query={query} role={props.role} memberId={props.memberId} staff={props.staff} categories={categories} categoryFilter={categoryFilter} attachmentUris={attachmentUris} onAssign={(issueId, memberId) => void assignFromList(issueId, memberId)} onFilter={setFilter} onCategoryFilter={setCategoryFilter} onSaveCategory={name => void saveCategory(name)} onDeleteCategory={categoryId => void deleteCategory(categoryId)} onOpen={issue => void openDetail(issue)} onOpenPresets={() => setView('presets')} onQuery={setQuery} onRegister={() => {setMessage(null); setPendingInput(null); setView('register');}} onRetry={() => void loadList()} onTabChange={props.onTabChange} />;
  };

  useEffect(() => { registeredDone.current = false; }, [view]);
  useEffect(() => {
    if (view !== 'detail' || props.role !== 'OWNER' || !props.loadShiftsToday) return;
    let active = true;
    props.loadShiftsToday().then(shifts => { if (active) setShiftsToday(shifts); }).catch(() => { if (active) setShiftsToday(undefined); });
    return () => { active = false; };
    // Fetch once per visit to the detail view; the loader is recreated on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.role, view]);
  useEffect(() => {
    if (highlightIssueId === null) return;
    const timer = setTimeout(() => setHighlightIssueId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightIssueId]);

  const closeRegistered = () => {
    const created = registered;
    registeredDone.current = true;
    setRegistered(null);
    setContent(''); setIssueType(null); setLocation(''); setPhotos([]); setRegisterCategoryId(null);
    setHighlightIssueId(created?.issueId ?? null);
    setFilter('ALL');
    setQuery('');
    setView('list');
  };
  const registeredPhoto = registered?.attachments[0] ? attachmentUris[registered.attachments[0].attachmentId] : undefined;

  return (
    <View style={issueStyles.page}>
      <ScreenStack kindFor={(previous, next) => viewTransition(previous, next, registeredDone.current)} screenKey={targetPending ? 'detail' : view === 'detail' && !selected ? 'list' : view}>
        {screen()}
      </ScreenStack>
      <SuccessDialog
        message="담당자에게 바로 전달할 수 있어요. 처리 상황은 이슈 관리에서 볼 수 있어요."
        onClose={closeRegistered}
        title="이슈가 등록됐어요"
        visible={registered !== null}>
        {registered ? (
          <View style={issueStyles.registeredCard}>
            <View style={issueStyles.registeredThumb}>
              {registeredPhoto ? <Image resizeMode="cover" source={{uri: registeredPhoto}} style={issueStyles.thumbImage} /> : <AppIcon color={palette.royalBlue} name={issueTypes.find(type => type.key === registered.issueType)?.icon ?? 'image-outline'} size={22} />}
            </View>
            <View style={issueStyles.cardBody}>
              <Text numberOfLines={1} style={issueStyles.rowTitle}>{registered.title}</Text>
              <Text numberOfLines={1} style={issueStyles.cardMeta}>{registered.location ?? registered.content}</Text>
            </View>
          </View>
        ) : null}
      </SuccessDialog>
    </View>
  );
}

async function defaultPickImages(): ReturnType<PickImages> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return {granted: false, images: []};
  const result = await ImagePicker.launchImageLibraryAsync({mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 1});
  return {granted: true, images: result.canceled ? [] : result.assets.map(asset => ({uri: asset.uri, name: asset.fileName ?? `issue-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg', size: asset.fileSize ?? 0}))};
}
