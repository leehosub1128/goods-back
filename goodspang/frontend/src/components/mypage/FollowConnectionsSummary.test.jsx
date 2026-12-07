import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import FollowConnectionsSummary from './FollowConnectionsSummary.jsx';
import { getMyConnections, getMyFollows, toggleFollow } from '../../api/interactionApi';
import { saveAuthSession, clearAuthSession } from '../../utils/auth';

vi.mock('../../api/interactionApi', () => ({ getMyConnections: vi.fn(), getMyFollows: vi.fn(), toggleFollow: vi.fn() }));
function setup() {
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><FollowConnectionsSummary memberId={1} /></MemoryRouter>
    </QueryClientProvider>);
}
beforeEach(() => {
    vi.resetAllMocks();
    clearAuthSession();
    saveAuthSession({ member: { memberId: 1 } });
    getMyFollows.mockResolvedValue({ data: [3] });
    getMyConnections.mockImplementation(async (type) => ({ data: {
        followerCount: 1, followingCount: 1,
        members: type === 'followers' ? [{ memberId: 2, nickname: '나의 팬' }] : [{ memberId: 3, nickname: '좋은 디자이너' }],
    } }));
});
test('shows separate follower and following lists and links to the correct full list', async () => {
    setup();
    const followers = within(screen.getByRole('region', { name: '팔로워' }));
    const following = within(screen.getByRole('region', { name: '팔로잉' }));
    expect(await followers.findByRole('link', { name: '나의 팬' })).toHaveAttribute('href', '/designers/2');
    expect(await following.findByRole('link', { name: '좋은 디자이너' })).toHaveAttribute('href', '/designers/3');
    expect(followers.getByRole('link', { name: /전체 보기/ })).toHaveAttribute('href', '/mypage/follows?type=followers');
    expect(following.getByRole('link', { name: /전체 보기/ })).toHaveAttribute('href', '/mypage/follows?type=following');
    expect(await following.findByRole('button', { name: '좋은 디자이너 팔로우 취소' })).toBeEnabled();
});
test('following someone from the summary refreshes connection counts', async () => {
    let followed = false;
    getMyFollows.mockImplementation(async () => ({ data: followed ? [2] : [] }));
    getMyConnections.mockImplementation(async (type) => ({ data: {
        followerCount: 1, followingCount: followed ? 1 : 0,
        members: type === 'followers' || followed ? [{ memberId: 2, nickname: '팬' }] : [],
    } }));
    toggleFollow.mockImplementation(async () => { followed = true; return { data: { active: true } }; });
    setup();
    const followers = within(screen.getByRole('region', { name: '팔로워' }));
    await waitFor(() => expect(followers.getByRole('button', { name: '팬 팔로우' })).toBeEnabled());
    await userEvent.click(followers.getByRole('button', { name: '팬 팔로우' }));
    const following = within(screen.getByRole('region', { name: '팔로잉' }));
    expect(await following.findByRole('link', { name: '팬' })).toBeInTheDocument();
    expect(following.getByRole('heading', { name: '팔로잉 1명' })).toBeInTheDocument();
    expect(toggleFollow).toHaveBeenCalledWith(2);
});
test('shows both empty states instead of hiding the section', async () => {
    getMyConnections.mockResolvedValue({ data: { followerCount: 0, followingCount: 0, members: [] } });
    setup();
    expect(await screen.findByText('아직 나를 팔로우한 사람이 없습니다.')).toBeInTheDocument();
    expect(await screen.findByText('아직 팔로우한 디자이너가 없습니다.')).toBeInTheDocument();
});
test('failed follower requests offer retry without hiding the following list', async () => {
    getMyConnections.mockImplementation(async (type) => {
        if (type === 'followers') throw new Error('offline');
        return { data: { members: [{ memberId: 3, nickname: '디자이너' }], followingCount: 1 } };
    });
    setup();
    expect(await screen.findByRole('alert')).toHaveTextContent('팔로워 목록을 불러오지 못했습니다.');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();
    expect(await screen.findByRole('link', { name: '디자이너' })).toBeInTheDocument();
});
