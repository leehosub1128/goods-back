const formatAddress = (address) => {
    if (!address) return '';
    return `(${address.zipCode}) ${address.address} ${address.detailAddress || ''}`.trim();
};

const AddressBookSection = ({ addresses = [], isLoading, error, onRetry, onManage }) => {
    const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0];

    return (
        <section className="mypage-section address-book-section">
            <div className="section-head">
                <h2>배송지 관리</h2>
                <button type="button" onClick={onManage}>
                    {defaultAddress ? '배송지 등록/수정' : '배송지 등록'}
                </button>
            </div>

            {isLoading ? (
                <div className="address-empty">배송지를 불러오는 중입니다.</div>
            ) : error ? (
                <div className="address-empty" role="alert">{error} <button type="button" onClick={onRetry}>다시 시도</button></div>
            ) : defaultAddress ? (
                <article className="address-card address-default-card">
                    <div>
                        <strong>{defaultAddress.recipientName}</strong>
                        <span>기본 배송지</span>
                    </div>
                    <p>{defaultAddress.recipientPhone}</p>
                    <p>{formatAddress(defaultAddress)}</p>
                </article>
            ) : (
                <div className="address-empty">
                    <strong>등록된 배송지가 없습니다.</strong>
                    <p>배송지를 등록해두면 주문할 때 매번 주소를 입력하지 않아도 됩니다.</p>
                </div>
            )}
        </section>
    );
};

export default AddressBookSection;
