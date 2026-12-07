import apiClient from './client';

export const getMyBlocks = async (page = 0) => (await apiClient.get('/interactions/blocks/mine', { params: { page } })).data;
export const blockMember = async (id) => (await apiClient.put(`/interactions/blocks/${id}`)).data;
export const unblockMember = async (id) => (await apiClient.delete(`/interactions/blocks/${id}`)).data;

export const getMyFollows = async () => (await apiClient.get('/interactions/follows/mine')).data;
export const toggleFollow = async (followingMemberId) => (await apiClient.post('/interactions/follows/toggle', { followingMemberId })).data;
export const getMyConnections = async (type = 'following', page = 0) => (
    await apiClient.get('/interactions/follows/connections', { params: { type, page, size: 20 } })
).data;

export const toggleProductLike = async (productId) => {
    const response = await apiClient.post('/interactions/product-likes/toggle', { productId });
    return response.data;
};

export const getMyProductLikes = async () => {
    const response = await apiClient.get('/interactions/product-likes/mine');
    return response.data;
};

export const getProductReviews = async (productId) => {
    const response = await apiClient.get(`/interactions/products/${productId}/reviews`);
    return response.data;
};

export const getMyReviewedOrderItemIds = async () => {
    const response = await apiClient.get('/interactions/reviews/mine');
    return response.data;
};

export const createProductReview = async (payload) => {
    const response = await apiClient.post('/interactions/reviews', payload);
    return response.data;
};
