import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ModalContext } from '../contexts/modalContext';
import MyPage from './MyPage';

vi.mock('../utils/auth', async (original) => ({
    ...await original(), getStoredUser: () => ({ memberId: 7 }), saveAuthSession: vi.fn(),
}));
afterEach(() => localStorage.clear());

it('총 주문 수에 현재 회원의 서버 주문과 모의 영수증을 각각 한 건씩 반영한다', () => {
    const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
    client.setQueryData(['orders', 7], { data: [{ orderId: 3, items: [] }] });
    const store = JSON.stringify({ rows: [], orders: [{ id: 'receipt', items: [{ name: '반팔', quantity: 2 }] }] });
    localStorage.setItem('goodspang:demo-cart:7', store);
    localStorage.setItem('goodspang:demo-cart:8', store);
    render(<MemoryRouter><QueryClientProvider client={client}><ModalContext.Provider value={{}}>
        <MyPage/>
    </ModalContext.Provider></QueryClientProvider></MemoryRouter>);
    expect(within(screen.getByText('총 주문 수').closest('article')).getByText('2건')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '주문 상세' })).toHaveLength(2);
    client.clear();
});
