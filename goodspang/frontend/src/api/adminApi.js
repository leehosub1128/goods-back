import apiClient from './client';
import { resolveImageUrl } from './designApi';

export const createInspection = async (payload) => {
    const response = await apiClient.post('/admin/inspections', payload);
    return response.data;
};

export const createPricing = async (payload) => {
    const response = await apiClient.post('/admin/pricings', payload);
    return response.data;
};

export const createProgress = async (payload) => {
    const response = await apiClient.post('/admin/progresses', payload);
    return response.data;
};

export const getInspectionsByCustomProduct = async (customProductId) => {
    const response = await apiClient.get(`/admin/custom-products/${customProductId}/inspections`);
    return response.data;
};

export const getPricingsByCustomProduct = async (customProductId) => {
    const response = await apiClient.get(`/admin/custom-products/${customProductId}/pricings`);
    return response.data;
};

export const getProgressesByCustomProduct = async (customProductId) => {
    const response = await apiClient.get(`/admin/custom-products/${customProductId}/progresses`);
    return response.data;
};

export const getAdminMembers = async (page) => {
    const response = await apiClient.get(Number.isInteger(page) ? '/admin/members/page' : '/admin/members', Number.isInteger(page) ? { params: { page } } : undefined);
    return Number.isInteger(page) ? { ...response.data, pagination: response.data.data, data: response.data.data?.items || [] } : response.data;
};

export const getAdminCustomProducts = async (status, page) => {
    const paged = Number.isInteger(page);
    const response = await apiClient.get(paged ? '/admin/custom-products/page' : '/admin/custom-products', {
        params: { status: status || undefined, ...(paged ? { page } : {}) },
    });
    return {
        ...response.data,
        pagination: paged ? response.data?.data : null,
        data: (paged ? response.data?.data?.items || [] : response.data?.data || []).map((item) => ({
            ...item,
            finalImageUrl: resolveImageUrl(item.finalImageUrl),
            previewImageUrl: resolveImageUrl(item.previewImageUrl),
            thumbnailUrl: resolveImageUrl(item.thumbnailUrl),
        })),
    };
};

export const getAdminDesigns = async () => {
    const response = await apiClient.get('/admin/designs');
    return response.data;
};

export const updateAdminDesignReviewStatus = async (aiDesignId, reviewStatus) => {
    const response = await apiClient.patch(`/admin/designs/${encodeURIComponent(aiDesignId)}/review`, { reviewStatus });
    return response.data;
};

export const updateAdminMemberRole = async (memberId, roleName) => {
    const response = await apiClient.put(`/admin/members/${memberId}/role`, { roleName });
    return response.data;
};

export const createProductByAdmin = async (payload) => {
    const response = await apiClient.post('/products', payload);
    return response.data;
};

export const approveCustomProductByAdmin = async (customProductId, payload = {}) => {
    const response = await apiClient.post(`/admin/custom-products/${customProductId}/approve`, payload);
    return response.data;
};

export const rejectCustomProductByAdmin = async (customProductId) => {
    const response = await apiClient.post(`/admin/custom-products/${customProductId}/reject`);
    return response.data;
};

export const getAdminOrders = async () => {
    const response = await apiClient.get('/admin/orders');
    return response.data;
};

export const updateAdminOrderStatus = async (orderId, orderStatus) => {
    const response = await apiClient.patch(`/admin/orders/${orderId}/status`, { orderStatus });
    return response.data;
};

export const getAdminQnas = async () => {
    const response = await apiClient.get('/admin/qnas');
    return response.data;
};

export const answerAdminQna = async (qnaId, answer) => {
    const response = await apiClient.patch(`/admin/qnas/${qnaId}/answer`, { answer });
    return response.data;
};
