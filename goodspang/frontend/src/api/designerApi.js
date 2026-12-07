import apiClient from './client';
import { resolveImageUrl } from './designApi';

const normalizeDesignerCard = (designer) => ({
    ...designer,
    profileImageUrl: resolveImageUrl(designer?.profileImageUrl),
    bannerImageUrl: resolveImageUrl(designer?.bannerImageUrl),
    latestDesignThumbnailUrl: resolveImageUrl(designer?.latestDesignThumbnailUrl),
    featuredDesign: designer?.featuredDesign ? {
        ...designer.featuredDesign,
        thumbnailUrl: resolveImageUrl(designer.featuredDesign.thumbnailUrl),
        previewImageUrl: resolveImageUrl(designer.featuredDesign.previewImageUrl),
    } : null,
});

const normalizeDesignerDetail = (designer) => ({
    ...designer,
    profileImageUrl: resolveImageUrl(designer?.profileImageUrl),
    bannerImageUrl: resolveImageUrl(designer?.bannerImageUrl),
    products: (designer?.products || []).map((product) => ({
        ...product,
        thumbnailUrl: resolveImageUrl(product?.thumbnailUrl),
    })),
    designs: (designer?.designs || []).map((design) => ({
        ...design,
        previewImageUrl: resolveImageUrl(design?.previewImageUrl),
        thumbnailUrl: resolveImageUrl(design?.thumbnailUrl),
    })),
});

export const getDesigners = async (params) => {
    const paged = Number.isInteger(params?.page);
    const response = await apiClient.get(paged ? '/designers/page' : '/designers', paged ? { params } : undefined);

    return {
        ...response.data,
        pagination: paged ? response.data?.data : null,
        data: (paged ? response.data?.data?.items || [] : response.data?.data || []).map(normalizeDesignerCard),
    };
};

export const getDesignerDetail = async (memberId) => {
    const response = await apiClient.get(`/designers/${memberId}`);

    return {
        ...response.data,
        data: response.data?.data ? normalizeDesignerDetail(response.data.data) : null,
    };
};
