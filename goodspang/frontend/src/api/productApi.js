import apiClient from './client';
import { resolveImageUrl } from './designApi';
import { blankThumbnail } from '../data/baseProductThumbnails';
import { isRetailImage, retailPhoto } from '../utils/retailStatus';

const resolveProductThumbnail = url => isRetailImage(url) ? retailPhoto(url) : resolveImageUrl(url);

export const getProducts = async (params) => {
    const paged = Number.isInteger(params?.page);
    const response = await apiClient.get(paged ? '/products/page' : '/products', paged ? { params } : undefined);
    return {
        ...response.data,
        pagination: paged ? response.data?.data : null,
        data: (paged ? response.data?.data?.items || [] : response.data?.data || []).map((item) => ({
            ...item,
            thumbnailUrl: resolveProductThumbnail(item.thumbnailUrl) || blankThumbnail(item.name),
        })),
    };
};

export const getProduct = async (productId) => {
    const response = await apiClient.get(`/products/${productId}`);
    const product = response.data?.data;

    return {
        ...response.data,
        data: product
            ? {
                ...product,
                thumbnailUrl: resolveProductThumbnail(product.thumbnailUrl)
                    || resolveImageUrl(product.images?.find(image => image.imageUrl)?.imageUrl)
                    || blankThumbnail(product.name),
                images: (product.images || []).map((image) => ({
                    ...image,
                    imageUrl: resolveImageUrl(image.imageUrl),
                })),
            }
            : product,
    };
};

export const getProductQnas = async (productId) => {
    const response = await apiClient.get(`/products/${productId}/qnas`);
    return response.data;
};

export const createProductQna = async (productId, question) => {
    const response = await apiClient.post(`/products/${productId}/qnas`, { question });
    return response.data;
};
