import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createReport } from '../../api/communityApi';
import { clearAuthSession, saveAuthSession } from '../../utils/auth';
import ReportButton from './ReportButton';
vi.mock('../../api/communityApi', () => ({ createReport: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); saveAuthSession({ member: { memberId: 5 } }); });
afterEach(() => act(() => clearAuthSession()));
const setup = (ownerId = 6) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <ReportButton targetType="DESIGN" targetId="design-7" ownerId={ownerId} />
</QueryClientProvider>);
it('submits a bounded report with the selected target and reason', async () => {
    createReport.mockResolvedValue({ data: 1 }); setup(); const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '콘텐츠 신고' }));
    await user.selectOptions(screen.getByLabelText('신고 사유'), 'COPYRIGHT');
    await user.type(screen.getByLabelText('상세 내용'), '원저작물 확인 요청');
    await user.click(screen.getByRole('button', { name: '신고 접수' }));
    expect(await screen.findByRole('status')).toHaveTextContent('접수되었습니다');
    expect(createReport.mock.calls[0][0]).toEqual({ targetType: 'DESIGN', targetId: 'design-7', reason: 'COPYRIGHT', detail: '원저작물 확인 요청' });
});
it('hides reporting for own content', () => { setup(5); expect(screen.queryByRole('button', { name: '콘텐츠 신고' })).not.toBeInTheDocument(); });
it('keeps the popup open when dragging outside and supports explicit close', async () => {
    setup(); const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '콘텐츠 신고' }));
    fireEvent.mouseDown(screen.getByLabelText('상세 내용'));
    fireEvent.mouseUp(document.body);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('keeps server errors visible without claiming success', async () => {
    createReport.mockRejectedValue({ customMessage: '이미 신고한 콘텐츠입니다.' }); setup();
    const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: '콘텐츠 신고' }));
    await user.click(screen.getByRole('button', { name: '신고 접수' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('이미 신고');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
