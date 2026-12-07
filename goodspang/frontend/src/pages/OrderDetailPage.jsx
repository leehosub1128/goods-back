import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { cancelOrder, getOrder } from '../api/orderApi';
import { createProductReview, getMyReviewedOrderItemIds } from '../api/interactionApi';
import { getStoredUser } from '../utils/auth';
import DesignSnapshotSummary from '../components/DesignSnapshotSummary.jsx';
import { customizeOrderLink } from '../hooks/usePurchasedDesigns';
import { phoneOptionLabel } from '../data/phonePackshots';
import './OrderDetailPage.css';

const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;
const formatDate = (value) => (value ? new Date(value).toLocaleString('ko-KR') : '-');

export default function OrderDetailPage() {
    const { orderId } = useParams();
    const queryClient = useQueryClient();
    const memberId = getStoredUser().memberId || '';
    const [reviewDrafts, setReviewDrafts] = useState({});
    const { data, isLoading, isError, error, refetch } = useQuery({
        queryKey: ['order', orderId],
        queryFn: () => getOrder(orderId),
        enabled: Boolean(orderId),
    });
    const cancelMutation = useMutation({
        mutationFn: () => cancelOrder(orderId),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
                queryClient.invalidateQueries({ queryKey: ['orders'] }),
            ]);
        },
    });
    const reviewedItemsQuery = useQuery({
        queryKey: ['reviewed-order-items', memberId],
        queryFn: getMyReviewedOrderItemIds,
        enabled: Boolean(memberId),
    });
    const reviewMutation = useMutation({
        mutationFn: createProductReview,
        onSuccess: async (_result, review) => {
            setReviewDrafts((current) => ({ ...current, [review.orderItemId]: undefined }));
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['reviewed-order-items', memberId] }),
                queryClient.invalidateQueries({ queryKey: ['product-reviews', String(review.productId)] }),
            ]);
        },
    });
    const order = data?.data;
    const customizeLink = customizeOrderLink(order);

    if (isLoading) return <main className="page order-detail-page"><p>주문 정보를 불러오는 중입니다.</p></main>;
    if (isError || !order) {
        return (
            <main className="page order-detail-page">
                <h1>주문을 불러오지 못했습니다</h1>
                <p role="alert">{error?.customMessage || '주문 정보가 없거나 접근할 수 없습니다.'}</p>
                <button type="button" onClick={() => refetch()}>다시 시도</button>
                <Link to="/mypage">마이페이지</Link>
            </main>
        );
    }

    return (
        <main className="page order-detail-page">
            <header className="order-detail-header">
                <div><h1>주문 상세</h1><p>{order.orderNumber} · {formatDate(order.orderedAt)}</p></div>
                <span className="status-chip">{order.orderStatus}</span>
            </header>
            <section className="order-detail-card">
                <h2>주문 상품</h2>
                {(order.items || []).map((item) => (
                    <article key={item.orderItemId} className="order-detail-item">
                        {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" />}
                        <div className="order-detail-item-main">
                            <strong>{item.productNameSnapshot}</strong>
                            <p>{item.quantity}개 · {formatPrice(item.unitPrice)}</p>
                            {phoneOptionLabel(item.optionSummaryJson) && <p>기종: {phoneOptionLabel(item.optionSummaryJson)}</p>}
                            <DesignSnapshotSummary designSnapshotJson={item.designSnapshotJson} />
                            {order.orderStatus === 'DELIVERED' && item.productId && !reviewedItemsQuery.data?.data?.includes(item.orderItemId) && (
                                <div className="order-review-form">
                                    <label>
                                        별점
                                        <select
                                            value={reviewDrafts[item.orderItemId]?.rating || 5}
                                            onChange={(event) => setReviewDrafts((current) => ({
                                                ...current,
                                                [item.orderItemId]: { ...current[item.orderItemId], rating: Number(event.target.value) },
                                            }))}
                                        >
                                            {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}점</option>)}
                                        </select>
                                    </label>
                                    <textarea
                                        aria-label={`${item.productNameSnapshot} 후기`}
                                        maxLength={2000}
                                        placeholder="상품 후기를 남겨주세요."
                                        value={reviewDrafts[item.orderItemId]?.content || ''}
                                        onChange={(event) => setReviewDrafts((current) => ({
                                            ...current,
                                            [item.orderItemId]: { ...current[item.orderItemId], content: event.target.value },
                                        }))}
                                    />
                                    <button
                                        type="button"
                                        disabled={reviewMutation.isPending}
                                        onClick={() => reviewMutation.mutate({
                                            productId: item.productId,
                                            orderItemId: item.orderItemId,
                                            rating: reviewDrafts[item.orderItemId]?.rating || 5,
                                            content: reviewDrafts[item.orderItemId]?.content || '',
                                        })}
                                    >{reviewMutation.isPending ? '등록 중...' : '후기 등록'}</button>
                                    {reviewMutation.isError && <p role="alert">{reviewMutation.error?.customMessage || '후기 등록에 실패했습니다.'}</p>}
                                </div>
                            )}
                        </div>
                        <strong>{formatPrice(item.totalPrice)}</strong>
                    </article>
                ))}
                <div className="order-detail-total"><span>결제 금액</span><strong>{formatPrice(order.totalPrice)}</strong></div>
                {customizeLink && <Link to={customizeLink}>상품 커스텀에 적용</Link>}
            </section>
            <section className="order-detail-card">
                {order.items?.length > 0 && order.items.every(item => item.characterSlug)
                    ? <><h2>디지털 디자인</h2><p>배송 없이 결제 확인 후 사용할 수 있습니다.</p></>
                    : <><h2>배송 정보</h2><p>{order.receiverName}</p><p>{order.receiverPhone}</p></>}
            </section>
            <section className="order-detail-card">
                <h2>결제 정보</h2>
                <p>상태: {order.payment?.paymentStatus || order.orderStatus}</p>
                {order.payment?.paymentMethod && <p>결제 수단: {order.payment.paymentMethod}</p>}
                <p>{order.payment?.paymentStatus === 'READY' ? '입금 예정 금액' : '결제 금액'}: {formatPrice(order.payment?.paidAmount ?? order.totalPrice)}</p>
                {order.payment?.paymentStatus === 'READY' && <>
                    <p>가상계좌 입금을 기다리고 있습니다. 입금 확인 후 주문 상태가 변경됩니다.</p>
                    {order.payment.virtualAccountBankCode && <p>은행 코드: {order.payment.virtualAccountBankCode}</p>}
                    {order.payment.virtualAccountNumber && <p>계좌번호: {order.payment.virtualAccountNumber}</p>}
                    {order.payment.virtualAccountDueDate && <p>입금 기한: {order.payment.virtualAccountDueDate}</p>}
                </>}
            </section>
            {order.orderStatus === 'PAYMENT_WAITING' && (
                <div className="order-detail-actions">
                    <Link to="/cart">장바구니로</Link>
                    <button
                        type="button"
                        disabled={cancelMutation.isPending}
                        onClick={() => {
                            if (window.confirm('이 주문을 취소할까요?')) cancelMutation.mutate();
                        }}
                    >{cancelMutation.isPending ? '취소 중...' : '주문 취소'}</button>
                    {cancelMutation.isError && <p role="alert">{cancelMutation.error?.customMessage || '주문 취소에 실패했습니다.'}</p>}
                </div>
            )}
            <Link to="/mypage">주문 목록으로</Link>
        </main>
    );
}
