import apiClient from './client';
import { resolveImageUrl } from './designApi';

export const generateAiDesignImage = async ({ prompt, width, height, style, seed }) => {
    const response = await apiClient.post('/ai-designs/generate-image', {
        prompt,
        width,
        height,
        style,
        seed,
    }, { timeout: 200_000 });

    return {
        ...response.data,
        data: response.data?.data
            ? {
                  ...response.data.data,
                  rawImageUrl: response.data.data.imageUrl,
                  imageUrl: resolveImageUrl(response.data.data.imageUrl),
              }
            : null,
    };
};
