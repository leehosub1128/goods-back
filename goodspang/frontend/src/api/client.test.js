import { AxiosError, isAxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from './client';
import { clearAuthSession } from '../utils/auth';

vi.mock('../utils/auth', () => ({ clearAuthSession: vi.fn() }));

describe('API failure handling', () => {
    beforeEach(() => vi.clearAllMocks());

    async function fail(status, code, data = {}) {
        const error = new AxiosError('request failed', code, {}, null,
            status ? { status, data } : undefined);
        const result = await apiClient.get('/test', {
            adapter: () => Promise.reject(error),
        }).catch((failure) => failure);
        expect(result).toBe(error);
        expect(isAxiosError(result)).toBe(true);
        return result;
    }

    it('bounds normal requests while allowing longer AI requests', () => {
        expect(apiClient.defaults.timeout).toBe(30_000);
    });
    it('explains timeouts without implying the server rolled back the write', async () => {
        const error = await fail(undefined, 'ECONNABORTED');
        expect(error.customMessage).toContain('내역을 먼저 확인');
        expect(clearAuthSession).not.toHaveBeenCalled();
    });
    it.each([[413, '5MB'], [429, '잠시']])('explains HTTP %s from a proxy without JSON', async (status, text) => {
        expect((await fail(status)).customMessage).toContain(text);
    });
    it('preserves the server explanation', async () => {
        expect((await fail(409, undefined, { message: '판매 중지 상품입니다.' })).customMessage)
            .toBe('판매 중지 상품입니다.');
    });
    it('clears an expired session only for HTTP 401', async () => {
        await fail(403);
        expect(clearAuthSession).not.toHaveBeenCalled();
        await fail(401);
        expect(clearAuthSession).toHaveBeenCalledOnce();
    });
});
