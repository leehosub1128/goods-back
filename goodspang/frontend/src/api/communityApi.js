import apiClient from './client';

export const createReport = async (body) => (await apiClient.post('/reports', body)).data;
export const getReports = async (page, status) => (await apiClient.get('/admin/reports', { params: { page, status: status || undefined } })).data;
export const processReport = async ({ id, ...body }) => (await apiClient.patch(`/admin/reports/${id}`, body)).data;
export const getMyAnalytics = async (days) => (await apiClient.get('/designer-analytics/my', { params: { days } })).data;
export const trackDesignerEvent = (designerId, type, targetId) => apiClient.post('/designer-analytics/events', {
    designerId: Number(designerId), type, targetId: String(targetId),
}).catch(() => {}); // Analytics must not block navigation or purchases.
