import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Text} from 'react-native';
import {describe, it, expect, vi} from 'vitest';
import {DraftAssistant} from './DraftAssistant';
import {AssistancePanel} from './AssistancePanel';
import {ActionButton} from '../../components/PdfControls';
import {type DraftResult, type HandoverResult, type ReviewResult, assistanceApi} from '../../api/assistanceApi';

vi.mock('../../components/AppIcon', () => ({AppIcon: () => null}));
vi.mock('react-native', () => ({Text: 'Text', View: 'View', Pressable: 'Pressable', Image: 'Image', TextInput: 'TextInput',
  Platform: {OS: 'web'}, StyleSheet: {create: (styles: Record<string, unknown>) => styles}}));
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});
const draft: DraftResult = {mode: 'AI', message: '검토할 초안', data: {title: '냉장고 확인', issueType: 'FAILURE', priority: 'HIGH', questions: ['온도는 몇 도인가요?']}};
const empty: HandoverResult = {mode: 'ORIGINAL', message: '미완료 이슈가 없습니다.', data: {totalOpen: 0, urgent: 0, unassigned: 0, truncated: false, sources: [], notes: []}};
const failureMessages = [
  'AI 서비스 인증에 실패했습니다. 관리자에게 AI 연결 설정을 확인해 달라고 요청해 주세요.',
  'AI 사용 한도가 소진되었습니다. 관리자에게 사용량과 잔여 크레딧을 확인해 달라고 요청해 주세요.',
  'AI 응답 대기 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
].map(message => `${message} 원본을 확인하고 수동으로 계속할 수 있습니다.`);
const source: HandoverResult['data']['sources'][number] = {issueId: 1, title: '냉장고 확인', content: '원본 냉장고 보고',
  issueType: 'FAILURE', status: 'OPEN', priority: 'HIGH', assigneeId: null, assigneeName: null,
  processingResult: null, createdAt: '2026-11-09T09:00:00'};
const button = (r: ReactTestRenderer, label: string) => r.root.findAllByType(ActionButton).find(n => n.props.label === label)!;
const text = (r: ReactTestRenderer) => r.root.findAllByType(Text).map(n => n.props.children).flat().join(' ');
async function expand(r: ReactTestRenderer) {
  await act(async () => r.root.findAll(n => n.props.accessibilityState?.expanded === false && typeof n.props.onPress === 'function')[0].props.onPress());
}

