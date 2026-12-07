import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useAuthUser } from './useAuthUser';
import { clearAuthSession, saveAuthSession } from '../utils/auth';
afterEach(() => act(() => clearAuthSession()));
it('reacts to login and logout without a route change', () => {
    const { result } = renderHook(() => useAuthUser());
    act(() => saveAuthSession({ member: { memberId: 7, nickname: '디자이너' } }));
    expect(result.current.memberId).toBe(7);
    act(() => clearAuthSession());
    expect(result.current.memberId).toBe('');
});
