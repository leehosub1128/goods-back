import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import GoodsDetailPage from './GoodsDetailPage.jsx';
import { readDemoCart } from '../utils/demoCart';
import { getProduct } from '../api/productApi';
import { addCartItem } from '../api/cartApi';
import { getMyProductLikes, toggleProductLike } from '../api/interactionApi';

vi.mock('../api/cartApi', () => ({ addCartItem: vi.fn() }));
vi.mock('../api/productApi', () => ({ getProduct: vi.fn(), getProductQnas: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../api/interactionApi', () => ({
    getMyProductLikes: vi.fn(), toggleProductLike: vi.fn(),
    getProductReviews: vi.fn().mockResolvedValue({ data: { reviews: [] } }),
}));
vi.mock('../utils/auth', () => {
    const member = { memberId: 5 };
    return {
    getStoredUser: () => member,
    subscribeAuth: () => () => {},
    isAuthenticated: () => true,
    saveLoginRedirect: vi.fn(),
}; });

const product = {
    productId: 7,
    name: '커스텀 티셔츠',
    salePrice: 15000,
    status: 'SALE',
    description: '설명',
    thumbnailUrl: '/shirt.jpg',
    images: [],
    likeCount: 3,
};

const renderPage = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/goods/7']}>
            <Routes><Route path="/goods/:goodsId" element={<GoodsDetailPage />} /><Route path="/cart" element={<h1>장바구니</h1>} /></Routes>
        </MemoryRouter>
    </QueryClientProvider>
);

