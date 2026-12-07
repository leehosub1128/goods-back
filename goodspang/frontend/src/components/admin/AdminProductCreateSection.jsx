import { useMemo, useState } from 'react';
import { ImageIcon, RefreshCw } from 'lucide-react';
import DesignSnapshotSummary from '../DesignSnapshotSummary.jsx';

const REQUEST_FILTERS = [
    { key: 'ALL', label: '전체' },
    { key: 'DESIGN', label: '디자인 등록' },
    { key: 'PRODUCT', label: '상품 등록' },
];

const getRequestLabel = (requestType) => ((requestType || 'PRODUCT') === 'DESIGN' ? '디자인 등록' : '상품 등록');

const getRequestImage = (item) => item.finalImageUrl || item.previewImageUrl || item.thumbnailUrl || '';

const AdminProductCreateSection = ({
    isCustomProductsLoading,
    customProducts,
    onReloadCustomProducts,
    onApproveCustomProduct,
    onRejectCustomProduct,
    reviewingCustomProductIds = {},
    initialRequestFilter = 'ALL',
}) => {
    const [requestFilter, setRequestFilter] = useState(initialRequestFilter);
    const [hashtagsById, setHashtagsById] = useState({});

    const pendingItems = useMemo(() => {
        const onlyPending = customProducts.filter((item) => item.status === 'INSPECTION_PENDING');
        if (requestFilter === 'ALL') return onlyPending;
        return onlyPending.filter((item) => (item.requestType || 'PRODUCT') === requestFilter);
    }, [customProducts, requestFilter]);

    return (
        <section className="admin-panel admin-product-create-panel">
            <div className="admin-panel-head admin-design-head">
                <div>
                    <p className="admin-section-kicker">{initialRequestFilter === 'DESIGN' ? 'Design Requests' : 'Product Requests'}</p>
                    <h1>{initialRequestFilter === 'DESIGN' ? '디자인 등록 심사' : '상품 등록'}</h1>
                    <span>{initialRequestFilter === 'DESIGN'
                        ? '디자인 등록 신청을 검토하고 승인 또는 반려합니다.'
                        : '커스텀 신청 이미지를 확인하고 승인된 상품으로 등록합니다.'}</span>
                </div>
                <div className="admin-action-group">
                    <button type="button" onClick={onReloadCustomProducts} disabled={isCustomProductsLoading}>
                        <RefreshCw size={16} />
                        {isCustomProductsLoading ? '신청 로딩 중' : '신청 목록 새로고침'}
                    </button>
                </div>
            </div>

            <div className="custom-source-box admin-request-box">
                <div className="admin-request-head">
                    <div>
                        <h3>신청 대기 목록</h3>
                        <p>검수 대기 상태의 커스텀 신청만 상품 등록 처리할 수 있습니다.</p>
                    </div>
                    <div className="admin-filter-tabs">
                        {REQUEST_FILTERS.map((filter) => (
                            <button
                                key={filter.key}
                                type="button"
                                className={requestFilter === filter.key ? 'active' : ''}
                                onClick={() => setRequestFilter(filter.key)}
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>
                </div>

                {pendingItems.length === 0 ? (
                    <div className="admin-empty-state">현재 선택한 조건의 신청 대기 목록이 없습니다.</div>
                ) : (
                    <div className="admin-request-list">
                        {pendingItems.map((item) => {
                            const imageUrl = getRequestImage(item);
                            const requestedPrice = item.customFinalPrice || item.salePrice || item.basePrice || 0;
                            const hashtags = hashtagsById[item.customProductId] || '';
                            const isReviewing = Boolean(reviewingCustomProductIds[item.customProductId]);
                            const displayName = item.designName || item.productName || '상품명 없음';

                            return (
                                <article className="admin-request-card" key={item.customProductId}>
                                    <div className="admin-request-thumb">
                                        {imageUrl ? (
                                            <img src={imageUrl} alt={`${displayName} 이미지`} />
                                        ) : (
                                            <ImageIcon size={30} />
                                        )}
                                    </div>
                                    <div className="admin-request-main">
                                        <div className="admin-design-title-row">
                                            <div>
                                                <strong>{displayName}</strong>
                                                <span>신청 ID #{item.customProductId} · 회원 {item.memberNickname || item.memberId || '-'}</span>
                                            </div>
                                            <span className="admin-pill">{getRequestLabel(item.requestType)}</span>
                                        </div>
                                        <div className="admin-design-meta">
                                            <span>카테고리 {item.categoryName || `#${item.categoryId || '-'}`}</span>
                                            <span>상태 {item.status || '-'}</span>
                                            <span>요청가 {Number(requestedPrice).toLocaleString()}원</span>
                                        </div>
                                        <DesignSnapshotSummary designSnapshotJson={item.designSnapshotJson} designVersionNo={item.designVersionNo} />
                                    </div>
                                    <div className="admin-request-actions">
                                        <label htmlFor={`hashtags-${item.customProductId}`}>검색 해시태그</label>
                                        <input
                                            id={`hashtags-${item.customProductId}`}
                                            type="text"
                                            value={hashtags}
                                            disabled={isReviewing}
                                            placeholder="예: #폰케이스 #고양이 #선물"
                                            onChange={(event) =>
                                                setHashtagsById((prev) => ({
                                                    ...prev,
                                                    [item.customProductId]: event.target.value,
                                                }))
                                            }
                                        />
                                        <button
                                            type="button"
                                            className="admin-request-approve"
                                            disabled={isReviewing}
                                            onClick={() => onApproveCustomProduct(item.customProductId, hashtags)}
                                        >
                                            {isReviewing ? '처리 중…' : item.requestType === 'DESIGN' ? '승인 후 상품 등록' : '수락 후 상품 등록'}
                                        </button>
                                        <button
                                            type="button"
                                            className="admin-request-reject"
                                            disabled={isReviewing}
                                            onClick={() => onRejectCustomProduct(item.customProductId)}
                                        >반려</button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
};

export default AdminProductCreateSection;
