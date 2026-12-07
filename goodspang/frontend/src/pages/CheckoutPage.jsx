import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getCart } from '../api/cartApi';
import { createOrder } from '../api/orderApi';
import { getProducts } from '../api/productApi';
import { phoneOptionLabel } from '../data/phonePackshots';
import { getMemberAddresses } from '../api/memberApi';
import { getStoredUser } from '../utils/auth';
import { cartShippingFee, readCartSelection, storeCartSelection } from '../utils/checkoutCart';
import './CheckoutPage.css';

const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;
const formatAddress = (address) => `(${address.zipCode}) ${address.address} ${address.detailAddress || ''}`.trim();

const CheckoutPage = () => {
    const navigate = useNavigate();
    const member = getStoredUser();
    const [requestMessage, setRequestMessage] = useState('');

    const selectedCartItemIds = useMemo(() => readCartSelection(member.memberId), [member.memberId]);

    const cartQuery = useQuery({
        queryKey: ['cart', member.memberId],
        queryFn: getCart,
        enabled: Boolean(member.memberId),
    });

    const productsQuery = useQuery({
        queryKey: ['products'],
        queryFn: getProducts,
    });

    const addressesQuery = useQuery({
        queryKey: ['member-addresses', member.memberId],
        queryFn: getMemberAddresses,
        enabled: Boolean(member.memberId),
    });

    const productMap = useMemo(
        () => new Map((productsQuery.data?.data || []).map((product) => [String(product.productId), product])),
        [productsQuery.data?.data]
    );

    const checkoutItems = useMemo(() => {
        const rawItems = cartQuery.data?.data?.items || [];
        return rawItems
            .filter((item) => selectedCartItemIds.includes(item.cartItemId))
            .map((item) => {
                const product = item.productId ? productMap.get(String(item.productId)) : null;
                return {
                    ...item,
                    name: product?.name || (item.productId ? `상품 #${item.productId}` : '주문 상품'),
                    imageUrl: product?.thumbnailUrl || product?.images?.[0]?.imageUrl || '',
                    optionLabel: phoneOptionLabel(item.optionSummaryJson) || item.optionSummaryJson || product?.categoryName || '기본 옵션',
                };
            });
    }, [cartQuery.data?.data?.items, productMap, selectedCartItemIds]);

    const addresses = addressesQuery.data?.data || [];
    const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0];

    const totalPrice = useMemo(
        () => checkoutItems.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0),
        [checkoutItems]
    );
    const shippingFee = cartShippingFee(totalPrice, checkoutItems.length);
    const finalPrice = totalPrice + shippingFee;

    const orderMutation = useMutation({
        mutationFn: createOrder,
        onSuccess: (result) => {
            const orderId = result?.data?.orderId;
            if (!orderId) {
                alert('주문 생성에 실패했습니다.');
                return;
            }
            storeCartSelection(member.memberId, selectedCartItemIds, orderId);
            navigate(`/checkout/pay/${orderId}`, { viewTransition: true });
        },
        onError: (error) => {
            alert(error?.customMessage || '주문 처리에 실패했습니다.');
        },
    });

    const handleManageAddress = () => {
        navigate('/mypage/addresses?returnTo=/checkout&returnAfterSave=true', { viewTransition: true });
    };

    const handleSubmitOrder = () => {
        if (checkoutItems.length === 0) {
            alert('결제할 장바구니 상품이 없습니다.');
            navigate('/cart', { viewTransition: true });
            return;
        }

        if (!defaultAddress) {
            alert('배송지를 먼저 등록해주세요.');
            handleManageAddress();
            return;
        }

        orderMutation.mutate({
            receiverName: defaultAddress.recipientName,
            receiverPhone: defaultAddress.recipientPhone,
            postalCode: defaultAddress.zipCode,
            address1: defaultAddress.address,
            address2: defaultAddress.detailAddress || '',
            requestMessage,
            items: checkoutItems.map((item) => ({
                productId: item.productId || null,
                customProductId: item.customProductId || null,
                productNameSnapshot: item.name,
                optionSummaryJson: item.optionSummaryJson || item.optionLabel,
                quantity: Number(item.quantity || 1),
                unitPrice: Number(item.unitPrice || 0),
            })),
        });
    };

    const isLoading = cartQuery.isLoading || productsQuery.isLoading || addressesQuery.isLoading;
    const failedQueries = [cartQuery, productsQuery, addressesQuery].filter(query => query.isError);

    return (
        <div className="page checkout-page">
            <div className="checkout-header">
                <h1>주문서</h1>
                <button type="button" onClick={() => navigate('/cart', { viewTransition: true })}>
                    장바구니로 돌아가기
                </button>
            </div>

            {isLoading ? (
                <div className="checkout-empty">주문 정보를 불러오는 중입니다.</div>
            ) : failedQueries.length ? (
                <div className="checkout-empty">
                    <p role="alert">주문 정보를 불러오지 못했습니다.</p>
                    <button type="button" onClick={() => failedQueries.forEach(query => void query.refetch())}>다시 불러오기</button>
                </div>
            ) : checkoutItems.length !== selectedCartItemIds.length ? (
                <div className="checkout-empty" role="alert">장바구니가 변경되었습니다. 장바구니에서 구매할 상품을 다시 선택해주세요.</div>
            ) : checkoutItems.length === 0 ? (
                <div className="checkout-empty">결제할 상품이 없습니다.</div>
            ) : (
                <div className="checkout-layout">
                    <section className="checkout-main">
                        <section className="checkout-panel">
                            <div className="checkout-section-head">
                                <h2>배송지</h2>
                                {defaultAddress && <span>기본 배송지</span>}
                            </div>

                            {defaultAddress ? (
                                <article className="checkout-address-card">
                                    <div>
                                        <strong>{defaultAddress.recipientName}</strong>
                                        <button type="button" onClick={handleManageAddress}>
                                            배송지 등록/수정
                                        </button>
                                    </div>
                                    <p>{defaultAddress.recipientPhone}</p>
                                    <p>{formatAddress(defaultAddress)}</p>
                                </article>
                            ) : (
                                <div className="checkout-address-empty">
                                    <strong>등록된 배송지가 없습니다.</strong>
                                    <p>배송지를 등록한 뒤 결제를 진행해주세요.</p>
                                    <button type="button" onClick={handleManageAddress}>
                                        배송지 등록하기
                                    </button>
                                </div>
                            )}

                            <select
                                className="checkout-select"
                                value={requestMessage}
                                onChange={(event) => setRequestMessage(event.target.value)}
                            >
                                <option value="">배송 요청 사항 선택</option>
                                <option value="문 앞에 놓아주세요.">문 앞에 놓아주세요.</option>
                                <option value="부재 시 경비실에 맡겨주세요.">부재 시 경비실에 맡겨주세요.</option>
                                <option value="배송 전 연락 주세요.">배송 전 연락 주세요.</option>
                            </select>
                        </section>

                        <section className="checkout-panel">
                            <h2>주문 상품 {checkoutItems.length}개</h2>
                            <div className="checkout-items">
                                {checkoutItems.map((item) => (
                                    <article key={item.cartItemId} className="checkout-item">
                                        <div className="checkout-item-thumb">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.name} />
                                            ) : (
                                                <span>상품 이미지</span>
                                            )}
                                        </div>
                                        <div>
                                            <strong>{item.name}</strong>
                                            <p>{item.optionLabel}</p>
                                            <p>
                                                {formatPrice(item.unitPrice)} · {item.quantity}개
                                            </p>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </section>
                    </section>

                    <aside className="checkout-summary">
                        <h2>결제 금액</h2>
                        <div className="checkout-summary-row">
                            <span>상품 금액</span>
                            <strong>{formatPrice(totalPrice)}</strong>
                        </div>
                        <div className="checkout-summary-row">
                            <span>배송비</span>
                            <strong>{shippingFee === 0 ? '무료배송' : formatPrice(shippingFee)}</strong>
                        </div>
                        <div className="checkout-summary-row total">
                            <span>총 결제 금액</span>
                            <strong>{formatPrice(finalPrice)}</strong>
                        </div>

                        <p className="checkout-agree">주문 내용을 확인했으며 결제에 동의합니다.</p>
                        <button
                            type="button"
                            className="checkout-pay-button"
                            disabled={orderMutation.isPending || !defaultAddress}
                            onClick={handleSubmitOrder}
                        >
                            {orderMutation.isPending ? '결제 처리 중...' : `${formatPrice(finalPrice)} 결제하기`}
                        </button>
                    </aside>
                </div>
            )}
        </div>
    );
};

export default CheckoutPage;
