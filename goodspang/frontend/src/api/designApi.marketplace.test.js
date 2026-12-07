import apiClient from './client';
import { describe, expect, it, vi } from 'vitest';
import { getApprovedDesigns } from './designApi';

vi.mock('./client', () => ({
    default: { get: vi.fn() },
    API_BASE_URL: '/api',
}));

describe('getApprovedDesigns', () => {
    it('requests a page and normalizes both approved design image paths', async () => {
        apiClient.get.mockResolvedValue({
            data: {
                data: {
                    items: [{
                        aiDesignId: 'approved-1',
                        previewImageUrl: '/api/uploads/design/preview.png',
                        thumbnailUrl: '/uploads/design/thumb.png',
                    }],
                    page: 1,
                    totalPages: 3,
                    totalElements: 51,
                },
            },
        });

        const result = await getApprovedDesigns(1, 24);

        expect(apiClient.get).toHaveBeenCalledWith('/designs/marketplace', { params: { page: 1, size: 24 } });
        expect(result.data[0]).toMatchObject({
            previewImageUrl: '/api/uploads/design/preview.png',
            thumbnailUrl: '/api/uploads/design/thumb.png',
        });
        expect(result.pagination.totalPages).toBe(3);
    });
});
