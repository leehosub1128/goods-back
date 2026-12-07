import apiClient from './client';
import { resolveImageUrl } from './designApi';

const normalizeOrder = (order) => ({
    ...order,
    items: (order?.items || []).map((item) => ({
        ...item,
        thumbnailUrl: resolveImageUrl(item.thumbnailUrl),
        designArtworkUrl: resolveImageUrl(item.designArtworkUrl),
    })),
});

export const getOrders = async () => {
    const response = await apiClient.get('/orders');
    return {
        ...response.data,
        data: (response.data?.data || []).map(normalizeOrder),
    };
};

export const getOrder = async (orderId) => {
    const response = await apiClient.get(`/orders/${orderId}`);
    return {
        ...response.data,
        data: response.data?.data ? normalizeOrder(response.data.data) : null,
    };
};

export const createOrder = async (payload) => {
    const response = await apiClient.post('/orders', payload);
    return response.data;
};

export const orderCharacter = async slug => (await apiClient.post('/orders/characters/' + encodeURIComponent(slug))).data;

export const confirmPayment = async (orderNumber, payload) => {
    const response = await apiClient.post(`/orders/${orderNumber}/confirm-payment`, payload);
    return { ...response.data, data: response.data?.data ? normalizeOrder(response.data.data) : null };
};

export const cancelOrder = async (orderId) => {
    const response = await apiClient.post(`/orders/${orderId}/cancel`);
    return response.data;
};
