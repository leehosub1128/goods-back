import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import GoodsListPage from './GoodsListPage.jsx';
import { getProducts } from '../api/productApi';
import { getMyProductLikes, toggleProductLike } from '../api/interactionApi';

vi.mock('../api/designApi', () => ({
    getApprovedDesigns: vi.fn().mockResolvedValue({
        data: [{ aiDesignId: 'approved-1', memberId: 8, designName: '승인된 고양이', thumbnailUrl: '/api/uploads/design/cat.png' }],
        pagination: { page: 0, totalPages: 1 },
    }),
}));

vi.mock('../api/productApi', () => ({
    getProducts: vi.fn(),
    getProduct: vi.fn(),
}));

vi.mock('../api/interactionApi', () => ({
    getMyProductLikes: vi.fn(),
    toggleProductLike: vi.fn(),
}));

vi.mock('../utils/auth', () => {
    const member = { memberId: 5 };
    return {
    getStoredUser: () => member,
    subscribeAuth: () => () => {},
    isAuthenticated: () => true,
    saveLoginRedirect: vi.fn(),
    };
});

vi.mock('../utils/recentProducts', () => ({
    getRecentProductIds: () => [],
}));

const products = [
    { productId: 1, name: '알파 티셔츠', categoryName: '티셔츠', description: '면 소재', likeCount: 2, status: 'SALE' },
    { productId: 2, name: '베타 키링', categoryName: '키링', description: '금속 소재', likeCount: 7, status: 'SOLD_OUT' },
];

const renderPage = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/goods']}>
            <GoodsListPage />
        </MemoryRouter>
    </QueryClientProvider>
);

describe('GoodsListPage discovery controls', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getProducts.mockImplementation(async ({ keyword = '' }) => ({
            data: products.filter((product) => product.name.includes(keyword)),
        }));
        getMyProductLikes.mockResolvedValue({ data: [] });
        toggleProductLike.mockResolvedValue({ data: true });
    });

    test('shows the actual empty shop instead of appending a local catalogue', async () => {
        getProducts.mockResolvedValue({ data: [], pagination: { totalPages: 0, totalElements: 0 } });
        renderPage();
        expect(await screen.findByText('조건에 맞는 판매 상품이 없습니다.')).toBeVisible();
        expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
        expect(getProducts).toHaveBeenCalledTimes(1);
    });

    test('searches products, sorts by likes, and toggles a like', async () => {
        const user = userEvent.setup();
        renderPage();

        expect(await screen.findByText('알파 티셔츠')).toBeInTheDocument();
        expect(screen.getByText('판매 중')).toBeInTheDocument();
        expect(screen.getByText('품절')).toBeInTheDocument();

        await user.type(screen.getByRole('searchbox', { name: '상품 검색' }), '베타');
        await waitFor(() => expect(screen.queryByText('알파 티셔츠')).not.toBeInTheDocument());
        expect(screen.getByText('베타 키링')).toBeInTheDocument();

        await user.clear(screen.getByRole('searchbox', { name: '상품 검색' }));
        await user.selectOptions(screen.getByRole('combobox', { name: '정렬' }), 'popular');

        await waitFor(() => {
            expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
                .toEqual(['베타 키링', '알파 티셔츠']);
        });

        await user.click(screen.getByRole('button', { name: '알파 티셔츠 찜 추가' }));
        expect(toggleProductLike.mock.calls[0][0]).toBe(1);
    });

    test('shows approved designs in the design category and links each card to its designer store', async () => {
        const user = userEvent.setup();
        renderPage();

        await user.click(await screen.findByRole('link', { name: '디자인' }));

        expect(await screen.findByRole('heading', { name: '승인된 디자인' })).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: /디자인 보기$/ })).toHaveLength(22);
        expect(screen.getByRole('link', { name: '우체부 토끼 디자인 보기' })).toHaveAttribute('href',
            '/designs/characters/letter-rabbit');
        const designCard = await screen.findByRole('link', { name: '승인된 고양이 디자이너 스토어 보기' });
        expect(designCard).toHaveAttribute('href', '/designers/8');
        expect(designCard.querySelector('img')).toHaveAttribute('src', '/api/uploads/design/cat.png');
    });
});
