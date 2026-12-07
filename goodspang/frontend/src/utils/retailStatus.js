import { isStudioPhoto } from '../data/phonePackshots';

export const isRetailImage = url => /^\/images\/retail\/gp26-[a-z]+-\d{2}\.svg(?:\?v=packshot1)?$/.test(url || '');
export const retailPhoto = url => isRetailImage(url) ? url.split('?')[0] + '?v=packshot1' : url;
export const isUpcoming = p => p?.status === 'SOLD_OUT' && (isRetailImage(p.thumbnailUrl) || isStudioPhoto(p.thumbnailUrl)) && p.hashtags?.split(/\s+/).includes('#출시예정');
export const isDemoSale = p => (p?.status === 'SALE' && p.hashtags?.split(/\s+/).includes('#시연상품')) || isUpcoming(p);
