import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {ApiEnvelopeError, NetworkUnavailableError} from '../../api/core';
import type {IssueImage, IssuePreset, IssueResponse} from './model';
import {IssueWorkspace} from './IssueWorkspace';
import type {IssueClient, PickedImage} from './workspaceTypes';

vi.mock('react-native', async () => ({
  ActivityIndicator: 'ActivityIndicator',
  Image: 'Image',
  Modal: 'Modal',
  Platform: {OS: 'web'},
  PixelRatio: {getFontScale: () => 1},
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

class MockFileReader {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  result: string | null = null;
  readAsDataURL(blob: Blob): void {
    void blob.arrayBuffer().then(buffer => {
      this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`;
      this.onload?.();
    });
  }
}
vi.stubGlobal('FileReader', MockFileReader);

const now = '2026-08-03T09:15:00+09:00';
const photo = (name: string, size = 1024): PickedImage => ({
  uri: `file:///${name}`,
  name,
  mimeType: 'image/png',
  size,
});
it('reloads issue records for a live refresh without discarding an active registration draft', async () => {
  // Given: an OWNER has entered a registration draft after the initial issue load.
  const api = client([issue()]);
  let created: ReactTestRenderer | undefined;
  await act(async () => {
    created = create(<IssueWorkspace api={api} memberId={7} onTabChange={() => undefined} pickImages={async () => ({granted: true, images: []})} refreshToken={0} registerToken={0} role="OWNER" staff={[]} storeId={10} token="token" />);
  });
  if (!created) throw new Error('Renderer was not created.');
  const renderer = created;
  await act(async () => { await Promise.resolve(); });
  // The add-issue FAB now lives outside IssueWorkspace (in App.tsx); registerToken stands in for that press.
  await act(async () => {
    renderer.update(<IssueWorkspace api={api} memberId={7} onTabChange={() => undefined} pickImages={async () => ({granted: true, images: []})} refreshToken={0} registerToken={1} role="OWNER" staff={[]} storeId={10} token="token" />);
  });
  await press(renderer.root, '\uace0\uc7a5\u0020\uc120\ud0dd');
  await act(async () => field(renderer.root, '상세 내용').props.onChangeText('draft survives live refresh'));

  // When: a live issue event advances the feature refresh token.
  await act(async () => {
    renderer.update(<IssueWorkspace api={api} memberId={7} onTabChange={() => undefined} pickImages={async () => ({granted: true, images: []})} refreshToken={1} registerToken={1} role="OWNER" staff={[]} storeId={10} token="token" />);
    await Promise.resolve();
  });

  // Then: the issue API reloads while the visible draft remains unchanged.
  expect(api.getIssueRecords).toHaveBeenCalledTimes(2);
  expect(field(renderer.root, '상세 내용').props.value).toBe('draft survives live refresh');
});
const issue = (overrides: Partial<IssueResponse> = {}): IssueResponse => ({
  issueId: 1,
  storeId: 10,
  reporterId: 7,
  assigneeId: null,
  assigneeName: null,
  inventoryItemId: null,
  inventoryItemName: null,
  categoryId: null,
  categoryName: null,
  title: '에어컨에서 물이 새요',
  content: '에어컨 아래 바닥에 물이 고여있어요.',
  issueType: 'FAILURE',
  location: '홀',
  status: 'OPEN',
  priority: 'NORMAL',
  processingResult: null,
  resolvedAt: null,
  closedAt: null,
  version: 0,
  attachments: [],
  createdAt: now,
  updatedAt: now,
  ...overrides,
});
const preset = (overrides: Partial<IssuePreset> = {}): IssuePreset => ({
  presetId: 7,
  name: '냉장고 점검',
  title: '냉장고 온도 확인',
  content: '냉장고 온도와 문 닫힘 상태를 확인해 주세요.',
  issueType: 'INSPECTION',
  location: '주방',
  ...overrides,
});

function client(initial: readonly IssueResponse[] = []): IssueClient {
  let records = [...initial];
  return {
    getIssueRecords: vi.fn(async () => records),
    getIssue: vi.fn(async (_token, _storeId, issueId) => records.find(item => item.issueId === issueId) ?? issue()),
    createIssue: vi.fn(async (_token, _storeId, input) => {
      const created = issue({title: input.title, content: input.content, issueType: input.issueType, location: input.location ?? null, attachments: input.images?.map((image: IssueImage, index: number) => ({attachmentId: index + 1, originalName: image.name, contentType: image.mimeType, size: 1024, createdAt: now})) ?? []});
      records = [created, ...records];
      return created;
    }),
    updateIssue: vi.fn(async (_token, _storeId, issueId, input) => {
      const updated = issue({issueId, title: input.title, content: input.content, issueType: input.issueType, location: input.location ?? null, priority: input.priority ?? 'NORMAL', version: input.version + 1});
      records = records.map(item => item.issueId === issueId ? updated : item);
      return updated;
    }),
    addIssueAttachments: vi.fn(async () => issue()),
    assignIssue: vi.fn(async (_token, _storeId, _issueId, assigneeId, version) => issue({assigneeId, assigneeName: '김스태프', version: version + 1})),
    transitionIssue: vi.fn(async (_token, _storeId, _issueId, input) => issue({assigneeId: 9, assigneeName: '김스태프', status: input.status, processingResult: input.processingResult ?? null, version: input.version + 1})),
    addIssueComment: vi.fn(async () => ({commentId: 1, actorId: 9, actorName: '김스태프', content: '확인했습니다', createdAt: now})),
    getIssueTimeline: vi.fn(async () => []),
    getIssuePresets: vi.fn(async () => []),
    createIssuePreset: vi.fn(async (_token, _storeId, input) => ({presetId: 1, ...input})),
    updateIssuePreset: vi.fn(async (_token, _storeId, presetId, input) => ({presetId, ...input})),
    deleteIssuePreset: vi.fn(async () => undefined),
    downloadIssueAttachment: vi.fn(async () => new Response(new Blob())),
    deleteIssueAttachment: vi.fn(async () => undefined),
    getIssueCategories: vi.fn(async () => []),
    createIssueCategory: vi.fn(async (_token, _storeId, input) => ({categoryId: 1, ...input})),
    deleteIssueCategory: vi.fn(async () => undefined),
    linkCategory: vi.fn(async () => issue()),
    setIssueUrgent: vi.fn(async (_token, _storeId, issueId, urgent, version) => issue({issueId, priority: urgent ? 'HIGH' : 'NORMAL', version: version + 1})),
  };
}

async function renderWorkspace(options: {
  readonly api?: IssueClient;
  readonly role?: 'OWNER' | 'STAFF';
  readonly memberId?: number;
  readonly pickImages?: () => Promise<{readonly granted: boolean; readonly images: readonly PickedImage[]}>;
} = {}): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
        <IssueWorkspace
            api={options.api ?? client()}
            memberId={options.memberId ?? 7}
            onTabChange={() => undefined}
            pickImages={options.pickImages ?? (async () => ({granted: true, images: [photo('one.png'), photo('two.png')]}))}
            role={options.role ?? 'OWNER'}
            staff={[{memberId: 9, name: '김스태프'}]}
            storeId={10}
            token="token"
        />,
    );
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  if (!renderer) throw new Error('Renderer was not created.');
  return renderer;
}

function byRole(root: ReactTestInstance, role: string, name: string): ReactTestInstance {
  const matches = root.findAll(node => node.props?.accessibilityRole === role && node.props?.accessibilityLabel === name);
  const match = matches[matches.length - 1];
  if (!match) throw new Error(`Control not found: ${name}`);
  return match;
}

function byText(root: ReactTestInstance, value: string): ReactTestInstance {
  const match = root.findAll(node => node.type === Text && node.children.join('') === value)[0];
  if (!match) throw new Error(`Text not found: ${value}`);
  return match;
}

function field(root: ReactTestInstance, label: string): ReactTestInstance {
  return root.find(node => node.props?.accessibilityLabel === label && String(node.type) === 'TextInput');
}

async function press(root: ReactTestInstance, name: string): Promise<void> {
  await act(async () => byRole(root, 'button', name).props.onPress());
}

describe('IssueWorkspace', () => {
  it('registers two photos, assigns, comments, and resolves through visible controls', async () => {
    const api = client();
    const owner = await renderWorkspace({api});
    await press(owner.root, '이슈 등록');
    await press(owner.root, '고장 선택');
    await act(async () => field(owner.root, '상세 내용').props.onChangeText('에어컨에서 물이 새요'));
    await press(owner.root, '현장 사진 추가');
    expect(byText(owner.root, '11 / 300')).toBeTruthy();
    await press(owner.root, '현장 사진 1 보기');
    expect(byRole(owner.root, 'button', '사진 닫기')).toBeTruthy();
    await press(owner.root, '사진 닫기');
    await press(owner.root, '이슈 등록하기');
    expect(byText(owner.root, '이슈가 등록됐어요')).toBeTruthy();
    await press(owner.root, '확인');
    await press(owner.root, '에어컨에서 물이 새요 상세 보기');
    expect(byRole(owner.root, 'button', '첨부 사진 1 보기')).toBeTruthy();
    await press(owner.root, '담당자 지정');
    await press(owner.root, '김스태프 선택');
    await press(owner.root, '지정하고 알림 보내기');
    expect(api.assignIssue).toHaveBeenCalledWith('token', 10, 1, 9, 0);

    const assigned = issue({assigneeId: 9, assigneeName: '김스태프'});
    const staffApi = client([assigned]);
    const staff = await renderWorkspace({api: staffApi, role: 'STAFF', memberId: 9});
    await press(staff.root, '에어컨에서 물이 새요 상세 보기');
    await act(async () => field(staff.root, '메모 / 댓글').props.onChangeText('확인했습니다'));
    await press(staff.root, '메모 저장');
    await press(staff.root, '처리 시작');
    await act(async () => field(staff.root, '처리 결과').props.onChangeText('배수 호스를 교체했습니다'));
    await press(staff.root, '처리완료 · 검토요청');
    expect(staffApi.addIssueComment).toHaveBeenCalledWith('token', 10, 1, '확인했습니다');
    expect(staffApi.transitionIssue).toHaveBeenLastCalledWith('token', 10, 1, {status: 'RESOLVED', processingResult: '배수 호스를 교체했습니다', version: 1});
  });

  it('saves an issue edit with the server-confirmed version', async () => {
    const api = client([issue({version: 3})]);
    const screen = await renderWorkspace({api});

    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '이슈 내용 수정');
    await act(async () => field(screen.root, '내용 수정').props.onChangeText('에어컨 배수구를 청소해 주세요.'));
    await press(screen.root, '수정 저장');

    expect(api.updateIssue).toHaveBeenCalledWith('token', 10, 1, {
      title: '에어컨 배수구를 청소해 주세요.',
      content: '에어컨 배수구를 청소해 주세요.',
      issueType: 'FAILURE',
      location: '홀',
      priority: 'NORMAL',
      version: 3,
    });
    expect(byText(screen.root, '이슈 내용을 수정했습니다.')).toBeTruthy();
  });

  it('does not show a success message when the server rejects an issue edit', async () => {
    const api = client([issue({version: 3})]);
    vi.mocked(api.updateIssue).mockRejectedValueOnce(new ApiEnvelopeError(500, '이슈 수정에 실패했습니다.'));
    const screen = await renderWorkspace({api});

    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '이슈 내용 수정');
    await act(async () => field(screen.root, '내용 수정').props.onChangeText('에어컨 배수구를 청소해 주세요.'));
    await press(screen.root, '수정 저장');

    expect(byText(screen.root, '이슈 수정에 실패했습니다.')).toBeTruthy();
    expect(screen.root.findAll(node => node.type === Text && node.children.join('') === '이슈 내용을 수정했습니다.')).toHaveLength(0);
  });

  it('does not create a local-only attachment when the server upload fails', async () => {
    const api = client([issue({version: 3})]);
    vi.mocked(api.addIssueAttachments).mockRejectedValueOnce(new ApiEnvelopeError(404, '사진 추가 기능을 찾을 수 없습니다.'));
    const screen = await renderWorkspace({api});

    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '사진 추가');

    expect(byText(screen.root, '사진 추가 기능을 찾을 수 없습니다.')).toBeTruthy();
    expect(api.addIssueAttachments).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['permission denied', async () => ({granted: false, images: []}), '사진 접근 권한이 필요합니다.'],
    ['sixth photo', async () => ({granted: true, images: [photo('1.png'), photo('2.png'), photo('3.png'), photo('4.png'), photo('5.png'), photo('6.png')]}), '사진은 최대 5장까지 첨부할 수 있습니다.'],
    ['oversize photo', async () => ({granted: true, images: [photo('large.png', 5 * 1024 * 1024 + 1)]}), '사진 한 장은 5MB 이하여야 합니다.'],
  ])('shows a recoverable picker error for %s', async (_name, pickImages, message) => {
    const screen = await renderWorkspace({pickImages});
    await press(screen.root, '이슈 등록');
    await press(screen.root, '현장 사진 추가');
    expect(byText(screen.root, message)).toBeTruthy();
    expect(byRole(screen.root, 'button', '현장 사진 추가')).toBeTruthy();
  });

  it('keeps form data and exposes retry after offline and 413 registration failures', async () => {
    const api = client();
    vi.mocked(api.createIssue)
        .mockRejectedValueOnce(new NetworkUnavailableError(new TypeError('offline')))
        .mockRejectedValueOnce(new ApiEnvelopeError(413, 'too large'))
        .mockResolvedValueOnce(issue());
    const screen = await renderWorkspace({api});
    await press(screen.root, '이슈 등록');
    await press(screen.root, '고장 선택');
    await act(async () => field(screen.root, '상세 내용').props.onChangeText('에어컨에서 물이 새요'));
    await press(screen.root, '현장 사진 추가');
    await press(screen.root, '이슈 등록하기');
    expect(byText(screen.root, '네트워크에 연결할 수 없습니다. 다시 시도해 주세요.')).toBeTruthy();
    await press(screen.root, '다시 시도');
    expect(byText(screen.root, '사진 용량이 너무 큽니다. 5MB 이하 사진으로 다시 시도해 주세요.')).toBeTruthy();
    await press(screen.root, '다시 시도');
    expect(api.createIssue).toHaveBeenCalledTimes(3);
  });

  it('hides OWNER assignment and preset management from STAFF', async () => {
    const screen = await renderWorkspace({api: client([issue()]), role: 'STAFF', memberId: 9});
    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    expect(screen.root.findAll(node => node.props?.accessibilityLabel === '김스태프 선택')).toHaveLength(0);
    expect(screen.root.findAll(node => node.props?.accessibilityLabel === '빠른 등록 관리')).toHaveLength(0);
  });

  it('renders the five quick-preset rows and carries a selected row into the next registration step', async () => {
    const screen = await renderWorkspace({api: client()});

    await press(screen.root, '이슈 필터');
    await press(screen.root, '빠른 등록 관리');
    for (const label of ['기기 고장', '제품 파손', '품질 문제', '매장 점검', '기타 이슈']) {
      expect(byRole(screen.root, 'button', `${label} 선택`)).toBeTruthy();
    }
    expect(byRole(screen.root, 'button', '버튼 추가')).toBeTruthy();
    await press(screen.root, '기기 고장 선택');
    await press(screen.root, '다음');

    expect(byRole(screen.root, 'button', '고장 선택').props.accessibilityState).toEqual({selected: true});
  });

  it('lets an OWNER create, edit, delete, and use a quick preset through visible controls', async () => {
    const api = client();
    const existing = preset();
    vi.mocked(api.getIssuePresets).mockResolvedValue([existing]);
    vi.mocked(api.createIssuePreset).mockResolvedValue(preset({presetId: 8, name: '새 점검', content: '새 점검 내용을 등록합니다.', issueType: 'QUALITY'}));
    vi.mocked(api.updateIssuePreset).mockResolvedValue(preset({name: '냉장고 재점검', content: '냉장고 문과 온도를 다시 점검해 주세요.'}));
    const screen = await renderWorkspace({api});

    await press(screen.root, '이슈 필터');
    await press(screen.root, '빠른 등록 관리');
    await press(screen.root, '버튼 추가');
    await act(async () => field(screen.root, '버튼 이름').props.onChangeText('새 점검'));
    await act(async () => field(screen.root, '기본 내용').props.onChangeText('새 점검 내용을 등록합니다.'));
    await press(screen.root, '품질 프리셋 유형');
    await press(screen.root, '버튼 저장');
    expect(api.createIssuePreset).toHaveBeenCalledWith('token', 10, {name: '새 점검', title: '새 점검 내용을 등록합니다.', content: '새 점검 내용을 등록합니다.', issueType: 'QUALITY', location: null});

    await press(screen.root, '냉장고 점검 수정');
    await act(async () => field(screen.root, '버튼 이름').props.onChangeText('냉장고 재점검'));
    await act(async () => field(screen.root, '기본 내용').props.onChangeText('냉장고 문과 온도를 다시 점검해 주세요.'));
    await press(screen.root, '버튼 수정 저장');
    expect(api.updateIssuePreset).toHaveBeenCalledWith('token', 10, 7, {name: '냉장고 재점검', title: '냉장고 문과 온도를 다시 점검해 주세요.', content: '냉장고 문과 온도를 다시 점검해 주세요.', issueType: 'INSPECTION', location: null});

    await press(screen.root, '냉장고 재점검 삭제');
    expect(api.deleteIssuePreset).toHaveBeenCalledWith('token', 10, 7);
    await press(screen.root, '새 점검 사용');
    expect(field(screen.root, '상세 내용').props.value).toBe('새 점검 내용을 등록합니다.');
    expect(byRole(screen.root, 'button', '품질 선택').props.accessibilityState).toEqual({selected: true});
  });

  it('lets an OWNER create a category, filter the list by it, and assign it to an issue', async () => {
    const target = issue();
    const api = client([target]);
    vi.mocked(api.createIssueCategory).mockResolvedValue({categoryId: 5, name: '주방'});
    vi.mocked(api.linkCategory).mockResolvedValue(issue({categoryId: 5, categoryName: '주방', version: 1}));
    const screen = await renderWorkspace({api});

    await press(screen.root, '이슈 필터');
    await press(screen.root, '카테고리 관리');
    await act(async () => field(screen.root, '새 카테고리 이름').props.onChangeText('주방'));
    await press(screen.root, '카테고리 추가');
    expect(api.createIssueCategory).toHaveBeenCalledWith('token', 10, {name: '주방'});
    await press(screen.root, '닫기');

    await press(screen.root, '주방 카테고리만 보기');
    expect(byText(screen.root, '조건에 맞는 이슈가 없습니다.')).toBeTruthy();
    await press(screen.root, '전체 카테고리 보기');

    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '태그 변경');
    await press(screen.root, '주방');
    expect(api.linkCategory).toHaveBeenCalledWith('token', 10, target.issueId, 5, target.version);
    expect(byText(screen.root, '주방')).toBeTruthy();
  });

  it('does not invent a category when the server rejects the save', async () => {
    const api = client([issue()]);
    vi.mocked(api.createIssueCategory).mockRejectedValue(new ApiEnvelopeError(403, '사장 권한이 필요합니다.'));
    const screen = await renderWorkspace({api});
    await press(screen.root, '이슈 필터');
    await press(screen.root, '카테고리 관리');
    await act(async () => field(screen.root, '새 카테고리 이름').props.onChangeText('저장 실패 분류'));
    await press(screen.root, '카테고리 추가');
    expect(screen.root.findAll(node => node.props?.accessibilityLabel === '저장 실패 분류 삭제')).toHaveLength(0);
    expect(byText(screen.root, '이 작업을 수행할 권한이 없습니다.')).toBeTruthy();
  });

  it('lets an OWNER close and reopen a resolved issue after refreshing a stale version', async () => {
    const resolved = issue({status: 'RESOLVED', version: 3});
    const refreshed = issue({status: 'RESOLVED', version: 4});
    const closed = issue({status: 'CLOSED', version: 5});
    const reopened = issue({status: 'OPEN', version: 6});
    const api = client([resolved]);
    vi.mocked(api.getIssue).mockResolvedValueOnce(resolved).mockResolvedValueOnce(refreshed);
    vi.mocked(api.transitionIssue)
        .mockRejectedValueOnce(new ApiEnvelopeError(409, 'stale'))
        .mockResolvedValueOnce(closed)
        .mockResolvedValueOnce(reopened);
    const screen = await renderWorkspace({api});

    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '해결완료 처리');
    expect(byText(screen.root, '다른 사용자의 변경 내용을 반영했습니다. 다시 시도해 주세요.')).toBeTruthy();
    await press(screen.root, '해결완료 처리');
    expect(api.transitionIssue).toHaveBeenLastCalledWith('token', 10, 1, {status: 'CLOSED', processingResult: undefined, version: 4});
    await press(screen.root, '다시 열기');
    expect(api.transitionIssue).toHaveBeenLastCalledWith('token', 10, 1, {status: 'OPEN', processingResult: undefined, version: 5});
  });

  it('refreshes stale detail on 409 and allows the next valid mutation', async () => {
    const stale = issue({version: 2});
    const fresh = issue({version: 3});
    const api = client([stale]);
    vi.mocked(api.assignIssue)
        .mockRejectedValueOnce(new ApiEnvelopeError(409, 'stale'))
        .mockResolvedValueOnce(issue({assigneeId: 9, assigneeName: '김스태프', version: 4}));
    vi.mocked(api.getIssue).mockResolvedValue(fresh);
    const screen = await renderWorkspace({api});
    await press(screen.root, '에어컨에서 물이 새요 상세 보기');
    await press(screen.root, '담당자 지정');
    await press(screen.root, '김스태프 선택');
    await press(screen.root, '지정하고 알림 보내기');
    expect(byText(screen.root, '다른 사용자의 변경 내용을 반영했습니다. 다시 시도해 주세요.')).toBeTruthy();
    await press(screen.root, '담당자 지정');
    await press(screen.root, '김스태프 선택');
    await press(screen.root, '지정하고 알림 보내기');
    expect(api.assignIssue).toHaveBeenLastCalledWith('token', 10, 1, 9, 3);
  });

  it.each([
    ['empty', client(), '등록된 이슈가 없습니다.'],
    ['error', {...client(), getIssueRecords: vi.fn(async () => { throw new NetworkUnavailableError(new TypeError('offline')); })}, '이슈를 불러오지 못했습니다.'],
  ])('renders the %s list state with recovery', async (_name, api, message) => {
    const screen = await renderWorkspace({api});
    expect(byText(screen.root, message)).toBeTruthy();
  });

  it('keeps the shell visible while the issue list is loading', async () => {
    const api = client();
    vi.mocked(api.getIssueRecords).mockImplementation(() => new Promise(() => undefined));
    const screen = await renderWorkspace({api});
    expect(byText(screen.root, '이슈 관리')).toBeTruthy();
    expect(byText(screen.root, '이슈를 불러오는 중입니다.')).toBeTruthy();
  });

  it('leaves the primary tab bar to the application shell', async () => {
    const screen = await renderWorkspace();

    expect(screen.root.findAll(node => node.props?.accessibilityLabel === '주요 메뉴')).toHaveLength(0);
  });

  it('narrows the status tab counts to what the search actually matches', async () => {
    const api = client([
      issue({issueId: 1, title: '냉장고 소음', status: 'OPEN'}),
      issue({issueId: 2, title: '의자 다리 흔들림', status: 'RESOLVED'}),
      issue({issueId: 3, title: '에어컨 필터', status: 'RESOLVED'}),
    ]);
    const screen = await renderWorkspace({api});
    expect(byRole(screen.root, 'tab', '전체 3')).toBeTruthy();
    expect(byRole(screen.root, 'tab', '완료 2')).toBeTruthy();

    await act(async () => field(screen.root, '이슈 검색').props.onChangeText('냉장고'));

    expect(byRole(screen.root, 'tab', '전체 1')).toBeTruthy();
    expect(byRole(screen.root, 'tab', '완료 0')).toBeTruthy();
  });
});
