import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ANONYMOUS, loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { TOSS_TEST_ATTEMPT_KEY, tossTestResultKey } from '../utils/tossTestOrder';
import './CheckoutPaymentPage.css';

const TOSS_TEST_CLIENT_KEY = import.meta.env.VITE_TOSS_TEST_CLIENT_KEY;

function TossTestWidget({ amount, demoOrderId }) {
    const [widgets, setWidgets] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [paymentMessage, setPaymentMessage] = useState('');
    const [requesting, setRequesting] = useState(false);

    useEffect(() => {
        let active = true;
        const rendered = [];

        async function mount(pendingWidget) {
            const widget = await pendingWidget;
            if (active) rendered.push(widget);
            else await widget.destroy();
        }

        async function setup() {
            try {
                if (!TOSS_TEST_CLIENT_KEY?.startsWith('test_')) throw new Error('테스트 결제 키를 설정하세요.');
                const toss = await loadTossPayments(TOSS_TEST_CLIENT_KEY);
                if (!active) return;
                const instance = toss.widgets({ customerKey: ANONYMOUS });
                await instance.setAmount({ currency: 'KRW', value: amount });
                if (!active) return;
                await Promise.all([
                    mount(instance.renderPaymentMethods({ selector: '#toss-test-methods', variantKey: 'DEFAULT' })),
                    mount(instance.renderAgreement({ selector: '#toss-test-agreement', variantKey: 'AGREEMENT' })),
                ]);
                if (active) setWidgets(instance);
            } catch {
                if (active) setLoadError(true);
            }
        }

        void setup();
        return () => {
            active = false;
            for (const widget of rendered) void widget.destroy().catch(() => {});
        };
    }, [amount]);

    async function requestPayment() {
        const returnUrl = new URL('/checkout/toss-test', window.location.origin);
        const orderId = `demo-${crypto.randomUUID()}`;
        const successUrl = new URL('?tossResult=authenticated', returnUrl);
        const failUrl = new URL(`?tossResult=failed&amount=${amount}`, returnUrl);
        for (const url of [successUrl, failUrl]) {
            if (demoOrderId) url.searchParams.set('demoOrderId', demoOrderId);
        }
        setRequesting(true);
        setPaymentMessage('');
        try {
            sessionStorage.setItem(TOSS_TEST_ATTEMPT_KEY, JSON.stringify({ orderId, amount, demoOrderId }));
            await widgets.requestPayment({
                orderId,
                orderName: '굿팡 시연 주문',
                successUrl: successUrl.href,
                failUrl: failUrl.href,
            });
        } catch (error) {
            setPaymentMessage(error?.code === 'USER_CANCEL'
                ? '테스트 결제가 취소되었습니다.'
                : '토스 테스트 결제창을 열지 못했습니다. 다시 시도해 주세요.');
        } finally {
            setRequesting(false);
        }
    }

    return (
        <>
            {!widgets && !loadError && <p role="status">토스 테스트 결제수단을 불러오는 중입니다.</p>}
            <div id="toss-test-methods" />
            <div id="toss-test-agreement" />
            {loadError && <p role="alert">토스 테스트 결제수단을 불러오지 못했습니다. 페이지를 새로고침해 주세요.</p>}
            {paymentMessage && <p role="alert">{paymentMessage}</p>}
            <div className="toss-test-window-actions">
                <button className="checkout-payment-pay-button" type="button" disabled={!widgets || requesting}
                    onClick={requestPayment}>
                    {requesting ? '테스트 결제창 여는 중…' : '토스 테스트 결제하기'}
                </button>
            </div>
        </>
    );
}

function isMatchingReturn(orderId, amount, demoOrderId) {
    try {
        const attempt = JSON.parse(sessionStorage.getItem(TOSS_TEST_ATTEMPT_KEY));
        return attempt?.orderId === orderId && attempt.amount === amount && attempt.demoOrderId === demoOrderId;
    } catch {
        return false;
    }
}

export default function TossTestCheckoutPage() {
    const [params] = useSearchParams();
    const [saveError, setSaveError] = useState(false);
    const amount = Number(params.get('amount'));
    const hasAmount = Number.isSafeInteger(amount) && amount > 0;
    const orderIdParam = params.get('demoOrderId') || '';
    const demoOrderId = /^[0-9a-f-]{36}$/i.test(orderIdParam) ? orderIdParam : '';
    const result = params.get('tossResult');
    const authenticated = result === 'authenticated' && hasAmount && Boolean(params.get('paymentKey'))
        && isMatchingReturn(params.get('orderId'), amount, demoOrderId);

    useEffect(() => {
        const originalTitle = document.title;
        document.title = '토스 테스트 결제 | 굿팡';
        return () => { document.title = originalTitle; };
    }, []);

    useEffect(() => {
        if (!authenticated || !demoOrderId) return;
        let active = true;
        queueMicrotask(() => {
            if (!active) return;
            try {
                localStorage.setItem(tossTestResultKey(demoOrderId), String(amount));
            } catch {
                setSaveError(true);
            }
        });
        return () => { active = false; };
    }, [amount, authenticated, demoOrderId]);

    return (
        <main className="toss-test-window">
            <header className="toss-test-window-header">
                <div>
                    <h1>토스 테스트 결제</h1>
                    <p>시연용 · 실제 청구 없음</p>
                </div>
                {hasAmount && <p className="toss-test-window-total">총 주문 금액 <strong>{amount.toLocaleString('ko-KR')}원</strong></p>}
            </header>
            {!hasAmount && <p role="alert">굿팡 주문서에서 1원 이상의 결제 금액으로 다시 열어 주세요.</p>}
            {hasAmount && authenticated && <p role={saveError ? 'alert' : 'status'}>
                {saveError ? '원래 주문서에 테스트 결과를 전달하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'
                    : demoOrderId ? '테스트 결제 인증이 끝났습니다. 이 창을 닫고 주문 완료 화면을 확인해 주세요.'
                        : '테스트 결제 인증이 끝났습니다.'}
            </p>}
            {hasAmount && !authenticated && <>
                {result === 'failed' && <p role="alert">테스트 결제가 취소되었거나 완료되지 않았습니다.</p>}
                {result === 'authenticated' && <p role="alert">테스트 결제 금액 또는 주문을 확인할 수 없습니다. 다시 시도해 주세요.</p>}
                <TossTestWidget key={amount} amount={amount} demoOrderId={demoOrderId} />
            </>}
        </main>
    );
}
