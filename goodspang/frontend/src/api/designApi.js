import apiClient, { API_BASE_URL } from './client';
import { characterDesigns } from '../data/characterDesigns';
import { isStudioPhoto, studioPhotoUrl } from '../data/phonePackshots';

const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
]);

const assertValidImageFile = (file) => {
    if (!file) {
        throw new Error('\uc774\ubbf8\uc9c0 \ud30c\uc77c\uc774 \ud544\uc694\ud569\ub2c8\ub2e4.');
    }

    const mimeType = String(file.type || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        throw new Error('PNG/JPG/WEBP/GIF \ud615\uc2dd\uc758 \uc774\ubbf8\uc9c0 \ud30c\uc77c\ub9cc \uc5c5\ub85c\ub4dc\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.');
    }

    if (file.size > MAX_IMAGE_FILE_SIZE) {
        throw new Error('\uc774\ubbf8\uc9c0 \ud30c\uc77c \ud06c\uae30\ub294 5MB \uc774\ud558\uc5ec\uc57c \ud569\ub2c8\ub2e4.');
    }
};

export const resolveImageUrl = (imageUrl) => {
    if (!imageUrl) {
        return '';
    }
    if (isStudioPhoto(imageUrl)) return studioPhotoUrl(imageUrl);
    if (/^\/images\/retail\/keycap-(daisy|cherry|orbit)\.webp(?:\?release=c02342f)?$/.test(imageUrl)) {
        return imageUrl.split('?')[0] + '?release=c02342f';
    }
    if (characterDesigns.some(item => item.previewImageUrl === imageUrl)) return imageUrl;

    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://') || imageUrl.startsWith('data:')) {
        return imageUrl;
    }

    if (imageUrl.startsWith(`${API_BASE_URL}${API_BASE_URL}/`)) {
        return imageUrl.replace(`${API_BASE_URL}${API_BASE_URL}/`, `${API_BASE_URL}/`);
    }

    if (imageUrl.startsWith(`${API_BASE_URL}/`)) {
        return imageUrl;
    }

    if (imageUrl.startsWith('/')) {
        return `${API_BASE_URL}${imageUrl}`;
    }

    return `${API_BASE_URL}/${imageUrl}`;
};

const normalizeVersion = (version) => ({
    ...version,
    variantName: version?.variantName || '기본 변형',
    previewImageUrl: resolveImageUrl(version?.previewImageUrl),
    thumbnailUrl: resolveImageUrl(version?.thumbnailUrl),
});

const normalizeDocument = (document) => ({
    ...document,
    versions: (document?.versions || []).map(normalizeVersion),
});

export const getDesignDocuments = async (memberId) => {
    const response = await apiClient.get('/designs', {
        params: { memberId },
    });

    return {
        ...response.data,
        data: (response.data?.data || []).map(normalizeDocument),
    };
};

export const getApprovedDesigns = async (page = 0, size = 24) => {
    const response = await apiClient.get('/designs/marketplace', { params: { page, size } });
    const result = response.data?.data;

    return {
        ...response.data,
        pagination: result,
        data: (result?.items || []).map((design) => ({
            ...design,
            previewImageUrl: resolveImageUrl(design.previewImageUrl || design.thumbnailUrl),
            thumbnailUrl: resolveImageUrl(design.thumbnailUrl || design.previewImageUrl),
        })),
    };
};

export const getDesignDocument = async (aiDesignId) => {
    const response = await apiClient.get(`/designs/${aiDesignId}`);

    return {
        ...response.data,
        data: response.data?.data ? normalizeDocument(response.data.data) : null,
    };
};

export const deleteDesignDocument = async (aiDesignId) => {
    const response = await apiClient.delete(`/designs/${aiDesignId}`);

    return {
        ...response.data,
    };
};

export const createDesignDocument = async (payload) => {
    const response = await apiClient.post('/designs', payload);

    return {
        ...response.data,
        data: response.data?.data ? normalizeDocument(response.data.data) : null,
    };
};

export const saveDesignVersion = async (aiDesignId, payload) => {
    const response = await apiClient.post(`/designs/${aiDesignId}/versions`, payload);

    return {
        ...response.data,
        data: response.data?.data ? normalizeVersion(response.data.data) : null,
    };
};

export const getDesignVersions = async (aiDesignId) => {
    const response = await apiClient.get(`/designs/${aiDesignId}/versions`);

    return {
        ...response.data,
        data: (response.data?.data || []).map(normalizeVersion),
    };
};

export const uploadDesignImage = async (file, oldImageUrl = '') => {
    assertValidImageFile(file);

    const formData = new FormData();
    formData.append('file', file);

    if (oldImageUrl) {
        formData.append('oldImageUrl', oldImageUrl);
    }

    const response = await apiClient.post('/designs/images/upload', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });

    return {
        ...response.data,
        data: {
            ...response.data?.data,
            imageUrl: resolveImageUrl(response.data?.data?.imageUrl),
        },
    };
};

export const uploadCompletedDesign = async (aiDesignId, file, designJson = '') => {
    assertValidImageFile(file);

    const formData = new FormData();
    formData.append('file', file);

    if (designJson) {
        formData.append('designJson', designJson);
    }

    const response = await apiClient.post(`/designs/${aiDesignId}/completed/upload`, formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });

    return {
        ...response.data,
        data: {
            ...response.data?.data,
            imageUrl: resolveImageUrl(response.data?.data?.imageUrl),
            jsonUrl: resolveImageUrl(response.data?.data?.jsonUrl),
        },
    };
};

export const requestGpuRender = async (aiDesignId, view) => {
    const response = await apiClient.post(`/gpu-render/designs/${aiDesignId}/jobs`, { view });
    return response.data?.data;
};

export const getGpuRender = async (jobId) => {
    const response = await apiClient.get(`/gpu-render/jobs/${jobId}`);
    const job = response.data?.data;
    return job ? { ...job, resultUrl: resolveImageUrl(job.resultUrl) } : null;
};

export const syncCustomProductFromDesign = async (payload) => {
    const response = await apiClient.post('/custom-products/sync-from-design', payload);

    return {
        ...response.data,
    };
};

export const createCustomProductFromDesign = async (payload) => {
    const response = await apiClient.post('/custom-products/from-design', payload);

    return {
        ...response.data,
    };
};

export const getMyCustomProducts = async () => {
    const response = await apiClient.get('/custom-products/my');

    return {
        ...response.data,
        data: (response.data?.data || []).map((item) => ({
            ...item,
            previewImageUrl: resolveImageUrl(item.previewImageUrl),
            finalImageUrl: resolveImageUrl(item.finalImageUrl),
            thumbnailUrl: resolveImageUrl(item.thumbnailUrl),
        })),
    };
};

export const getMyCustomProductInspections = async (customProductId) => {
    const response = await apiClient.get(`/custom-products/${customProductId}/inspections`);
    return response.data;
};

export const getMyCustomProductPricings = async (customProductId) => {
    const response = await apiClient.get(`/custom-products/${customProductId}/pricings`);
    return response.data;
};

export const getMyCustomProductProgresses = async (customProductId) => {
    const response = await apiClient.get(`/custom-products/${customProductId}/progresses`);
    return response.data;
};

export const resubmitCustomProduct = async (customProductId) => {
    const response = await apiClient.post(`/custom-products/${customProductId}/resubmit`);
    return response.data;
};
