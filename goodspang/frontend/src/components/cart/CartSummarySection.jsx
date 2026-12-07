const CartSummarySection = ({
    busy,
    totalPrice,
    shippingFee,
    finalPrice,
    formatPrice,
    isEmpty,
    selectedCount,
    totalCount,
    onCheckout,
}) => (
    <aside className="cart-summary">
        <h3>구매 금액</h3>
        <p className="cart-summary-count">
            선택 {selectedCount}개 / 전체 {totalCount}개
        </p>

        <div className="summary-row">
            <span>상품 금액</span>
            <span>{formatPrice(totalPrice)}</span>
        </div>
        <div className="summary-row">
            <span>배송비</span>
            <span>{shippingFee === 0 ? '무료배송' : formatPrice(shippingFee)}</span>
        </div>
        <div className="summary-row total">
            <span>총 구매 금액</span>
            <span>{formatPrice(finalPrice)}</span>
        </div>

        <button
            type="button"
            className="primary full cart-checkout-button"
            disabled={busy || isEmpty || selectedCount === 0}
            onClick={onCheckout}
        >
            구매하기
        </button>
    </aside>
);

export default CartSummarySection;
