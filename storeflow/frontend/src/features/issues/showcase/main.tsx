import React, {useState} from 'react';
import {AppRegistry, type RootTag} from 'react-native';
import type {CreateIssue, IssueCategory, IssuePreset, IssueResponse, IssueType} from '../model';
import {IssueDetail} from '../IssueDetail';
import {IssueList} from '../IssueList';
import {IssuePresets} from '../IssuePresets';
import {IssueRegistration} from '../IssueRegistration';

const now = '2026-08-03T09:15:00+09:00';
const fixturePhoto = 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=320&h=240&fit=crop';
const base: IssueResponse = {
  issueId: 1, storeId: 10, reporterId: 7, assigneeId: 9, assigneeName: '김매니저', inventoryItemId: null, inventoryItemName: null,
  categoryId: null, categoryName: null,
  title: '에어컨에서 물이 새요', content: '에어컨 아래 바닥에 물이 고여있어요.', issueType: 'FAILURE', location: '홀', status: 'IN_PROGRESS', priority: 'NORMAL', processingResult: null,
  resolvedAt: null, closedAt: null, version: 1, attachments: [1, 2, 3].map(attachmentId => ({attachmentId, originalName: `현장 사진 ${attachmentId}.jpg`, contentType: 'image/jpeg', size: 1024, createdAt: now})), createdAt: now, updatedAt: now,
};
const records: readonly IssueResponse[] = [
  base,
  {...base, issueId: 2, title: '화장실 휴지 부족', location: '화장실', status: 'OPEN', assigneeId: null, assigneeName: null},
  {...base, issueId: 3, title: '매장 낮은 상태 점검', location: '주방', status: 'RESOLVED'},
  {...base, issueId: 4, title: '조명 깜빡임 현상', location: '홀'},
];
const presets: readonly IssuePreset[] = [
  {presetId: 1, name: '냉장고 점검', title: '냉장고 온도 확인', content: '냉장고 온도와 문 닫힘 상태를 확인해 주세요.', issueType: 'INSPECTION', location: '주방'},
  {presetId: 2, name: '화장실 청소', title: '화장실 청소 확인', content: '화장실 청소와 소모품 상태를 확인해 주세요.', issueType: 'QUALITY', location: '화장실'},
];
const categories: readonly IssueCategory[] = [
  {categoryId: 1, name: '주방'},
  {categoryId: 2, name: '홀'},
];

function RegistrationShowcase() {
  const [content, setContent] = useState('냉장고 내부 온도가 높아\n음식이 상할 위험이 있습니다.');
  const [type, setType] = useState<IssueType | null>('FAILURE');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  return <IssueRegistration categories={categories} categoryId={categoryId} content={content} error={null} issueType={type} location="냉장고 / 주방" photos={[{uri: fixturePhoto, name: 'one.jpg', mimeType: 'image/jpeg', size: 10}, {uri: fixturePhoto, name: 'two.jpg', mimeType: 'image/jpeg', size: 10}]} role="OWNER" submitting={false} onBack={() => undefined} onChangeContent={setContent} onChangeLocation={() => undefined} onPickPhotos={() => undefined} onRemovePhoto={() => undefined} onRetry={() => undefined} onSaveCategory={() => undefined} onSelectCategory={setCategoryId} onSelectType={setType} onSubmit={(_input: CreateIssue) => undefined} />;
}

function Showcase() {
  const page = new URLSearchParams(window.location.search).get('page');
  if (page === 'registration') return <RegistrationShowcase />;
  if (page === 'presets') return <IssuePresets presets={presets} error={null} busy={false} onBack={() => undefined} onDelete={() => undefined} onSave={() => undefined} onUse={() => undefined} />;
  if (page === 'detail') return <IssueDetail issue={base} timeline={[{historyId: 1, action: 'CREATED', actorId: 7, actorName: '박직원', fromStatus: null, toStatus: 'OPEN', detail: null, createdAt: now}, {historyId: 2, action: 'ASSIGNED', actorId: 7, actorName: '김매니저', fromStatus: 'OPEN', toStatus: 'OPEN', detail: '김매니저', createdAt: '2026-08-03T09:20:00+09:00'}, {historyId: 3, action: 'STATUS_CHANGED', actorId: 9, actorName: '김매니저', fromStatus: 'OPEN', toStatus: 'IN_PROGRESS', detail: null, createdAt: '2026-08-03T09:30:00+09:00'}, {historyId: 4, action: 'COMMENTED', actorId: 9, actorName: '김매니저', fromStatus: 'IN_PROGRESS', toStatus: 'IN_PROGRESS', detail: '원인 확인 중', createdAt: '2026-08-03T09:35:00+09:00'}]} role="STAFF" memberId={9} staff={[]} categories={categories} busy={false} notice={null} attachmentUris={{1: fixturePhoto, 2: fixturePhoto, 3: fixturePhoto}} onAssign={() => undefined} onAddAttachments={() => undefined} onDeleteAttachment={() => undefined} onUpdate={() => undefined} onCategory={() => undefined} onBack={() => undefined} onComment={() => undefined} onTransition={() => undefined} onSetUrgent={() => undefined} />;
  return <IssueList issues={records} loading={false} error={null} filter="ALL" query="" role="OWNER" staff={[{memberId: 9, name: '김매니저'}, {memberId: 11, name: '박직원'}]} categories={categories} categoryFilter={null} attachmentUris={{1: fixturePhoto}} largeText={new URLSearchParams(window.location.search).get('scale') === '200'} onAssign={() => undefined} onFilter={() => undefined} onCategoryFilter={() => undefined} onSaveCategory={() => undefined} onDeleteCategory={() => undefined} onOpen={() => undefined} onOpenPresets={() => undefined} onQuery={() => undefined} onRegister={() => undefined} onRetry={() => undefined} onTabChange={() => undefined} />;
}

if (new URLSearchParams(window.location.search).get('scale') === '200') document.body.className = 'large-text';
const root = document.getElementById('root');
if (!root) throw new TypeError('Showcase root was not found.');
AppRegistry.registerComponent('Task16Showcase', () => Showcase);
AppRegistry.runApplication('Task16Showcase', {initialProps: {}, rootTag: root as unknown as RootTag});
if (new URLSearchParams(window.location.search).get('scroll') === 'bottom') {
  window.setTimeout(() => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('div')).find(element => element.scrollHeight > element.clientHeight + 100);
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, 300);
}
