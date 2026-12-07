import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { blockMember, unblockMember } from '../../api/interactionApi';
import BlockButton from './BlockButton';
vi.mock('../../api/interactionApi', () => ({ blockMember: vi.fn(), unblockMember: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
const setup = (blocked = false) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <BlockButton memberId={7} nickname="디자이너" blocked={blocked} />
</QueryClientProvider>);
it('requires confirmation before blocking and closes after success', async () => {
    blockMember.mockResolvedValue({}); setup(); const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '팔로워 차단' }));
    expect(blockMember).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveTextContent('양쪽 팔로우가 해제');
    await user.click(screen.getByRole('button', { name: '확인' }));
    await waitFor(() => expect(blockMember).toHaveBeenCalledWith(7));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
it('unblocks without restoring follows and leaves failed requests visible', async () => {
    unblockMember.mockRejectedValue({ customMessage: '다시 시도해주세요' }); setup(true); const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '차단 해제' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('자동으로 복구되지');
    await user.click(screen.getByRole('button', { name: '확인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('다시 시도해주세요');
    expect(unblockMember).toHaveBeenCalledWith(7);
});