describe('AI assistance review boundary', () => {
  it.each(failureMessages)('shows the draft failure reason and allows a later successful retry: %s', async message => {
    const apply = vi.fn();
    const suggest = vi.fn().mockResolvedValueOnce({mode: 'ORIGINAL', message, data: null}).mockResolvedValueOnce(draft);
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<DraftAssistant content="원본 냉장고 보고" suggest={suggest} onApply={apply} />);});
    await act(async () => button(r, 'AI 보고 정리').props.onPress());
    expect(text(r)).toContain(message);
    expect(button(r, '확인한 유형·긴급도 적용')).toBeUndefined();
    expect(button(r, 'AI 보고 정리').props.disabled).toBe(false);
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
    await act(async () => button(r, 'AI 보고 정리').props.onPress());
    expect(text(r)).not.toContain(message);
    expect(button(r, '확인한 유형·긴급도 적용')).toBeDefined();
    await act(async () => r.unmount());
  });
  it.each(['OWNER', 'STAFF'] as const)('retains original handover records and failure guidance for %s', async role => {
    const fallback: HandoverResult = {mode: 'ORIGINAL', message: failureMessages[2],
      data: {...empty.data, totalOpen: 1, urgent: 1, unassigned: 1, sources: [source]}};
    const api = {...assistanceApi, handover: vi.fn().mockResolvedValue(fallback)};
    const open = vi.fn();
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<AssistancePanel token="test" storeId={1} role={role} api={api} onOpen={open} />);});
    await expand(r);
    await act(async () => button(r, '교대 브리핑 만들기').props.onPress());
    expect(text(r)).toContain(fallback.message);
    expect(text(r)).toContain(source.content);
    expect(text(r)).toContain('원본 기록');
    expect(text(r)).not.toContain('AI 초안 + 원본 기록');
    const link = r.root.findAll(n => n.props.accessibilityLabel === '근거 이슈 1 보기' && typeof n.props.onPress === 'function')[0];
    await act(async () => link.props.onPress());
    expect(open).toHaveBeenCalledWith(1);
    expect(api.handover).toHaveBeenCalledTimes(1);
    await act(async () => r.unmount());
  });
  it('shows usage guidance for owner analysis without offering an approval', async () => {
    const fallback: ReviewResult = {mode: 'ORIGINAL', message: failureMessages[1], data: {
      from: '2026-10-10T09:00:00', to: '2026-11-09T09:00:00', truncated: false, sources: [source], proposals: []}};
    const api = {...assistanceApi, review: vi.fn().mockResolvedValue(fallback)};
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<AssistancePanel token="test" storeId={1} role="OWNER" api={api} onOpen={() => undefined} />);});
    await expand(r);
    await act(async () => button(r, '최근 30일 반복 문제 찾기').props.onPress());
    expect(text(r)).toContain(fallback.message);
    expect(text(r)).toContain('분석 안내');
    expect(button(r, '근거 확인 완료 · 점검표에 반영')).toBeUndefined();
    expect(api.review).toHaveBeenCalledTimes(1);
    await act(async () => r.unmount());
  });
  it('does not apply suggestions until explicitly accepted', async () => {
    const apply = vi.fn(); const suggest = vi.fn().mockResolvedValue(draft);
    let r!: ReactTestRenderer;
    await act(async () => { r = create(<DraftAssistant content="냉장고가 덜 시원해요" suggest={suggest} onApply={apply} />); });
    await act(async () => button(r, 'AI 보고 정리').props.onPress());
    expect(apply).not.toHaveBeenCalled();
    await act(async () => button(r, '확인한 유형·긴급도 적용').props.onPress());
    expect(apply).toHaveBeenCalledWith(draft.data);
    await act(async () => r.unmount());
  });
  it('discards a slow result after the report changes', async () => {
    let resolve!: (value: DraftResult) => void;
    const suggest = vi.fn(() => new Promise<DraftResult>(done => {resolve = done;}));
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<DraftAssistant content="이전 보고" suggest={suggest} onApply={() => undefined} />);});
    await act(async () => button(r, 'AI 보고 정리').props.onPress());
    await act(async () => r.update(<DraftAssistant content="다른 보고" suggest={suggest} onApply={() => undefined} />));
    await act(async () => resolve(draft));
    expect(button(r, '확인한 유형·긴급도 적용')).toBeUndefined();
    await act(async () => r.unmount());
  });
  it('shows original empty state and no approval actions to STAFF', async () => {
    const api = {...assistanceApi, handover: vi.fn().mockResolvedValue(empty)};
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<AssistancePanel token="test" storeId={1} role="STAFF" api={api} onOpen={() => undefined} />);});
    await expand(r);
    expect(button(r, '최근 30일 반복 문제 찾기')).toBeUndefined();
    await act(async () => button(r, '교대 브리핑 만들기').props.onPress());
    expect(text(r)).toContain(empty.message);
    expect(text(r)).not.toContain('AI 초안 + 원본 기록');
    await act(async () => r.unmount());
  });
  it('keeps saved proposals on approval failure and only updates after server success', async () => {
    const proposal = {proposalId: 7, title: '온도 점검', task: '표시 온도 기록', issueIds: [1, 2, 3], count: 3, templateId: null};
    const api = {...assistanceApi, saved: vi.fn().mockResolvedValue([proposal]), approve: vi.fn()
      .mockRejectedValueOnce(new Error('network')).mockResolvedValue({...proposal, templateId: 8})};
    let r!: ReactTestRenderer;
    await act(async () => {r = create(<AssistancePanel token="test" storeId={1} role="OWNER" api={api} onOpen={() => undefined} />);});
    await expand(r);
    await act(async () => button(r, '저장된 점검 제안 보기').props.onPress());
    await act(async () => button(r, '근거 확인 완료 · 점검표에 반영').props.onPress());
    expect(text(r)).toContain('승인 결과를 확인하지 못했습니다.');
    expect(button(r, '근거 확인 완료 · 점검표에 반영')).toBeDefined();
    await act(async () => button(r, '근거 확인 완료 · 점검표에 반영').props.onPress());
    expect(button(r, '근거 확인 완료 · 점검표에 반영')).toBeUndefined();
    expect(text(r)).toContain('8');
    await act(async () => r.unmount());
  });
});
