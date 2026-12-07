import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminOrdersSection from './AdminOrdersSection';
vi.mock('../../api/adminApi', () => ({
    getAdminOrders: vi.fn().mockResolvedValue({ data: [{ orderId: 1, orderNumber: 'ORDER-1',
        receiverName: '수령인', receiverPhone: '010-1234-5678', postalCode: '12345',
        address1: '테스트 배송지', address2: '101호', requestMessage: '문 앞에 놓아주세요', orderStatus: 'PAID',
        items: [{ orderItemId: 1, productNameSnapshot: '반팔', quantity: 2, thumbnailUrl: '/shirt.png', optionSummaryJson: 'L / 파랑' }],
    }] }),
    updateAdminOrderStatus: vi.fn(),
}));
it('shows shipping information and artwork in the order details', async () => {
    render(<QueryClientProvider client={new QueryClient()}><AdminOrdersSection /></QueryClientProvider>);
    expect(await screen.findByText('배송·제작 상세')).toBeInTheDocument();
    expect(screen.getByText(/테스트 배송지/)).toHaveTextContent('101호');
    expect(screen.getByText(/문 앞에 놓아주세요/)).toBeInTheDocument();
    expect(screen.getByAltText('반팔 주문 시안')).toHaveAttribute('src', expect.stringContaining('/shirt.png'));
    expect(screen.getByText(/L \/ 파랑/)).toBeInTheDocument();
});
