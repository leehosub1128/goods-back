import { createElement } from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { purchasedFromOrders, customizeOrderLink, usePurchasedDesigns } from './usePurchasedDesigns';
import { artworkCors } from '../utils/artworkCors';
import { resolveImageUrl } from '../api/designApi';
import { addDemoItem, completeDemoOrder, readDemoCart } from '../utils/demoCart';

vi.mock('../api/orderApi', () => ({ getOrders: vi.fn().mockResolvedValue({ data: [] }) }));

const art = { characterSlug: 'surf-penguin' };
const paid = (...items) => ({ orderStatus: 'PAID', payment: { paymentStatus: 'PAID' }, items });

it('keeps one entry per purchased design and excludes ordinary merchandise', () => {
    const seller = { productId: 8, designArtworkUrl: '/design.png' };
    const orders = [paid(art, seller, { productId: 9, thumbnailUrl: '/ordinary-shirt.png' }), paid(art, seller)];
    const designs = purchasedFromOrders(orders);
    expect(designs.map(d => d.previewImageUrl)).toEqual([resolveImageUrl('/orders/characters/surf-penguin/artwork'), '/design.png']);
    expect(artworkCors(designs[0].previewImageUrl)).toBe('use-credentials');
    expect(artworkCors('https://unrelated.example/orders/characters/surf-penguin/artwork')).toBe('anonymous');
    expect(customizeOrderLink(orders[0])).toBe('/custom/product?catalog=short-sleeve&character=surf-penguin');
    expect(customizeOrderLink(paid(seller))).toBe('/custom/product?library=purchased');
});

it.each([['PAYMENT_WAITING', 'READY'], ['PAID', 'REFUNDED'], ['CANCELED', 'PAID'], ['PAID', undefined]])(
    'does not grant use when order=%s and payment=%s', (orderStatus, paymentStatus) => {
        const order = { orderStatus, payment: { paymentStatus }, items: [art] };
        expect(purchasedFromOrders([order])).toEqual([]);
        expect(customizeOrderLink(order)).toBeNull();
    });

it('updates the purchased library when a local design order completes and ignores physical goods', async () => {
    localStorage.clear();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }) => createElement(QueryClientProvider, { client: queryClient }, children);
    const { result, rerender } = renderHook(({ memberId }) => usePurchasedDesigns(memberId), {
        wrapper, initialProps: { memberId: 11 },
    });
    addDemoItem(11, { productId: 'gp-character-book-owl', characterSlug: 'book-owl', name: '책벌레 부엉이', salePrice: 1900 }, '', 1);
    addDemoItem(11, { productId: 88, name: '일반 키링', thumbnailUrl: '/keyring.png', salePrice: 7900 }, '', 1);
    expect(result.current.designs).toEqual([]);
    await act(async () => completeDemoOrder(11, 'demo', readDemoCart(11), '토스 테스트 결제'));
    expect(result.current.designs).toMatchObject([{
        slug: 'book-owl', previewImageUrl: '/images/characters/book-owl.png', designJson: { mode: 'preview' },
    }]);
    rerender({ memberId: 12 });
    expect(result.current.designs).toEqual([]);
});
