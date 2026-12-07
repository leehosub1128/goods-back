import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { removeCartItem } from '../api/cartApi';
import { confirmPayment } from '../api/orderApi';
import { getStoredUser } from '../utils/auth';
import { takeOrderSelection } from '../utils/checkoutCart';
import { customizeOrderLink } from '../hooks/usePurchasedDesigns';

const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;

export default function CheckoutSuccessPage() {
    const [params] = useSearchParams();
    const queryClient = useQueryClient();
    const member = getStoredUser();
    const [status, setStatus] = useState('confirming');
    const [message, setMessage] = useState('');
    const [confirmedOrder, setConfirmedOrder] = useState(null);
    const [cleanupWarning, setCleanupWarning] = useState('');
    const confirmedRef = useRef(false);

    useEffect(() => {
        if (confirmedRef.current) return undefined;
        confirmedRef.current = true;
        const paymentKey = params.get('paymentKey');
        const orderNumber = params.get('orderId');
        const amount = params.get('amount');
        const confirm = async () => {
            try {
                if (!paymentKey || !orderNumber || !amount) throw new Error('결제 정보가 올바르지 않습니다.');
                const result = await confirmPayment(orderNumber, { paymentKey, amount: Number(amount) });
                const order = result.data;
                const waitingForDeposit = order?.orderStatus === 'PAYMENT_WAITING'
                    && order?.payment?.paymentStatus === 'READY';
                if (order?.orderId) {
                    queryClient.setQueryData(['orders', member.memberId], previous => previous && ({
                        ...previous, data: [order, ...(previous.data || []).filter(item => item.orderId !== order.orderId)],
                    }));
                }
                setConfirmedOrder(order);
                setStatus(waitingForDeposit ? 'pending' : 'done');
                const cartItemIds = takeOrderSelection(member.memberId, order?.orderId);
                const removed = await Promise.allSettled(cartItemIds.map(id => removeCartItem(id)));
                if (removed.some(result => result.status === 'rejected')) {
                    setCleanupWarning('주문은 접수됐지만 일부 상품이 장바구니에 남았을 수 있습니다. 다시 주문하지 말고 장바구니를 확인해주세요.');
                }
                try {
                    await Promise.all([
                        queryClient.invalidateQueries({ queryKey: ['cart', member.memberId] }),
                        queryClient.invalidateQueries({ queryKey: ['orders', member.memberId] }),
                    ]);
                } catch {
                    // 주문 접수 결과와 조회 캐시 갱신 실패를 분리한다.
                }
            } catch (err) {
                setMessage(err?.customMessage || err?.message || '결제 확인에 실패했습니다.');
                setStatus('error');
            }
        };
        void confirm();
        return undefined;
    }, [params, queryClient, member.memberId]);

    if (status === 'confirming') return <main className="page checkout-success-page"><p>결제를 확인하고 있습니다...</p></main>;
    if (status === 'error') return <main className="page checkout-success-page"><p role="alert">{message}</p><Link to="/mypage">마이페이지로 이동</Link></main>;
    if (status === 'pending') return <main className="page checkout-success-page"><section className="checkout-success-card">
        <h1>가상계좌 입금 대기 중입니다</h1>
        {cleanupWarning && <p role="status">{cleanupWarning}</p>}
        <p>발급된 계좌로 {formatPrice(confirmedOrder?.totalPrice)}을 입금해 주세요. 입금이 확인되면 주문 상태가 변경됩니다.</p>
        {confirmedOrder?.payment?.virtualAccountBankCode && <p>은행 코드: {confirmedOrder.payment.virtualAccountBankCode}</p>}
        {confirmedOrder?.payment?.virtualAccountNumber && <p>계좌번호: {confirmedOrder.payment.virtualAccountNumber}</p>}
        {confirmedOrder?.payment?.virtualAccountDueDate && <p>입금 기한: {confirmedOrder.payment.virtualAccountDueDate}</p>}
        <Link to={`/orders/${confirmedOrder?.orderId}`} className="checkout-success-button">주문 상세 확인하기</Link>
    </section></main>;
    const customizeLink = customizeOrderLink(confirmedOrder);
    return <main className="page checkout-success-page"><section className="checkout-success-card">
        <h1>결제가 완료되었습니다</h1><p>결제 금액: {formatPrice(params.get('amount'))}</p>
        {cleanupWarning && <p role="status">{cleanupWarning}</p>}
        {customizeLink && <><p>상품 커스텀의 ‘구매한 디자인’에서 언제든 다시 사용할 수 있어요.</p>
            <Link to={customizeLink} className="checkout-success-button">상품 커스텀에 적용</Link></>}
        <Link to="/mypage" className="checkout-success-button">마이페이지에서 주문 확인하기</Link>
    </section></main>;
}
