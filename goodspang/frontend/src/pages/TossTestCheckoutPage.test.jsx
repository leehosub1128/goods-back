import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import TossTestCheckoutPage from './TossTestCheckoutPage';
import { TOSS_TEST_ATTEMPT_KEY, tossTestResultKey } from '../utils/tossTestOrder';

vi.mock('@tosspayments/tosspayments-sdk', () => ({
    ANONYMOUS: '@@ANONYMOUS',
    loadTossPayments: vi.fn(),
}));

const widgets = {
    setAmount: vi.fn(),
    renderPaymentMethods: vi.fn(),
    renderAgreement: vi.fn(),
    requestPayment: vi.fn(),
};

function openTestCheckout(query) {
    return render(<MemoryRouter initialEntries={[`/checkout/toss-test?${query}`]}>
        <TossTestCheckoutPage />
    </MemoryRouter>);
}

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    loadTossPayments.mockResolvedValue({ widgets: () => widgets });
    widgets.renderPaymentMethods.mockResolvedValue({ destroy: vi.fn().mockResolvedValue(undefined) });
    widgets.renderAgreement.mockResolvedValue({ destroy: vi.fn().mockResolvedValue(undefined) });
});

test('uses the displayed order total with a Toss test key and demo-only callback URLs', async () => {
    openTestCheckout('amount=24900');
    expect(screen.getByText('24,900원')).toBeVisible();
    const payButton = screen.getByRole('button', { name: '토스 테스트 결제하기' });
    await waitFor(() => expect(payButton).toBeEnabled());
    await userEvent.click(payButton);

    expect(loadTossPayments).toHaveBeenCalledWith(expect.stringMatching(/^test_gck_/));
    expect(widgets.setAmount).toHaveBeenCalledWith({ currency: 'KRW', value: 24900 });
    expect(widgets.requestPayment).toHaveBeenCalledWith(expect.objectContaining({
        orderId: expect.stringMatching(/^demo-/),
        successUrl: expect.stringMatching(/\/checkout\/toss-test\?tossResult=authenticated$/),
        failUrl: expect.stringMatching(/\/checkout\/toss-test\?tossResult=failed&amount=24900$/),
    }));
});

test.each(['', 'amount=0', 'amount=-2500', 'amount=12.50'])('rejects an unusable amount from %s before loading Toss', (query) => {
    openTestCheckout(query);
    expect(screen.getByRole('alert')).toHaveTextContent('1원 이상');
    expect(loadTossPayments).not.toHaveBeenCalled();
});

test.each([24900, 25000])('only reports a callback matching the pending test order and its amount (%s)', async (returnedAmount) => {
    const demoOrderId = '73a55094-feb0-4942-811a-ebafeab40048';
    const orderId = 'demo-attempt';
    sessionStorage.setItem(TOSS_TEST_ATTEMPT_KEY, JSON.stringify({ orderId, amount: 24900, demoOrderId }));
    openTestCheckout(`tossResult=authenticated&amount=${returnedAmount}&demoOrderId=${demoOrderId}&orderId=${orderId}&paymentKey=test-key`);
    if (returnedAmount === 24900) {
        await waitFor(() => expect(localStorage.getItem(tossTestResultKey(demoOrderId))).toBe('24900'));
    } else {
        expect(screen.getByRole('alert')).toHaveTextContent('금액 또는 주문을 확인할 수 없습니다');
        expect(localStorage.getItem(tossTestResultKey(demoOrderId))).toBeNull();
    }
});
