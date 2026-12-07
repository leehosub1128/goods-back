import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import AdminPage from './AdminPage.jsx';

vi.mock('../api/adminApi', () => ({
    approveCustomProductByAdmin: vi.fn(),
    getAdminDesigns: vi.fn().mockResolvedValue({ data: [] }),
    getAdminCustomProducts: vi.fn().mockResolvedValue({
        data: [{ customProductId: 24, productName: '디자인 요청 기본 상품', designName: '테스트 디자인', requestType: 'DESIGN', status: 'INSPECTION_PENDING' }],
        pagination: { page: 0, totalPages: 1 },
    }),
    getAdminMembers: vi.fn().mockResolvedValue({ data: [], pagination: { page: 0, totalPages: 1 } }),
    rejectCustomProductByAdmin: vi.fn(),
    updateAdminDesignReviewStatus: vi.fn().mockResolvedValue({}),
    updateAdminMemberRole: vi.fn(),
}));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../hooks/useModal.jsx', () => ({ useModal: () => ({ alert: vi.fn() }) }));

describe('AdminPage design registration review', () => {
    beforeEach(() => vi.clearAllMocks());

    test('opens the pending design approval controls from a dedicated admin menu', async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter><AdminPage /></MemoryRouter>
            </QueryClientProvider>,
        );

        fireEvent.click(screen.getByRole('button', { name: '디자인 등록 심사' }));

        expect(await screen.findByText('테스트 디자인')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '승인 후 상품 등록' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '반려' })).toBeInTheDocument();
    });

    test('invalidates the cached public goods catalog after accepting a registration', async () => {
        const { approveCustomProductByAdmin } = await import('../api/adminApi');
        approveCustomProductByAdmin.mockResolvedValue({ data: { productId: 25 } });
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
        const catalogKey = ['products', 0, '', null, 'default'];
        queryClient.setQueryData(catalogKey, { data: [] });
        queryClient.setQueryData(['products', 'home'], { data: [] });
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter><AdminPage /></MemoryRouter>
            </QueryClientProvider>,
        );

        fireEvent.click(screen.getByRole('button', { name: '디자인 등록 심사' }));
        fireEvent.click(await screen.findByRole('button', { name: '승인 후 상품 등록' }));

        await waitFor(() => expect(approveCustomProductByAdmin).toHaveBeenCalledWith(24, { hashtags: '' }));
        await waitFor(() => expect(queryClient.getQueryState(catalogKey).isInvalidated).toBe(true));
        expect(queryClient.getQueryState(['products', 'home']).isInvalidated).toBe(true);
    });

    test('blocks repeated approval and rejection clicks while a registration is being accepted', async () => {
        const { approveCustomProductByAdmin, rejectCustomProductByAdmin } = await import('../api/adminApi');
        approveCustomProductByAdmin.mockReturnValue(new Promise(() => {}));
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter><AdminPage /></MemoryRouter>
            </QueryClientProvider>,
        );
        fireEvent.click(screen.getByRole('button', { name: '디자인 등록 심사' }));
        const approve = await screen.findByRole('button', { name: '승인 후 상품 등록' });
        fireEvent.click(approve);
        fireEvent.click(approve);

        expect(approveCustomProductByAdmin).toHaveBeenCalledTimes(1);
        expect(approve).toBeDisabled();
        expect(screen.getByRole('button', { name: '반려' })).toBeDisabled();
        expect(rejectCustomProductByAdmin).not.toHaveBeenCalled();
    });

    test('removes an approved design from pending and shows it in the approved filter', async () => {
        const { getAdminDesigns, updateAdminDesignReviewStatus } = await import('../api/adminApi');
        getAdminDesigns.mockResolvedValueOnce({ data: [{
            aiDesignId: 'design-review-1',
            designName: '검토할 디자인',
            reviewStatus: 'PENDING',
        }] }).mockResolvedValue({ data: [{
            aiDesignId: 'design-review-1',
            designName: '검토할 디자인',
            reviewStatus: 'APPROVED',
        }] });
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter><AdminPage /></MemoryRouter>
            </QueryClientProvider>,
        );

        fireEvent.click(screen.getByRole('button', { name: '디자인 관리' }));
        expect(await screen.findByText('검토할 디자인')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '승인' }));
        await waitFor(() => expect(updateAdminDesignReviewStatus).toHaveBeenCalledWith('design-review-1', 'APPROVED'));
        await waitFor(() => expect(screen.queryByText('검토할 디자인')).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', { name: '승인됨 (1)' }));
        expect(await screen.findByText('검토할 디자인')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '승인' })).not.toBeInTheDocument();
    });

    test('confirms rejection and then removes the design from pending', async () => {
        const { getAdminDesigns, updateAdminDesignReviewStatus } = await import('../api/adminApi');
        getAdminDesigns.mockResolvedValueOnce({ data: [{
            aiDesignId: 'design-review-2',
            designName: '반려할 디자인',
            reviewStatus: 'PENDING',
        }] }).mockResolvedValue({ data: [{
            aiDesignId: 'design-review-2',
            designName: '반려할 디자인',
            reviewStatus: 'REJECTED',
        }] });
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter><AdminPage /></MemoryRouter>
            </QueryClientProvider>,
        );

        fireEvent.click(screen.getByRole('button', { name: '디자인 관리' }));
        expect(await screen.findByText('반려할 디자인')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '반려' }));
        expect(confirm).toHaveBeenCalled();
        await waitFor(() => expect(updateAdminDesignReviewStatus).toHaveBeenCalledWith('design-review-2', 'REJECTED'));
        await waitFor(() => expect(screen.queryByText('반려할 디자인')).not.toBeInTheDocument());
    });
});
