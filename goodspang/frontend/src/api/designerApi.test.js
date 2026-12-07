import apiClient from './client';
import { getDesignerDetail } from './designerApi';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./client', () => ({
    default: {
        get: vi.fn(),
    },
    API_BASE_URL: '/api',
}));

describe('getDesignerDetail image URLs', () => {
    it('does not duplicate the API prefix on upload URLs', async () => {
        apiClient.get.mockResolvedValue({
            data: {
                data: {
                    profileImageUrl: '/api/uploads/profile/avatar.png',
                    designs: [{
                        previewImageUrl: '/api/uploads/design/preview.png',
                        thumbnailUrl: '/uploads/design/thumb.png',
                    }],
                },
            },
        });

        const result = await getDesignerDetail(2);

        expect(result.data.profileImageUrl).toBe('/api/uploads/profile/avatar.png');
        expect(result.data.designs[0].previewImageUrl).toBe('/api/uploads/design/preview.png');
        expect(result.data.designs[0].thumbnailUrl).toBe('/api/uploads/design/thumb.png');
    });
});
