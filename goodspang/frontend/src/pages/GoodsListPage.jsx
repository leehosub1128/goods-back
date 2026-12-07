import { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, Search } from 'lucide-react';
import { getMyProductLikes, toggleProductLike } from '../api/interactionApi';
import { getProduct, getProducts } from '../api/productApi';
import { getApprovedDesigns } from '../api/designApi';
import { isAuthenticated, saveLoginRedirect } from '../utils/auth';
import { useAuthUser } from '../hooks/useAuthUser';
import { sanitizeSearchKeyword } from '../utils/inputFilters';
import './GoodsListPage.css';
import PageControls from '../components/common/PageControls.jsx';
import { isDemoSale } from '../utils/retailStatus';
import ProductPhoto from '../components/ProductPhoto';
import { characterDesigns, characterLink, characterPriceLabel } from '../data/characterDesigns';

const categoryMap = {
    phonecase: '폰케이스',
    keyring: '키링',
    griptok: '그립톡',
    sticker: '스티커',
    tshirt: '티셔츠',
    cap: '모자',
    bag: '가방',
    pants: '팬츠',
    crocs: '크록스',
    design: '디자인',
};

const categoryLinks = [
    ['phonecase', '폰케이스'],
    ['keyring', '키링'],
    ['griptok', '그립톡'],
    ['sticker', '스티커'],
    ['tshirt', '티셔츠'],
    ['pants', '바지'],
    ['crocs', '크록스 비즈'],
    ['cap', '모자'],
    ['bag', '가방'],
    ['design', '디자인'],
];

