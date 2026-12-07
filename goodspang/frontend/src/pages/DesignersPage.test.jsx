import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import DesignersPage from './DesignersPage.jsx';
import { getDesigners } from '../api/designerApi';
import { getMyFollows, toggleFollow } from '../api/interactionApi';
import { saveAuthSession } from '../utils/auth';

vi.mock('../api/designerApi', () => ({ getDesigners: vi.fn() }));
vi.mock('../api/interactionApi', () => ({ getMyFollows: vi.fn(), toggleFollow: vi.fn() }));
function Location() { return <output aria-label="경로">{useLocation().pathname}</output>; }

test('follow button on a designer card toggles without opening the store', async () => {
    saveAuthSession({ member: { memberId: 1 } });
    getDesigners.mockResolvedValue({ data: [{ memberId: 2, nickname: '굿즈 작가', followerCount: 4,
        featuredDesign: { aiDesignId: 'popular', thumbnailUrl: '/popular.png' }, featuredDesignLikeCount: 9 }] });
    let followed = false;
    getMyFollows.mockImplementation(async () => ({ data: followed ? [2] : [] }));
    toggleFollow.mockImplementation(async () => { followed = true; return { data: { active: true } }; });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/designers']}><DesignersPage /><Location /></MemoryRouter>
    </QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole('button', { name: '굿즈 작가 팔로우' })).toBeEnabled());
    expect(screen.getByText('팔로워 많은 순')).toBeVisible();
    expect(screen.getByText('좋아요 9개')).toBeVisible();
    expect(screen.getByAltText('굿즈 작가의 인기 디자인')).toHaveAttribute('src', '/popular.png');
    expect(screen.getByRole('button', { name: '굿즈 작가 팔로우' }).closest('a')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '굿즈 작가 팔로우' }));
    expect(await screen.findByRole('button', { name: '굿즈 작가 팔로우 취소' })).toBeInTheDocument();
    expect(screen.getByLabelText('경로')).toHaveTextContent('/designers');
});
