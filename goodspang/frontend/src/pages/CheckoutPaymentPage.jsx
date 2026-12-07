import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams } from 'react-router-dom';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { getOrder } from '../api/orderApi';
import { getStoredUser } from '../utils/auth';
import './CheckoutPaymentPage.css';

const TOSS_CLIENT_KEY = import.meta.env.VITE_TOSS_CLIENT_KEY;
const CUSTOMER_KEY_STORAGE_KEY = 'goodspang_toss_customer_key';
const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;

const getCustomerKey = () => {
    let key = sessionStorage.getItem(CUSTOMER_KEY_STORAGE_KEY);
    if (!key) {
        key = crypto.randomUUID();
        sessionStorage.setItem(CUSTOMER_KEY_STORAGE_KEY, key);
    }
    return key;
};

export default function CheckoutPaymentPage() {
    const { orderId } = useParams();
    const member = getStoredUser();
    const [widgets, setWidgets] = useState(null);
    const [widgetError, setWidgetError] = useState('');
    const [ready, setReady] = useState(false);
    const [requesting, setRequesting] = useState(false);
    const { data, isLoading, error } = useQuery({
        queryKey: ['order', orderId],
        queryFn: () => getOrder(orderId),
        enabled: Boolean(orderId),
    });
    const order = data?.data;
    const orderName = useMemo(() => {
        if (!order?.items?.length) return '굿즈팡 주문';
        const first = order.items[0].productNameSnapshot;
        return (order.items.length > 1 ? `${first} 외 ${order.items.length - 1}건` : first).slice(0, 100);
    }, [order]);

    useEffect(() => {
        if (!order?.totalPrice || !member.memberId || order.payment?.paymentStatus === 'READY') return undefined;
        let active = true;
        const setup = async () => {
            try {
                if (!TOSS_CLIENT_KEY) throw new Error('결제 위젯을 사용하려면 VITE_TOSS_CLIENT_KEY를 설정하세요.');
                const toss = await loadTossPayments(TOSS_CLIENT_KEY);
                const instance = toss.widgets({ customerKey: getCustomerKey() });
                await instance.setAmount({ currency: 'KRW', value: Number(order.totalPrice) });
                await Promise.all([
                    instance.renderPaymentMethods({ selector: '#toss-payment-method', variantKey: 'DEFAULT' }),
                    instance.renderAgreement({ selector: '#toss-agreement', variantKey: 'AGREEMENT' }),
                ]);
                if (active) {
                    setWidgets(instance);
                    setReady(true);
                }
            } catch (err) {
                if (active) setWidgetError(err?.message || '결제 수단을 불러오지 못했습니다.');
            }
        };
        void setup();
        return () => { active = false; };
    }, [order?.totalPrice, order?.payment?.paymentStatus, member.memberId]);

    const handlePay = async () => {
        if (!widgets || !order) return;
        setRequesting(true);
        try {
            await widgets.requestPayment({
                orderId: order.orderNumber,
                orderName,
                successUrl: `${window.location.origin}/checkout/success`,
                failUrl: `${window.location.origin}/checkout/fail?retryOrderId=${orderId}`,
                customerEmail: member.email || undefined,
                customerName: member.nickname || member.name || undefined,
            });
        } catch (err) {
            if (err?.code !== 'USER_CANCEL') setWidgetError(err?.message || '결제 요청 중 오류가 발생했습니다.');
            setRequesting(false);
        }
    };

    if (isLoading) return <main className="page checkout-payment-page"><p>주문 정보를 불러오는 중입니다.</p></main>;
    if (error || !order) return <main className="page checkout-payment-page"><p>{error?.customMessage || '주문을 찾을 수 없습니다.'}</p><Link to="/cart">장바구니로</Link></main>;
    if (order.payment?.paymentStatus === 'READY') return <Navigate to={`/orders/${orderId}`} replace />;
    if (order.orderStatus !== 'PAYMENT_WAITING') return <Navigate to="/mypage" replace />;

    return (
        <main className="page checkout-payment-page">
            <header className="checkout-payment-header"><h1>결제하기</h1><p>{formatPrice(order.totalPrice)}</p></header>
            <div id="toss-payment-method" />
            <div id="toss-agreement" />
            {widgetError && <p role="alert">{widgetError}</p>}
            <button type="button" className="checkout-payment-pay-button" disabled={!ready || requesting} onClick={handlePay}>
                {requesting ? '결제 진행 중...' : `${formatPrice(order.totalPrice)} 결제하기`}
            </button>
        </main>
    );
}
