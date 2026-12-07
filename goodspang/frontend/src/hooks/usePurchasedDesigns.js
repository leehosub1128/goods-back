import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getOrders } from '../api/orderApi';
import { resolveImageUrl } from '../api/designApi';
import { characterDesigns } from '../data/characterDesigns';
import { demoOrdersFromSnapshot, demoOrderStorageSnapshot, subscribeDemoOrders } from '../utils/demoCart';

const paidStatuses = new Set(['PAID', 'PREPARING', 'PRODUCING', 'SHIPPED', 'DELIVERED']);
export const isPaidOrder = order => order?.payment?.paymentStatus === 'PAID' && paidStatuses.has(order.orderStatus);
export const isReusableItem = item => Boolean(item.characterSlug || item.designArtworkUrl || (item.customProductId && item.thumbnailUrl));

export function customizeOrderLink(order) {
    const item = isPaidOrder(order) && order.items?.find(isReusableItem);
    if (!item) return null;
    return item.characterSlug ? '/custom/product?catalog=short-sleeve&character=' + encodeURIComponent(item.characterSlug)
        : '/custom/product?library=purchased';
}

export function purchasedFromOrders(orders) {
    const designs = new Map();
    for (const order of orders || []) {
        if (!isPaidOrder(order)) continue;
        for (const item of order.items || []) {
            if (!isReusableItem(item)) continue;
            const original = characterDesigns.find(art => art.slug === item.characterSlug);
            if (item.characterSlug && !original) continue;
            const id = original?.aiDesignId || (item.customProductId ? 'purchased-custom-' + item.customProductId
                : 'purchased-product-' + item.productId);
            if (!designs.has(id)) designs.set(id, {
                ...original, aiDesignId: id, title: original?.title || item.productNameSnapshot,
                previewImageUrl: original ? resolveImageUrl('/orders/characters/' + original.slug + '/artwork') : item.designArtworkUrl || item.thumbnailUrl,
                designJson: { mode: 'purchased' }, updatedAt: order.orderedAt, sourceLabel: '구매한 디자인', productId: item.productId,
            });
        }
    }
    return [...designs.values()];
}

export function usePurchasedDesigns(memberId) {
    const query = useQuery({ queryKey: ['orders', memberId], queryFn: getOrders, enabled: Boolean(memberId) });
    const subscribe = useCallback(listener => subscribeDemoOrders(memberId, listener), [memberId]);
    const getSnapshot = useCallback(() => demoOrderStorageSnapshot(memberId), [memberId]);
    const demoOrderSnapshot = useSyncExternalStore(subscribe, getSnapshot);
    const designs = useMemo(() => {
        const available = new Map(purchasedFromOrders(memberId ? query.data?.data : []).map(art=>[art.aiDesignId,art]));
        // Simulated receipts grant only public previews; protected originals still require a server-paid order.
        for (const order of demoOrdersFromSnapshot(demoOrderSnapshot)) for (const row of order.items || []) {
            const art = characterDesigns.find(a => a.slug === row.characterSlug || a.aiDesignId === row.productId);
            if (!art && !row.digital) continue;
            const id = art?.aiDesignId || ('preview-product-' + (row.productId ?? row.key));
            if (!art && available.has('purchased-product-' + row.productId)) continue;
            if (!available.has(id) && (art || row.image)) available.set(id,{...art, aiDesignId:id,
                title:art?.title || row.name, previewImageUrl:art?.previewImageUrl || row.image,
                designJson:{mode:'preview'}, updatedAt:order.orderedAt, sourceLabel:'주문한 디자인 미리보기'});
        }
        return [...available.values()];
    }, [memberId, query.data, demoOrderSnapshot]);
    return { designs, query };
}
