import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import FollowButton from './FollowButton';
import { getMyFollows, toggleFollow } from '../../api/interactionApi';
import { clearAuthSession, saveAuthSession } from '../../utils/auth';
vi.mock('../../api/interactionApi', () => ({ getMyFollows: vi.fn(), toggleFollow: vi.fn() }));
function Location() { return <output aria-label="경로">{useLocation().pathname}</output>; }
function setup(memberId = 2) {
    return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><FollowButton memberId={memberId} nickname="가이드" /><Location /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { vi.clearAllMocks(); clearAuthSession(); getMyFollows.mockResolvedValue({ data: [] }); });
test('guest follows redirect to login and never call the mutation', async () => {
    const user = userEvent.setup(); setup();
    await user.click(screen.getByRole('button', { name: '가이드 팔로우' }));
    expect(screen.getByLabelText('경로')).toHaveTextContent('/login');
    expect(toggleFollow).not.toHaveBeenCalled();
});
test('authenticated user follows and unfollows using refreshed server state', async () => {
    const user = userEvent.setup(); saveAuthSession({ member: { memberId: 1 } });
    let followed = false;
    getMyFollows.mockImplementation(async () => ({ data: followed ? [2] : [] }));
    toggleFollow.mockImplementation(async () => { followed = !followed; return { data: { active: followed } }; });
    setup();
    await user.click(await screen.findByRole('button', { name: '가이드 팔로우' }));
    expect(await screen.findByRole('button', { name: '가이드 팔로우 취소' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '가이드 팔로우 취소' }));
    expect(await screen.findByRole('button', { name: '가이드 팔로우' })).toHaveAttribute('aria-pressed', 'false');
});
test('self follow is hidden and mutation failures keep the existing follow state', async () => {
    saveAuthSession({ member: { memberId: 2 } });
    const view = setup(); expect(screen.queryByRole('button')).not.toBeInTheDocument(); view.unmount();
    saveAuthSession({ member: { memberId: 1 } });
    toggleFollow.mockRejectedValue(new Error('offline')); setup();
    await userEvent.click(await screen.findByRole('button', { name: '가이드 팔로우' }));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: '가이드 팔로우' })).toHaveAttribute('aria-pressed', 'false');
});
