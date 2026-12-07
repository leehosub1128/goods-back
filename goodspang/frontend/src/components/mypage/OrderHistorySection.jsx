import { Link } from 'react-router-dom';

const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ko-KR') : '-');

const OrderHistorySection = ({
    isLoading,
    isError,
    errorMessage,
    isEmpty,
    orderItems,
    demoOrders = [],
    onRefresh,
    onGoGoods,
}) => {
    return (
        <section id="order-history" className="mypage-section mypage-order-section">
            <div className="section-head">
                <h2>주문 내역</h2>
                <button type="button" onClick={onRefresh}>
                    새로고침
                </button>
            </div>

            {demoOrders.length > 0 && <div className="mypage-list">{demoOrders.map(order => (
                <article key={order.id} className="mypage-list-card">
                    <div><h3>{order.items[0].name}{order.items.length > 1 ? ' 외 ' + (order.items.length - 1) + '건' : ''}</h3>
                        <p>{formatDate(order.orderedAt)} · 실제 청구 0원 · 배송 없음</p></div>
                    <div className="mypage-list-meta"><span className="status-chip">주문 완료</span>
                        <strong>{formatPrice(order.total)}</strong><Link to={'/checkout/order/' + order.id}>주문 상세</Link></div>
                </article>
            ))}</div>}
            {isLoading ? (
                <div className="mypage-empty-card">
                    <h3>주문 내역을 불러오는 중입니다</h3>
                    <p>최근 주문 데이터를 확인하고 있어요.</p>
                </div>
            ) : isError ? (
                <div className="mypage-empty-card">
                    <h3>주문 내역을 불러오지 못했습니다</h3>
                    <p>{errorMessage || '잠시 후 다시 시도해주세요.'}</p>
                </div>
            ) : isEmpty && demoOrders.length ? null : isEmpty ? (
                <div className="mypage-empty-card">
                    <div className="mypage-empty-icon">주문</div>
                    <h3>주문 내역이 아직 없습니다</h3>
                    <p>마음에 드는 굿즈를 둘러보고 첫 주문을 시작해보세요.</p>
                    <button type="button" className="mypage-empty-button" onClick={onGoGoods}>
                        상품 보러가기
                    </button>
                </div>
            ) : (
                <div className="mypage-list">
                    {orderItems.map((item) => (
                        <article key={item.orderId} className="mypage-list-card">
                            <div>
                                <h3>{item.items?.[0]?.productNameSnapshot || `주문 #${item.orderId}`}</h3>
                                <p>{formatDate(item.orderedAt)} · {item.orderNumber}</p>
                                <p>{item.receiverName} / {item.receiverPhone}</p>
                            </div>

                            <div className="mypage-list-meta">
                                <span className="status-chip">{item.orderStatus}</span>
                                <strong>{formatPrice(item.totalPrice)}</strong>
                                <Link to={`/orders/${item.orderId}`}>주문 상세</Link>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
};

export default OrderHistorySection;