const GoodsListPage = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [likedItems, setLikedItems] = useState([]);
    const [approvedDesignPage, setApprovedDesignPage] = useState(0);
    const memberId = useAuthUser().memberId || '';

    const { data: likedData } = useQuery({
        queryKey: ['product-likes', memberId],
        queryFn: getMyProductLikes,
        enabled: Boolean(memberId),
        retry: false,
        staleTime: 60 * 1000,
    });

    useEffect(() => {
        if (likedData?.data) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLikedItems(likedData.data);
        }
    }, [likedData]);

    const toggleLikeMutation = useMutation({
        mutationFn: toggleProductLike,
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['product-likes', memberId] });
        },
    });

    const selectedCategory = searchParams.get('category');
    const searchKeyword = searchParams.get('keyword') || '';
    const keyword = searchKeyword.toLowerCase();
    const deferredKeyword = useDeferredValue(keyword);
    const selectedSort = searchParams.get('sort') === 'popular' ? 'popular' : 'default';
    const parsedPage = Number(searchParams.get('page'));
    const page = Number.isInteger(parsedPage) && parsedPage >= 0 && parsedPage < 2147483647 ? parsedPage : 0;
    const productQueryKey = ['products', page, deferredKeyword, selectedCategory, selectedSort];
    const characters = page === 0 && (selectedCategory === 'design' || (!selectedCategory && deferredKeyword))
        ? characterDesigns.filter(item => deferredKeyword.trim().split(/\s+/).every(word =>
            (item.title + ' ' + item.description + ' ' + item.tags + ' 캐릭터 동물 디자인').toLowerCase().includes(word)))
        : [];

    const { data, isLoading, error } = useQuery({
        queryKey: productQueryKey,
        queryFn: () => getProducts({ page, size: 24, keyword: deferredKeyword, category: categoryMap[selectedCategory] || selectedCategory || '', popular: selectedSort === 'popular' }),
    });

    const approvedDesignsQuery = useQuery({
        queryKey: ['approved-designs', approvedDesignPage],
        queryFn: () => getApprovedDesigns(approvedDesignPage),
        enabled: selectedCategory === 'design',
    });

    const products = useMemo(() => data?.data || [], [data?.data]);

    const filteredItems = useMemo(() => {
        const matched = [...products];

        if (selectedSort === 'popular') {
            matched.sort((a, b) =>
                Number(b.likeCount || 0) - Number(a.likeCount || 0)
                || Number(b.productId) - Number(a.productId)
            );
        }

        return matched;
    }, [products, selectedSort]);

    const updateSearchParams = (updates) => {
        const next = new URLSearchParams(searchParams);
        if (!Object.hasOwn(updates, 'page')) next.delete('page');

        Object.entries(updates).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
        });

        setSearchParams(next, { replace: !Object.hasOwn(updates, 'page') });
    };

    const goodsUrl = (category) => {
        const next = new URLSearchParams(searchParams);
        next.delete('page');
        if (category) next.set('category', category);
        else next.delete('category');
        const query = next.toString();
        return query ? `/goods?${query}` : '/goods';
    };

    const toggleLike = (productId) => {
        if (!isAuthenticated()) {
            saveLoginRedirect(`${location.pathname}${location.search}`);
            alert('로그인이 필요한 서비스입니다.');
            navigate('/login');
            return;
        }

        const wasLiked = likedItems.includes(productId);

        queryClient.setQueryData(productQueryKey, (current) => current ? {
            ...current,
            data: (current.data || []).map((item) => item.productId === productId ? {
                ...item,
                likeCount: Math.max(0, Number(item.likeCount || 0) + (wasLiked ? -1 : 1)),
            } : item),
        } : current);

        startTransition(() => {
            setLikedItems((prev) =>
                wasLiked ? prev.filter((itemId) => itemId !== productId) : [...prev, productId]
            );
        });

        toggleLikeMutation.mutate(productId, {
            onError: (err) => {
                queryClient.setQueryData(productQueryKey, (current) => current ? {
                    ...current,
                    data: (current.data || []).map((item) => item.productId === productId ? {
                        ...item,
                        likeCount: Math.max(0, Number(item.likeCount || 0) + (wasLiked ? 1 : -1)),
                    } : item),
                } : current);
                setLikedItems((prev) =>
                    wasLiked ? [...prev, productId] : prev.filter((itemId) => itemId !== productId)
                );
                alert(err?.customMessage || '좋아요 처리 중 오류가 발생했습니다.');
            },
            onSettled: () => {
                void queryClient.invalidateQueries({ queryKey: ['products'] });
            },
        });
    };

    const prefetchProduct = (productId) => {
        void queryClient.prefetchQuery({
            queryKey: ['product', String(productId)],
            queryFn: () => getProduct(productId),
            staleTime: 60 * 1000,
        });
    };

    return (
        <div className="page goods-list-page">
            <div className="page-header">
                <h1>굿즈</h1>
                <p>원하는 무드와 커스텀이 가능한 상품을 둘러보세요.</p>
            </div>

            {keyword && (
                <Link
                    to={`/designers?keyword=${encodeURIComponent(keyword)}`}
                    viewTransition
                    className="goods-designer-search-link"
                >
                    디자이너에서 "{searchParams.get('keyword')}" 검색 →
                </Link>
            )}

            <div className="goods-top-bar">
                <div className="goods-discovery-tools">
                    <label className="goods-search-field">
                        <span>상품 검색</span>
                        <span className="goods-search-input">
                            <Search size={18} aria-hidden="true" />
                            <input
                                type="search"
                                value={searchKeyword}
                                onChange={(event) => updateSearchParams({
                                    keyword: sanitizeSearchKeyword(event.target.value),
                                })}
                                placeholder="상품명, 카테고리, 설명 검색"
                            />
                        </span>
                    </label>

                    <label className="goods-sort-field">
                        <span>정렬</span>
                        <select
                            value={selectedSort}
                            onChange={(event) => updateSearchParams({
                                sort: event.target.value === 'popular' ? 'popular' : '',
                            })}
                        >
                            <option value="default">기본순</option>
                            <option value="popular">인기순</option>
                        </select>
                    </label>
                </div>

                <div className="goods-filter-chips">
                    <Link to={goodsUrl()} viewTransition className={!selectedCategory ? 'active' : ''}>전체</Link>
                    {categoryLinks.map(([key, label]) => (
                        <Link
                            key={key}
                            to={goodsUrl(key)}
                            viewTransition
                            className={selectedCategory === key ? 'active' : ''}
                        >
                            {label}
                        </Link>
                    ))}
                </div>

            </div>

            {isLoading && (
                <div className="empty-box"><p>상품 목록을 불러오는 중입니다.</p></div>
            )}
            {error && (
                <div className="empty-box"><p>{error?.customMessage || '상품 목록을 불러오지 못했습니다.'}</p></div>
            )}
                <div className="goods-grid">
                    {characters.map(item => <Link key={item.slug} to={characterLink(item)}
                        className="goods-card goods-approved-design-card character-design-card" aria-label={item.title + ' 디자인 보기'}>
                        <div className="goods-thumb"><img src={item.previewImageUrl} alt="" className="goods-thumb-image" loading="lazy" /></div>
                        <div className="goods-body"><span className="goods-category">디자인 · 굿즈팡 오리지널</span>
                            <h3>{item.title}</h3><p className="goods-designer">{item.description}</p>
                            <span className="goods-price">{characterPriceLabel}</span></div>
                    </Link>)}
                    {filteredItems.map((item) => {
                        const liked = likedItems.includes(item.productId);

                        return (
                            <div key={item.productId} className="goods-card">
                                <Link
                                    to={`/goods/${item.productId}`}
                                    viewTransition
                                    className="goods-card-link"
                                    onMouseEnter={() => prefetchProduct(item.productId)}
                                    onFocus={() => prefetchProduct(item.productId)}
                                >
                                    <div className="goods-thumb">
                                        {item.thumbnailUrl ? (
                                            <ProductPhoto product={item} className="goods-thumb-image" />
                                        ) : (
                                            <span>상품 이미지</span>
                                        )}
                                        {item.status === 'SALE' && <span className="goods-badge">판매 중</span>}
                                        {item.status === 'SOLD_OUT' && <span className="goods-badge">{isDemoSale(item) ? '판매 중' : '품절'}</span>}
                                    </div>
                                </Link>

                                <div className="goods-body">
                                    <div className="goods-meta-row">
                                        <span className="goods-category">{item.categoryName || '카테고리 없음'}</span>
                                        <button
                                            type="button"
                                            className="goods-like-button"
                                            onClick={() => toggleLike(item.productId)}
                                            aria-label={`${item.name} 찜 ${liked ? '해제' : '추가'}`}
                                            aria-pressed={liked}
                                            disabled={toggleLikeMutation.isPending}
                                        >
                                            <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
                                            <span>{Number(item.likeCount || 0).toLocaleString()}</span>
                                        </button>
                                    </div>

                                    <Link
                                        to={`/goods/${item.productId}`}
                                        viewTransition
                                        className="goods-title-link"
                                        onMouseEnter={() => prefetchProduct(item.productId)}
                                        onFocus={() => prefetchProduct(item.productId)}
                                    >
                                        <h3>{item.name}</h3>
                                    </Link>

                                    <p className="goods-designer">{item.description || '커스텀이 가능한 상품입니다.'}</p>
                                    <p className="goods-price">{Number(item.salePrice || 0).toLocaleString()}원</p>
                                </div>
                            </div>
                        );
                    })}
                </div>

            {!isLoading && !error && filteredItems.length === 0 && !characters.length && selectedCategory !== 'design' && (
                <div className="empty-box">
                    <p>조건에 맞는 판매 상품이 없습니다.</p>
                </div>
            )}
            <PageControls page={page} totalPages={data?.pagination?.totalPages} disabled={isLoading} onChange={(next) => updateSearchParams({ page: String(next) })} />

            {selectedCategory === 'design' && (
                <section className="goods-approved-designs" aria-labelledby="goods-approved-designs-title">
                    <div className="page-header">
                        <h2 id="goods-approved-designs-title">승인된 디자인</h2>
                        <p>관리자 승인을 받은 디자인을 둘러보고 디자이너 스토어에서 확인하세요.</p>
                    </div>
                    {approvedDesignsQuery.isLoading ? (
                        <div className="empty-box"><p>승인된 디자인을 불러오는 중입니다.</p></div>
                    ) : approvedDesignsQuery.isError ? (
                        <div className="empty-box" role="alert"><p>승인된 디자인을 불러오지 못했습니다.</p></div>
                    ) : approvedDesignsQuery.data?.data?.length ? (
                        <>
                            <div className="goods-grid">
                                {approvedDesignsQuery.data.data.map((design) => (
                                    <Link
                                        key={design.aiDesignId}
                                        to={`/designers/${design.memberId}`}
                                        viewTransition
                                        className="goods-card goods-approved-design-card"
                                        aria-label={`${design.designName || '디자인'} 디자이너 스토어 보기`}
                                    >
                                        <div className="goods-thumb">
                                            {design.thumbnailUrl || design.previewImageUrl ? (
                                                <img
                                                    src={design.thumbnailUrl || design.previewImageUrl}
                                                    alt={design.designName || '승인된 디자인'}
                                                    className="goods-thumb-image"
                                                />
                                            ) : (
                                                <span>디자인 이미지</span>
                                            )}
                                        </div>
                                        <div className="goods-body">
                                            <span className="goods-category">{design.goodsType || design.designType || '디자인'}</span>
                                            <h3>{design.designName || '이름 없는 디자인'}</h3>
                                            <span className="goods-approved-design-link">디자이너 스토어 보기 →</span>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                            <PageControls
                                page={approvedDesignPage}
                                totalPages={approvedDesignsQuery.data.pagination?.totalPages}
                                disabled={approvedDesignsQuery.isFetching}
                                onChange={setApprovedDesignPage}
                            />
                        </>
                    ) : (
                        <div className="empty-box"><p>아직 승인된 디자인이 없습니다.</p></div>
                    )}
                </section>
            )}
        </div>
    );
};

export default GoodsListPage;
