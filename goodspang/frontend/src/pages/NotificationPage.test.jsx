import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import * as api from '../api/notificationApi';
import { saveAuthSession, clearAuthSession } from '../utils/auth';
import NotificationPage from './NotificationPage';
vi.mock('../api/notificationApi', () => ({ getMyNotifications: vi.fn(), markAllNotificationsRead: vi.fn(), markNotificationRead: vi.fn(), getFollowFeed: vi.fn(), markFollowFeedRead: vi.fn() }));
afterEach(() => act(() => clearAuthSession()));
it('marks only the displayed follow snapshot read and shows the empty state after refresh', async () => {
    saveAuthSession({ member: { memberId: 5 } });
    api.getMyNotifications.mockResolvedValue({ data: [] });
    api.getFollowFeed.mockResolvedValueOnce({ data: { checkedAt: '2026-10-08T09:00:00', unreadCount: 2, entries: [{ designerId: 7, nickname: '작가', newDesigns: 1, newProducts: 1 }] } })
        .mockResolvedValue({ data: { checkedAt: '2026-10-08T09:01:00', unreadCount: 0, entries: [] } });
    api.markFollowFeedRead.mockResolvedValue({ data: 'ok' });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NotificationPage /></MemoryRouter></QueryClientProvider>);
    await userEvent.click(await screen.findByRole('button', { name: '표시된 팔로우 소식 읽음' }));
    await waitFor(() => expect(api.markFollowFeedRead.mock.calls[0][0]).toBe('2026-10-08T09:00:00'));
    expect(await screen.findByText('팔로우한 디자이너의 새 소식이 없습니다.')).toBeInTheDocument();
});
