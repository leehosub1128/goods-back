import { useMemo, useState } from 'react';
import { ImageIcon, Package, RefreshCw, Tag, Wallet } from 'lucide-react';

const PAGE_SIZE = 10;

const getTotalPages = (items) => Math.max(1, Math.ceil(items.length / PAGE_SIZE));

const getPageItems = (items, currentPage) => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return items.slice(startIndex, startIndex + PAGE_SIZE);
};

const AdminPagination = ({ currentPage, totalPages, totalCount, onPageChange }) => {
    if (totalCount <= PAGE_SIZE) return null;

    return (
        <div className="admin-pagination">
            <span>
                {currentPage} / {totalPages} 페이지 · 총 {totalCount.toLocaleString()}개
            </span>
            <div>
                <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>
                    이전
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                    <button
                        key={page}
                        type="button"
                        className={currentPage === page ? 'active' : ''}
                        onClick={() => onPageChange(page)}
                    >
                        {page}
                    </button>
                ))}
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                >
                    다음
                </button>
            </div>
        </div>
    );
};

const AdminProductsSection = ({ isProductsLoading, products, onReload, formatPrice, formatDate }) => {
    const [requestedPage, setCurrentPage] = useState(1);
    const totalPages = getTotalPages(products);
    const currentPage = Math.min(requestedPage, totalPages);
    const pagedProducts = useMemo(() => getPageItems(products, currentPage), [products, currentPage]);
    const saleProducts = products.filter((product) => ['SALE', 'ACTIVE'].includes(product.status)).length;
    const hiddenProducts = products.filter((product) => ['HIDDEN', 'SOLD_OUT'].includes(product.status)).length;

    const handlePageChange = (page) => {
        setCurrentPage(Math.min(Math.max(page, 1), totalPages));
    };

    return (
        <section className="admin-panel admin-product-panel">
            <div className="admin-panel-head admin-design-head">
                <div>
                    <p className="admin-section-kicker">Product Catalog</p>
                    <h1>상품 관리</h1>
                    <span>등록된 상품 {products.length.toLocaleString()}건의 판매 상태와 가격 정보를 확인합니다.</span>
                </div>
                <div className="admin-action-group">
                    <button type="button" onClick={onReload} disabled={isProductsLoading}>
                        <RefreshCw size={16} />
                        {isProductsLoading ? '상품 로딩 중' : '상품 새로고침'}
                    </button>
                </div>
            </div>

            <div className="admin-design-summary">
                <article>
                    <strong>{products.length.toLocaleString()}</strong>
                    <span>전체 상품</span>
                </article>
                <article>
                    <strong>{saleProducts.toLocaleString()}</strong>
                    <span>판매 가능</span>
                </article>
                <article>
                    <strong>{hiddenProducts.toLocaleString()}</strong>
                    <span>숨김/품절</span>
                </article>
            </div>

            <div className="admin-product-list">
                {products.length === 0 ? (
                    <div className="admin-empty-state">등록된 상품이 없습니다.</div>
                ) : (
                    pagedProducts.map((product) => {
                        const hashtags = (product.hashtags || '').split(/\s+/).filter(Boolean);

                        return (
                        <article className="admin-product-card" key={product.productId}>
                            <div className="admin-product-thumb">
                                {product.thumbnailUrl ? (
                                    <img src={product.thumbnailUrl} alt={product.name} />
                                ) : (
                                    <ImageIcon size={28} />
                                )}
                            </div>
                            <div className="admin-product-main">
                                <div className="admin-design-title-row">
                                    <div>
                                        <strong>{product.name || '상품명 없음'}</strong>
                                        <span>상품 ID #{product.productId}</span>
                                    </div>
                                    <span className="admin-pill">{product.status || '상태 없음'}</span>
                                </div>
                                <p>{product.description || '상품 설명이 없습니다.'}</p>
                                {hashtags.length > 0 && (
                                    <div className="admin-hashtag-list">
                                        {hashtags.map((tag) => (
                                            <span key={`${product.productId}-${tag}`}>{tag}</span>
                                        ))}
                                    </div>
                                )}
                                <div className="admin-design-meta">
                                    <span>
                                        <Tag size={14} />
                                        {product.categoryName || `카테고리 #${product.categoryId || '-'}`}
                                    </span>
                                    <span>
                                        <Package size={14} />
                                        등록 {formatDate(product.createdAt)}
                                    </span>
                                </div>
                            </div>
                            <div className="admin-product-price">
                                <span>판매가</span>
                                <strong>{formatPrice(product.salePrice)}</strong>
                                <p>
                                    <Wallet size={14} />
                                    기준가 {formatPrice(product.basePrice)}
                                </p>
                            </div>
                        </article>
                        );
                    })
                )}
            </div>

            <AdminPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={products.length}
                onPageChange={handlePageChange}
            />
        </section>
    );
};

export default AdminProductsSection;
