import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getStoredUser } from '../utils/auth';
import { completeDemoOrder, demoTotals, readDemoCart, readDemoOrders } from '../utils/demoCart';
import ProductPhoto from '../components/ProductPhoto';
import { casePlates } from '../data/phonePackshots';
import { tossTestResultKey } from '../utils/tossTestOrder';
import './CartPage.css';

const won = amount => amount.toLocaleString('ko-KR') + '원';

function openTossTestWindow(url) {
    const popup = window.open('', '_blank', 'popup,width=520,height=760');
    if (!popup) return null;

    popup.opener = null;
    popup.location.replace(new URL(url, window.location.origin).href);
    return popup;
}

export default function DemoCheckoutPage() {
    const { id } = useParams();
    const { state } = useLocation();
    const navigate = useNavigate();
    const { memberId } = getStoredUser();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [popupBlocked, setPopupBlocked] = useState(false);
    const popupRef = useRef(null);
    const completingRef = useRef(false);
    const receipt = readDemoOrders(memberId).find(order => order.id === id);
    const selection = state?.memberId === memberId && Array.isArray(state?.selection) ? state.selection : null;
    const items = receipt?.items ?? readDemoCart(memberId).filter(row => selection?.some(
        item => item.key === row.key && item.price === row.price && item.quantity === row.quantity));
    const canOrder = !receipt && items.length > 0 && items.length === selection?.length;
    const { subtotal, shipping, total } = receipt || demoTotals(items);
    const paymentUrl = `/checkout/toss-test?amount=${total}&demoOrderId=${encodeURIComponent(id)}`;
    const resultKey = tossTestResultKey(id);

    async function finishOrder() {
        if (completingRef.current || !canOrder) return;
        completingRef.current = true;
        setBusy(true);
        try {
            await completeDemoOrder(memberId, id, selection, total > 0 ? '토스 테스트 결제' : undefined);
            setError('');
            navigate('/checkout/order/' + id, { replace: true });
        } catch (err) {
            setError(err.message || '주문을 저장하지 못했습니다.');
        } finally {
            setBusy(false);
            completingRef.current = false;
        }
    }

    const finishFromToss = useEffectEvent(() => { void finishOrder(); });

    useEffect(() => {
        if (!canOrder || total <= 0) return;
        function applyTossResult(event) {
            if (event && event.key !== resultKey) return;
            try {
                if (localStorage.getItem(resultKey) !== String(total)) return;
                localStorage.removeItem(resultKey);
                finishFromToss();
            } catch {
                setError('테스트 결제 결과를 읽지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');
            }
        }
        window.addEventListener('storage', applyTossResult);
        applyTossResult();
        return () => window.removeEventListener('storage', applyTossResult);
    }, [canOrder, total, resultKey]);

    function startPayment() {
        if (popupRef.current && !popupRef.current.closed) {
            popupRef.current.focus();
            return;
        }
        setError('');
        popupRef.current = openTossTestWindow(paymentUrl);
        setPopupBlocked(!popupRef.current);
    }

    if (!receipt && !canOrder) {
        return <main className="page cart-page"><h1>주문할 상품을 다시 선택해 주세요</h1>
            <p>장바구니가 변경되었거나 주문 정보가 없습니다.</p><Link to="/cart">장바구니로</Link></main>;
    }
    return <main className="page cart-page demo-checkout">
        <header className="page-header"><h1>{receipt ? '주문이 완료되었습니다' : '주문서'}</h1>
            <p>{receipt ? '주문 내역은 이 브라우저의 마이페이지에서 다시 확인할 수 있습니다.' : '상품과 금액을 확인하고 결제 수단을 선택해 주세요.'}</p></header>
        <div className="cart-layout"><section className="demo-checkout-lines"><h2>주문 상품</h2>
            {items.map(row => {
                const plate = casePlates.find(p => p.id === row.model);
                return <article key={row.key}>{row.image && <ProductPhoto product={{ name: row.name, thumbnailUrl: row.image }} plate={plate} />}
                    <div><strong>{row.name}</strong><p>{[plate?.label, row.quantity + '개'].filter(Boolean).join(' · ')}</p></div>
                    <b>{won(row.price * row.quantity)}</b></article>;
            })}</section>
            <section className="demo-checkout-summary"><h2>{receipt ? '주문 영수증' : '결제 내역'}</h2>
                <dl>{[['상품 금액', subtotal], ['배송비', shipping], ['총 주문 금액', total]].map(([label, value]) =>
                    <div key={label}><dt>{label}</dt><dd>{won(value)}</dd></div>)}</dl>
                {receipt && <p>주문번호: {receipt.id}{receipt.method && <> · 결제 수단: {receipt.method}</>}</p>}
                <p>결제 시뮬레이션으로 실제 청구 및 배송은 없습니다.</p>
                {error && <p role="alert">{error}</p>}
                {receipt ? <Link className="demo-pay" to="/mypage#order-history">마이페이지 주문 내역 보기</Link>
                    : <button className="demo-pay" type="button" onClick={total > 0 ? startPayment : finishOrder}
                        disabled={busy}>
                        {busy ? '처리 중…' : won(total) + ' 결제하기'}
                    </button>}
                {!receipt && popupBlocked && <p role="alert">
                    <Link className="demo-checkout-sandbox-link" to={paymentUrl} target="_blank" rel="noopener noreferrer">
                        토스 테스트 결제창을 새 탭에서 열기
                    </Link>
                </p>}
                {receipt && receipt.items.some(item=>item.digital) && <Link to="/custom/product?library=purchased">굿즈에 디자인 적용하기</Link>}
                <Link to="/cart">장바구니로</Link>
            </section></div></main>;
}
