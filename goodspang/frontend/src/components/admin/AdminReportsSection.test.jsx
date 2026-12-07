import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { getReports, processReport } from '../../api/communityApi';
import AdminReportsSection from './AdminReportsSection';
vi.mock('../../api/communityApi', () => ({ getReports: vi.fn(), processReport: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
const setup = (canModerate = true, overrides = {}) => {
    getReports.mockResolvedValue({ data: { content: [{ id: 1, status: 'OPEN', version: 2, targetType: 'DESIGNER', targetId: '7',
        ownerId: 7, ownerNickname: '디자이너', ownerStatus: 'ACTIVE', canModerate, reason: 'INAPPROPRIATE', detail: '이미지 확인 요청', ...overrides }], last: true } });
    render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <AdminReportsSection />
    </QueryClientProvider></MemoryRouter>);
};
it('shows report reason and confirms account sanctions with version and note', async () => {
    processReport.mockResolvedValue({}); setup(); const user = userEvent.setup();
    expect(await screen.findByText('사유: 부적절한 콘텐츠')).toBeInTheDocument();
    await user.type(screen.getByLabelText('처리 메모'), '검토 결과 위반');
    await user.selectOptions(screen.getByLabelText('계정 조치'), 'SUSPEND');
    expect(screen.getByLabelText('처리 상태')).toHaveValue('RESOLVED');
    await user.click(screen.getByRole('button', { name: '상태 저장' }));
    expect(processReport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '조치 확정' }));
    await waitFor(() => expect(processReport.mock.calls[0][0]).toEqual({ id: 1, status: 'RESOLVED', note: '검토 결과 위반', version: 2, action: 'SUSPEND' }));
});
it('does not offer account sanctions for protected accounts', async () => {
    setup(false); await screen.findByLabelText('계정 조치');
    expect(screen.queryByRole('option', { name: '계정 정지' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '계정 삭제 (강제 탈퇴)' })).not.toBeInTheDocument();
});
it('renders captured evidence as text without creating HTML or fetching evidence URLs', async () => {
    const evidenceSnapshot = '{"bio":"<img src=x onerror=alert(1)><script>alert(1)</script>","previewImageUrl":"javascript:alert(1)"}';
    setup(true, { evidenceSnapshot });
    const evidence = await screen.findByText(evidenceSnapshot);
    expect(evidence.tagName).toBe('PRE');
    expect(evidence.querySelector('img, script, a, iframe')).toBeNull();
    expect(evidence).toHaveTextContent(evidenceSnapshot);
});
it('explains missing legacy evidence and offers no sanctions when ownership is unknown', async () => {
    setup(false, { evidenceSnapshot: null, ownerId: null, ownerNickname: null, ownerStatus: null });
    expect(await screen.findByText(/신고 당시 저장된 증거가 없습니다/)).toBeInTheDocument();
    expect(screen.getByLabelText('계정 조치').options).toHaveLength(1);
    expect(screen.queryByRole('link', { name: '디자이너 스토어 확인' })).not.toBeInTheDocument();
});
