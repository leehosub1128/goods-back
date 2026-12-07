import apiClient from './client';

export const getCart = async () => {
    const response = await apiClient.get('/cart');
    return response.data;
};

export const addCartItem = async (payload) => {
    const response = await apiClient.post('/cart', payload);
    return response.data;
};

export const updateCartItem = async (cartItemId, payload) => {
    const response = await apiClient.put(`/cart/${cartItemId}`, payload);
    return response.data;
};

export const removeCartItem = async (cartItemId) => {
    const response = await apiClient.delete(`/cart/${cartItemId}`);
    return response.data;
};
