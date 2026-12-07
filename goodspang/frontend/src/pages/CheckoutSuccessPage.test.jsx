import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import CheckoutSuccessPage from './CheckoutSuccessPage.jsx';
import { confirmPayment } from '../api/orderApi';
import { removeCartItem } from '../api/cartApi';
import { readCartSelection, storeCartSelection } from '../utils/checkoutCart';

vi.mock('../api/orderApi', () => ({ confirmPayment: vi.fn() }));
vi.mock('../api/cartApi', () => ({ removeCartItem: vi.fn() }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 1 }) }));

describe('CheckoutSuccessPage', () => {
    test('shows deposit instructions without calling an issued virtual account paid', async () => {
        storeCartSelection(1, [8]);
        storeCartSelection(1, [9], 12);
        storeCartSelection(1, [10], 13);
        storeCartSelection(2, [11], 12);
        removeCartItem.mockRejectedValueOnce(new Error('offline'));
        confirmPayment.mockResolvedValue({ data: {
            orderId: 12,
            orderStatus: 'PAYMENT_WAITING',
            totalPrice: 10000,
            payment: {
                paymentStatus: 'READY',
                virtualAccountNumber: '1234567890',
                virtualAccountBankCode: '20',
            },
        } });

        render(<QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/checkout/success?paymentKey=key&orderId=order-12&amount=10000']}>
                <CheckoutSuccessPage />
            </MemoryRouter>
        </QueryClientProvider>);

        expect(await screen.findByRole('heading', { name: '가상계좌 입금 대기 중입니다' })).toBeInTheDocument();
        expect(screen.getByText('계좌번호: 1234567890')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '주문 상세 확인하기' })).toHaveAttribute('href', '/orders/12');
        expect(screen.queryByText('결제가 완료되었습니다')).not.toBeInTheDocument();
        expect(screen.queryByText('상품 커스텀에 적용')).not.toBeInTheDocument();
        await waitFor(() => expect(removeCartItem).toHaveBeenCalledTimes(1));
        expect(removeCartItem).toHaveBeenCalledWith(9);
        expect(await screen.findByRole('status')).toHaveTextContent('주문은 접수');
        expect(readCartSelection(1)).toEqual([8]);
        expect(readCartSelection(1, 13)).toEqual([10]);
        expect(readCartSelection(2, 12)).toEqual([11]);
        expect(readCartSelection(1, 12)).toEqual([]);
    });
    test('offers the purchased print immediately after confirmed payment', async () => {
        const client = new QueryClient();
        client.setQueryData(['orders', 1], { data: [{ orderId: 11 }] });
        confirmPayment.mockResolvedValueOnce({ data: { orderId: 12, orderStatus: 'PAID', payment: { paymentStatus: 'PAID' },
            items: [{ characterSlug: 'surf-penguin' }] } });
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/checkout/success?paymentKey=key&orderId=order-12&amount=1900']}>
            <CheckoutSuccessPage /></MemoryRouter></QueryClientProvider>);
        expect(await screen.findByRole('link', { name: '상품 커스텀에 적용' })).toHaveAttribute('href', '/custom/product?catalog=short-sleeve&character=surf-penguin');
        expect(client.getQueryData(['orders', 1]).data.map(item => item.orderId)).toEqual([12, 11]);
    });
});
