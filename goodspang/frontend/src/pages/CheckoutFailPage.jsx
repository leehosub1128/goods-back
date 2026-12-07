import { Link, useSearchParams } from 'react-router-dom';

export default function CheckoutFailPage() {
    const [params] = useSearchParams();
    const retryOrderId = params.get('retryOrderId');
    return (
        <main className="page checkout-fail-page">
            <section className="checkout-fail-card">
                <h1>결제를 완료하지 못했습니다</h1>
                <p>{params.get('message') || '결제가 취소되었거나 실패했습니다.'}</p>
                {params.get('code') && <p className="checkout-fail-code">오류 코드: {params.get('code')}</p>}
                <div className="checkout-fail-actions">
                    {retryOrderId && <Link to={`/checkout/pay/${retryOrderId}`} className="checkout-fail-button primary">다시 결제하기</Link>}
                    <Link to="/cart" className="checkout-fail-button">장바구니로 돌아가기</Link>
                </div>
            </section>
        </main>
    );
}
