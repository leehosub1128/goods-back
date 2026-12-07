import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminOrders, updateAdminOrderStatus } from '../../api/adminApi';
import { resolveImageUrl } from '../../api/designApi';
import DesignSnapshotSummary from '../DesignSnapshotSummary';
import { phoneOptionLabel } from '../../data/phonePackshots';

const STATUSES = ['PAID', 'PREPARING', 'PRODUCING', 'SHIPPED', 'DELIVERED'];
const price = (value) => `${Number(value || 0).toLocaleString()}원`;
const date = (value) => value ? new Date(value).toLocaleString('ko-KR') : '-';

export default function AdminOrdersSection() {
    const queryClient = useQueryClient();
    const [selected, setSelected] = useState({});
    const ordersQuery = useQuery({ queryKey: ['admin-orders'], queryFn: getAdminOrders });
    const updateMutation = useMutation({
        mutationFn: ({ orderId, status }) => updateAdminOrderStatus(orderId, status),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
    });
    const orders = ordersQuery.data?.data || [];

    return (
        <section className="admin-panel">
            <div className="admin-panel-head">
                <h1>주문 관리</h1>
                <button type="button" onClick={() => ordersQuery.refetch()} disabled={ordersQuery.isFetching}>
                    {ordersQuery.isFetching ? '불러오는 중...' : '새로고침'}
                </button>
            </div>
            {ordersQuery.isError ? (
                <div className="admin-empty-state" role="alert">
                    {ordersQuery.error?.customMessage || '주문을 불러오지 못했습니다.'}
                    <button type="button" onClick={() => ordersQuery.refetch()}>다시 시도</button>
                </div>
            ) : (
                <div className="admin-table-wrap">
                    <table className="admin-table">
                        <thead><tr><th>주문번호</th><th>주문자</th><th>상품</th><th>금액</th><th>상태</th><th>주문일</th><th>상태 변경</th></tr></thead>
                        <tbody>
                            {orders.map((order) => {
                                const canChange = STATUSES.includes(order.orderStatus);
                                const nextStatus = selected[order.orderId] || order.orderStatus;
                                return (
                                    <tr key={order.orderId}>
                                        <td>{order.orderNumber}</td>
                                        <td>회원 #{order.memberId}<br />{order.receiverName}</td>
                                        <td>
                                            {order.items?.map((item) => `${item.productNameSnapshot} × ${item.quantity}`).join(', ') || '-'}
                                            <details>
                                                <summary>배송·제작 상세</summary>
                                                <p>{order.receiverName} · {order.receiverPhone}</p>
                                                <p>({order.postalCode || '-'}) {order.address1} {order.address2}</p>
                                                <p>배송 요청: {order.requestMessage || '없음'}</p>
                                                {order.items?.map((item) => (
                                                    <div key={item.orderItemId}>
                                                        <strong>{item.productNameSnapshot} × {item.quantity}</strong>
                                                        {item.thumbnailUrl && <img src={resolveImageUrl(item.thumbnailUrl)} alt={`${item.productNameSnapshot} 주문 시안`}
                                                            loading="lazy" style={{ display: 'block', width: 160, height: 160, objectFit: 'contain' }} />}
                                                        <DesignSnapshotSummary designSnapshotJson={item.designSnapshotJson} />
                                                        {item.optionSummaryJson && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>주문 옵션: {phoneOptionLabel(item.optionSummaryJson) || item.optionSummaryJson}</p>}
                                                    </div>
                                                ))}
                                            </details>
                                        </td>
                                        <td>{price(order.totalPrice)}</td>
                                        <td><span className="status-chip">{order.orderStatus}</span></td>
                                        <td>{date(order.orderedAt)}</td>
                                        <td>
                                            {canChange ? (
                                                <div className="admin-order-status-cell">
                                                    <select value={nextStatus} onChange={(event) => setSelected((current) => ({ ...current, [order.orderId]: event.target.value }))}>
                                                        {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                                                    </select>
                                                    <button
                                                        type="button"
                                                        disabled={updateMutation.isPending || nextStatus === order.orderStatus}
                                                        onClick={() => updateMutation.mutate({ orderId: order.orderId, status: nextStatus })}
                                                    >저장</button>
                                                </div>
                                            ) : order.orderStatus}
                                        </td>
                                    </tr>
                                );
                            })}
                            {!ordersQuery.isLoading && orders.length === 0 && <tr><td colSpan={7} className="admin-empty-state">주문이 없습니다.</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
            {updateMutation.isError && <p role="alert">{updateMutation.error?.customMessage || '상태 변경에 실패했습니다.'}</p>}
        </section>
    );
}
