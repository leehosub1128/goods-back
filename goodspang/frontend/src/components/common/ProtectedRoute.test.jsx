import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import ProtectedRoute from './ProtectedRoute';
import { getMyInfo } from '../../api/memberApi';
import { clearAuthSession, getStoredUser, saveAuthSession, consumeLoginRedirect } from '../../utils/auth';

vi.mock('../../api/memberApi', () => ({ getMyInfo: vi.fn() }));
afterEach(() => { clearAuthSession(); consumeLoginRedirect(); vi.resetAllMocks(); });

const openRoute = (requireAdmin = false) => {
    const router = createMemoryRouter([
        { path: '/private', element: <ProtectedRoute requireAdmin={requireAdmin}><input aria-label="저장 전 작업" defaultValue="" /></ProtectedRoute> },
        { path: '/login', element: <p>일반 로그인 화면</p> },
        { path: '/admin/login', element: <p>관리자 로그인 화면</p> },
    ], { initialEntries: ['/private?version=1#saved-designs'] });
    render(<RouterProvider router={router} />);
    return router;
};

it('keeps the session on a network failure and retries before showing protected content', async () => {
    saveAuthSession({ member: { memberId: 7 } });
    getMyInfo.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: { memberId: 7 } });
    openRoute();
    expect(await screen.findByRole('alert')).toHaveTextContent('연결을 확인');
    expect(getStoredUser().memberId).toBe(7);
    expect(screen.queryByLabelText('저장 전 작업')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByLabelText('저장 전 작업')).toBeInTheDocument();
});

it('redirects an expired session and preserves the requested query string and section', async () => {
    getMyInfo.mockRejectedValue({ response: { status: 401 } });
    openRoute();
    expect(await screen.findByText('일반 로그인 화면')).toBeInTheDocument();
    expect(consumeLoginRedirect()).toBe('/private?version=1#saved-designs');
});

it('denies a normal member access to an admin page without discarding the session', async () => {
    getMyInfo.mockResolvedValue({ data: { memberId: 7, roles: ['USER'] } });
    openRoute(true);
    expect(await screen.findByText('관리자만 접근할 수 있습니다')).toBeInTheDocument();
    expect(screen.queryByLabelText('저장 전 작업')).not.toBeInTheDocument();
    expect(getStoredUser().memberId).toBe(7);
});

it('preserves an unsaved editor when only the version query changes', async () => {
    getMyInfo.mockResolvedValue({ data: { memberId: 7 } });
    const router = openRoute();
    const input = await screen.findByLabelText('저장 전 작업');
    await userEvent.type(input, '작업 내용');
    await act(() => router.navigate('/private?version=2'));
    expect(screen.getByLabelText('저장 전 작업')).toHaveValue('작업 내용');
    expect(getMyInfo).toHaveBeenCalledTimes(1);
});

it('ignores a successful response that arrives after leaving the protected page', async () => {
    let resolve;
    getMyInfo.mockReturnValue(new Promise((done) => { resolve = done; }));
    const router = openRoute();
    await waitFor(() => expect(getMyInfo).toHaveBeenCalledTimes(1));
    await act(() => router.navigate('/login'));
    await act(() => resolve({ data: { memberId: 7 } }));
    expect(getStoredUser().memberId).toBe('');
});
