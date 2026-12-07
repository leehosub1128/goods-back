import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import CartPage from './CartPage';
import CheckoutPage from './CheckoutPage';
import DemoCheckoutPage from './DemoCheckoutPage';
import OrderHistorySection from '../components/mypage/OrderHistorySection';
import { addDemoItem, readDemoCart, readDemoOrders } from '../utils/demoCart';
import { getCart, removeCartItem } from '../api/cartApi';
import { getMemberAddresses } from '../api/memberApi';
import { createOrder } from '../api/orderApi';
import { cartShippingFee, readCartSelection, storeCartSelection } from '../utils/checkoutCart';
import { tossTestResultKey } from '../utils/tossTestOrder';

vi.mock('../api/cartApi', () => ({ getCart: vi.fn(), removeCartItem: vi.fn(), updateCartItem: vi.fn() }));
vi.mock('../api/productApi', () => ({ getProducts: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('../api/memberApi', () => ({ getMemberAddresses: vi.fn() }));
vi.mock('../api/orderApi', () => ({ createOrder: vi.fn() }));
vi.mock('../utils/auth', () => ({ getStoredUser: () => ({ memberId: 1 }) }));

const rows = [1, 2].map(id => ({ cartItemId: id, productId: id, quantity: 1, unitPrice: 10000 }));
const address = { recipientName: '구매자', zipCode: '12345', address: '테스트로', recipientPhone: '000' };
const History = () => <OrderHistorySection orderItems={[]} isEmpty demoOrders={readDemoOrders(1)} />;
const openPage = (path) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Routes>
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/checkout/order/:id" element={<DemoCheckoutPage />} />
        <Route path="/mypage" element={<History />} />
        <Route path="/checkout/pay/:id" element={<p>결제 수단 선택</p>} />
    </Routes></MemoryRouter>
</QueryClientProvider>);

async function openTossPopup(amountText) {
    const popup = { opener: window, location: { replace: vi.fn() } };
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(popup);
    try {
        await userEvent.click(screen.getByRole('button', { name: `${amountText} 결제하기` }));
        expect(openWindow).toHaveBeenCalledWith('', '_blank', expect.stringContaining('popup'));
        expect(popup.opener).toBeNull();
        const url = new URL(popup.location.replace.mock.lastCall[0]);
        expect(url.pathname).toBe('/checkout/toss-test');
        return url;
    } finally {
        openWindow.mockRestore();
    }
}

function receiveTossResult(url, amount) {
    const key = tossTestResultKey(url.searchParams.get('demoOrderId'));
    act(() => {
        localStorage.setItem(key, String(amount));
        window.dispatchEvent(new StorageEvent('storage', { key }));
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    getCart.mockResolvedValue({ data: { items: rows } });
    getMemberAddresses.mockResolvedValue({ data: [address] });
});

test('checks out old server cart lines and a digital design together without creating a live order', async () => {
    addDemoItem(1,{productId:'gp-character-book-owl',name:'부엉이',characterSlug:'book-owl',salePrice:1900},'',1);
    openPage('/cart');
    expect(await screen.findByRole('checkbox',{name:'상품 #1 선택'})).toBeChecked();
    await userEvent.click(screen.getByRole('button',{name:'구매하기'}));
    const paymentUrl = await openTossPopup('24,900원');
    expect(paymentUrl.searchParams.get('amount')).toBe('24900');
    receiveTossResult(paymentUrl, 25000);
    expect(readDemoOrders(1)).toHaveLength(0);
    expect(readDemoCart(1)).toHaveLength(3);
    receiveTossResult(paymentUrl, 24900);
    expect(await screen.findByRole('heading',{name:'주문이 완료되었습니다'})).toBeVisible();
    expect(readDemoOrders(1)[0]).toMatchObject({method:'토스 테스트 결제',shipping:3000,total:24900});
    expect(createOrder).not.toHaveBeenCalled(); expect(removeCartItem).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('link',{name:'장바구니로'}));
    expect(await screen.findByText('결제할 상품이 없습니다')).toBeVisible();
});

test('pays for a legacy demo cart and reopens its receipt from order history without a live order', async () => {
    getCart.mockResolvedValue({ data: { items: [] } });
    localStorage.setItem('goodspang:demo-cart:1', JSON.stringify([{ key: 'sticker', name: '스티커', image: '/s.jpg', price: 3200, quantity: 4 }]));
    openPage('/cart');
    await userEvent.click(await screen.findByRole('button', { name: '구매하기' }));
    expect(screen.getByText('15,800원')).toBeVisible();
    const paymentUrl = await openTossPopup('15,800원');
    expect(paymentUrl.searchParams.get('amount')).toBe('15800');
    receiveTossResult(paymentUrl, 15800);
    expect(await screen.findByRole('heading', { name: '주문이 완료되었습니다' })).toBeVisible();
    expect(readDemoCart(1)).toEqual([]);
    await userEvent.click(screen.getByRole('link', { name: '마이페이지 주문 내역 보기' }));
    expect(screen.getByText('주문 완료')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: '주문 상세' }));
    expect(screen.getByRole('heading', { name: '주문 영수증' })).toBeVisible();
    expect(createOrder).not.toHaveBeenCalled();
    expect(getMemberAddresses).not.toHaveBeenCalled();
});

test('removing one simulated line leaves the server cart and the other selection intact',async()=>{
    openPage('/cart');
    await userEvent.click(await screen.findByRole('checkbox',{name:'상품 #2 선택'}));
    await userEvent.click(screen.getByRole('button',{name:'선택 삭제'}));
    expect(screen.queryByText('상품 #1')).not.toBeInTheDocument();
    expect(screen.getByText('상품 #2')).toBeVisible();
    expect(removeCartItem).not.toHaveBeenCalled();
});

test.each([null, '12', { stale: true }])('treats malformed stored selection %j as empty', async bad => {
    storeCartSelection(1, bad);
    openPage('/checkout');
    expect(await screen.findByText('결제할 상품이 없습니다.')).toBeInTheDocument();
    expect(createOrder).not.toHaveBeenCalled();
});

test('does not submit a partial order when a selected item disappeared', async () => {
    storeCartSelection(1, [1, 7]);
    openPage('/checkout');
    expect(await screen.findByRole('alert')).toHaveTextContent('장바구니가 변경');
    expect(screen.queryByRole('button', { name: /결제하기/ })).not.toBeInTheDocument();
});

test('can recover an address lookup failure without creating a duplicate address or order', async () => {
    storeCartSelection(1, [2]);
    getMemberAddresses.mockRejectedValueOnce(Error('offline'));
    createOrder.mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({ data: { orderId: 77 } });
    openPage('/checkout');
    expect(await screen.findByRole('alert')).toHaveTextContent('주문 정보를 불러오지 못했습니다');
    expect(screen.queryByText('등록된 배송지가 없습니다.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    await userEvent.click(await screen.findByRole('button', { name: '13,000원 결제하기' }));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('주문 처리에 실패했습니다.'));
    await userEvent.click(screen.getByRole('button', { name: '13,000원 결제하기' }));
    expect(await screen.findByText('결제 수단 선택')).toBeInTheDocument();
    expect(readCartSelection(1, 77)).toEqual([2]);
});

test('shipping matches the server threshold, including a zero-priced item', () => {
    expect([cartShippingFee(0, 0), cartShippingFee(0, 1), cartShippingFee(29999, 1), cartShippingFee(30000, 1)]).toEqual([0, 3000, 3000, 0]);
});
