import ProductPhoto from '../ProductPhoto';
import { phoneOptionPlate } from '../../data/phonePackshots';

const CartItemsSection = ({
    busy,
    isEmpty,
    cartItems,
    selectedItemIds,
    formatPrice,
    onGoGoods,
    onRemove,
    onQuantityChange,
    onToggleItem,
    onToggleAll,
    onRemoveSelected,
}) => {
    if (isEmpty) {
        return (
            <div className="cart-list">
                <div className="cart-empty-card">
                    <div className="cart-empty-icon">Cart</div>
                    <h3>결제할 상품이 없습니다</h3>
                    <p>상품을 담으면 이곳에서 선택하고 주문할 수 있습니다.</p>
                    <button type="button" className="cart-empty-button" onClick={onGoGoods}>
                        상품 보러가기
                    </button>
                </div>
            </div>
        );
    }

    const allSelected = cartItems.length > 0 && selectedItemIds.length === cartItems.length;

    return (
        <div className="cart-list">
            <div className="cart-selection-bar">
                <label className="cart-check-label">
                    <input type="checkbox" disabled={busy} checked={allSelected} onChange={onToggleAll} />
                    <span>전체 선택</span>
                </label>
                <button type="button" onClick={onRemoveSelected} disabled={busy || selectedItemIds.length === 0}>
                    선택 삭제
                </button>
            </div>

            {cartItems.map((item) => {
                const checked = selectedItemIds.includes(item.cartItemId);

                return (
                    <article key={item.cartItemId} className={`cart-item-card ${checked ? 'selected' : ''}`}>
                        <label className="cart-item-check" aria-label={`${item.name} 선택`}>
                            <input
                                type="checkbox"
                                aria-label={item.name + ' 선택'}
                                disabled={busy}
                                checked={checked}
                                onChange={() => onToggleItem(item.cartItemId)}
                            />
                        </label>

                        <div className="cart-item-thumb">
                            {item.imageUrl ? (
                                <ProductPhoto product={{ name: item.name, thumbnailUrl: item.imageUrl }} plate={phoneOptionPlate(item.optionSummaryJson)} className="cart-item-image" />
                            ) : (
                                <span>상품 이미지</span>
                            )}
                        </div>
                        <div className="cart-item-info">
                            <h3>{item.name}</h3>
                            <p className="cart-item-option">{item.optionLabel}</p>
                            <p className="cart-item-price">{formatPrice(item.unitPrice)}</p>
                            <button
                                type="button"
                                className="cart-remove-button"
                                disabled={busy}
                                onClick={() => onRemove(item.cartItemId)}
                            >
                                삭제
                            </button>
                        </div>
                        <div className="cart-item-quantity">
                            <button type="button" aria-label={item.name + ' 수량 줄이기'} disabled={busy || item.quantity <= 1} onClick={() => onQuantityChange(item.cartItemId, item.quantity - 1)}>
                                -
                            </button>
                            <span>{item.quantity}</span>
                            <button type="button" aria-label={item.name + ' 수량 늘리기'} disabled={busy || item.digital || item.quantity >= 99} onClick={() => onQuantityChange(item.cartItemId, item.quantity + 1)}>
                                +
                            </button>
                        </div>
                        <div className="cart-item-total">
                            {formatPrice(Number(item.unitPrice || 0) * Number(item.quantity || 0))}
                        </div>
                    </article>
                );
            })}
        </div>
    );
};

export default CartItemsSection;