describe('GoodsDetailPage like button', () => {
    beforeEach(() => {
        vi.clearAllMocks(); localStorage.clear();
        vi.spyOn(window, 'alert').mockImplementation(() => {});
        getProduct.mockResolvedValue({ data: product });
        getMyProductLikes.mockResolvedValue({ data: [] });
    });

    test('switches the photographic phone body without replacing the print and saves the selected model', async () => {
        const src = '/images/studio-shots/tideline-1.jpg';
        const user = userEvent.setup();
        getProduct.mockResolvedValue({ data: { ...product, name: '썰물의 세 줄 하드 케이스', thumbnailUrl: src } });
        renderPage();
        const picker = await screen.findByRole('combobox', { name: '케이스 기종' });
        expect(screen.getByRole('img', { name: /iPhone 15 Pro Max 착용/ })).toBeVisible();
        expect(picker).toHaveValue('');
        await user.click(screen.getByRole('button', { name: '장바구니 담기' }));
        expect(addCartItem).not.toHaveBeenCalled();
        for (const [id, name] of [['iphone-16','iPhone 16'],['galaxy-s24-ultra','Galaxy S24 Ultra']]) {
            await user.selectOptions(picker, id);
            const shot = screen.getByRole('img', { name: new RegExp(name + ' 착용') });
            expect(shot.querySelector('image')).toHaveAttribute('href', '/images/case-models/'+id+'.jpg');
            expect(shot.querySelector('g[mask] svg image')).toHaveAttribute('href', src + '?release=a7142e9');
            expect(shot.querySelector('g[transform] svg')).toHaveAttribute('viewBox', '30 31 40 1');
        }
        await user.click(screen.getByRole('button', { name: '장바구니 담기' }));
        expect(readDemoCart(5).at(-1)).toMatchObject({productId:7,model:'galaxy-s24-ultra'});
        await user.click(screen.getByRole('button', { name: '원본 사진 보기' }));
        expect(screen.getByRole('region', {name:'상품 이미지'})).toBeVisible();
        await user.selectOptions(picker, 'galaxy-s24-plus');
        expect(screen.getByRole('img', { name: /Galaxy S24\+ 착용/ })).toBeVisible();
        await user.click(screen.getByRole('button', { name: '장바구니 담기' }));
        expect(readDemoCart(5).at(-1).model).toBe('galaxy-s24-plus');
    });

    test('updates the like count immediately and rolls it back when the request fails', async () => {
        let rejectToggle;
        toggleProductLike.mockReturnValue(new Promise((_, reject) => { rejectToggle = reject; }));
        const user = userEvent.setup();

        renderPage();

        const likeButton = await screen.findByRole('button', { name: '커스텀 티셔츠 찜 추가' });
        expect(likeButton).toHaveTextContent('3');

        await user.click(likeButton);
        expect(likeButton).toHaveAttribute('aria-pressed', 'true');
        expect(likeButton).toHaveTextContent('4');

        rejectToggle({ customMessage: '실패' });

        await waitFor(() => {
            expect(likeButton).toHaveAttribute('aria-pressed', 'false');
            expect(likeButton).toHaveTextContent('3');
        });
    });

    test('disables purchase and quantity controls when the server marks a product sold out', async () => {
        getProduct.mockResolvedValue({ data: { ...product, status: 'SOLD_OUT' } });
        renderPage();
        expect(await screen.findByRole('button', { name: '품절' })).toBeDisabled();
        expect(screen.getByRole('button', { name: '바로 구매' })).toBeDisabled();
        expect(screen.getByRole('button', { name: '+' })).toBeDisabled();
        expect(addCartItem).not.toHaveBeenCalled();
    });

    test('keeps the product open when adding to the cart fails with a storage error', async () => {
        const storage=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('storage unavailable');});
        renderPage();
        await userEvent.click(await screen.findByRole('button', { name: '장바구니 담기' }));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('장바구니에 담지 못했습니다.'));
        expect(screen.getByRole('heading', { name: product.name })).toBeInTheDocument();
        storage.mockRestore();
    });

    test.each(['커스텀 티셔츠', '커스텀 후드', '커스텀 키링'])('shows product photos without the mannequin: %s', async name => {
        getProduct.mockResolvedValue({ data: { ...product, name } });
        renderPage();
        expect(await screen.findByRole('heading', { name })).toBeVisible();
        expect(screen.queryByRole('region', { name: '상의 3D 형태 미리보기' })).not.toBeInTheDocument();
    });

    test.each([['SOLD_OUT','#출시예정'], ['SALE','#시연상품']])('adds a %s showcase case to the demo cart without a real cart request', async (status, tag) => {
        localStorage.clear();
        getProduct.mockResolvedValue({ data: { ...product, status,
            hashtags: '#쇼케이스 ' + tag, thumbnailUrl: '/images/studio-shots/tideline-1.jpg' } });
        renderPage();
        const add = await screen.findByRole('button', { name: '장바구니 담기' });
        await userEvent.click(add);
        expect(screen.getByText('케이스 기종을 선택해 주세요.')).toBeVisible();
        await userEvent.selectOptions(screen.getByRole('combobox', { name: '케이스 기종' }), 'iphone-16');
        await userEvent.click(add);
        expect(readDemoCart(5)).toMatchObject([{ model: 'iphone-16', quantity: 1 }]);
        expect(await screen.findByRole('heading', { name: '장바구니' })).toBeVisible();
        expect(addCartItem).not.toHaveBeenCalled();
    });

    test('keeps image navigation limited to product photos', async () => {
        const user = userEvent.setup();
        getProduct.mockResolvedValue({ data: { ...product, images: [{ imageUrl: '/shirt-back.jpg' }] } });
        renderPage();

        const gallery = await screen.findByRole('region', { name: '상품 이미지' });
        expect(screen.getByText('1 / 2')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: '다음 미리보기' }));
        expect(screen.getByText('2 / 2')).toBeInTheDocument();
        Object.defineProperty(gallery, 'clientWidth', { configurable: true, value: 400 });
        Object.defineProperty(gallery, 'scrollLeft', { configurable: true, value: 0 });
        fireEvent.scroll(gallery);
        expect(screen.getByText('1 / 2')).toBeInTheDocument();
        expect(screen.queryByText('착용 형태 미리보기')).not.toBeInTheDocument();
    });
});
